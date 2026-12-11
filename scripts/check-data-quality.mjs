#!/usr/bin/env node
/*
 * check-data-quality.mjs — flag suspicious values in the synced D&D data.
 *
 * Per the agreed "flag, don't paper over" decision, these are NOT fixed in the UI. The report is
 * written to docs/data-quality-report.md so it is reviewable and diffable, and printed to stdout.
 * Fixes belong in dnd-campaign-suite (the authoritative source), then `npm run sync-data`.
 *
 * Usage:
 *   node scripts/check-data-quality.mjs            # write docs/data-quality-report.md
 *   node scripts/check-data-quality.mjs --stdout   # print only, do not write the file
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_ROOT = join(REPO_ROOT, 'public', 'data');
const REPORT_PATH = join(REPO_ROOT, 'docs', 'data-quality-report.md');
const HOOKS_PATH = join(REPO_ROOT, 'src', 'data', 'dataServiceHooks.js');

const CANONICAL_SKILLS = [
    'Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Deception', 'History', 'Insight',
    'Intimidation', 'Investigation', 'Medicine', 'Nature', 'Perception', 'Performance',
    'Persuasion', 'Religion', 'Sleight of Hand', 'Stealth', 'Survival',
];

/**
 * The shared MANIFEST — what `npm run sync-data` copies. Used for the orphaned-file rule, which is
 * only meaningful for files we fetch.
 */
async function loadManifest() {
    const mod = await import('./sync-data.mjs');
    return mod.MANIFEST || [];
}

/**
 * Every data file the app consumes, imported from the coverage registry rather than duplicated.
 *
 * This is a SUPERSET of the MANIFEST: it also covers the files that exist only here
 * (locations.json, rules.json, weapon-properties.json, monster-types/subtypes). Checking only the
 * MANIFEST meant those dnd-tools-only files were never quality-checked at all.
 *
 * `names.json`, `npc-names.json` and `building-names.json` are all gone. The Names page moved to
 * dnd-campaign-suite, so none of the three name banks is in the registry or the MANIFEST any more.
 */
async function loadCheckedFiles() {
    const mod = await import('../src/utils/field-configs/index.js');
    return (mod.DATA_FILE_REGISTRY || []).map((entry) => entry.file);
}

function walk(node, visit, path = []) {
    if (Array.isArray(node)) {
        node.forEach((item) => walk(item, visit, path));
        return;
    }
    if (node && typeof node === 'object') {
        Object.entries(node).forEach(([key, value]) => {
            visit(key, value, path);
            walk(value, visit, [...path, key]);
        });
    }
}

const findings = [];
const seenFindings = new Set();
const add = (rule, file, detail) => {
    const id = `${rule}|${file}|${detail}`;
    if (seenFindings.has(id)) return;
    seenFindings.add(id);
    findings.push({ rule, file, detail });
};

// ─── Rule: keys containing a space ────────────────────────────────────────────────
// `skills` keys are excluded: skill names legitimately contain spaces ("Sleight of Hand").
function checkSpaceInKeys(data, file) {
    walk(data, (key, _value, path) => {
        if (!key.includes(' ')) return;
        if (path[path.length - 1] === 'skills') return;
        add('space-in-key', file, `${[...path, key].join('.')}`);
    });
}

// ─── Rule: empty arrays / blank strings ──────────────────────────────────────────
// Restricted to TOP-LEVEL fields that are empty for *every* entity carrying the key. A field that
// is sometimes empty (e.g. `damage_dice_secondary` on a non-damaging attack) is normal; a field
// that is always empty is an upstream placeholder worth knowing about.
function checkEmptyValues(data, file) {
    const entries = Array.isArray(data) ? data : Object.values(data);
    if (entries.length === 0 || !entries.every((entry) => entry && typeof entry === 'object')) return;

    const stats = new Map();
    entries.forEach((entry) => {
        Object.entries(entry).forEach(([key, value]) => {
            const isEmpty = (Array.isArray(value) && value.length === 0)
                || (typeof value === 'string' && value.trim() === '');
            if (!stats.has(key)) stats.set(key, { total: 0, empty: 0 });
            const stat = stats.get(key);
            if (isEmpty) {
                stat.total += 1;
                stat.empty += 1;
            } else if (value !== undefined) {
                stat.total += 1;
            }
        });
    });

    stats.forEach((stat, key) => {
        if (stat.total > 0 && stat.empty === stat.total) {
            add('always-empty', file, `${key} is empty on all ${stat.total} entities`);
        }
    });
}

// ─── Rule: near-duplicate keys differing only by - / _ ───────────────────────────
// Grouped by (parent path, normalised key) so that the same key name legitimately reused at
// different paths is not reported — only two spellings competing at the same position.
function checkKeyInconsistency(data, file) {
    const seen = new Map();
    walk(data, (key, _value, path) => {
        const parent = path.join('.');
        const normalized = key.replace(/[-_]/g, '');
        const at = `${parent} ${normalized}`;
        if (!seen.has(at)) seen.set(at, new Set());
        seen.get(at).add(parent ? `${parent}.${key}` : key);
    });
    seen.forEach((locations) => {
        if (locations.size > 1) {
            add('key-inconsistency', file, [...locations].join('  vs  '));
        }
    });
}

// ─── Rule: singular/plural key spellings competing at the same path ─────────────────
// `skill_proficiency_choices` and `skill_proficiencies_choices` are one concept under two
// spellings, and `2024/classes.json` carries a third (`skill_proficiencies`). Each key is split on
// its separators and every token singularised (ies→y, else drop a trailing s); two keys at one
// parent whose normalised forms collide are reported. Exact collisions only, so the false-positive
// rate stays low. `automation` subtrees are skipped — they are out of scope by agreement.
function singularise(token) {
    if (/ies$/.test(token)) return `${token.slice(0, -3)}y`;
    if (/ss$/.test(token)) return token;
    if (token.endsWith('s') && token.length > 3) return token.slice(0, -1);
    return token;
}

const normaliseKey = (key) => key.split(/[_\s-]+/).map(singularise).join('_');

function checkSingularPluralKeys(data, file) {
    const seen = new Map();
    walk(data, (key, _value, path) => {
        if (path.includes('automation')) return;
        const parent = path.join('.');
        const at = `${parent}@${normaliseKey(key)}`;
        if (!seen.has(at)) seen.set(at, new Set());
        seen.get(at).add(parent ? `${parent}.${key}` : key);
    });
    seen.forEach((locations) => {
        if (locations.size < 2) return;
        // A pair differing only by `-` / `_` is already reported by checkKeyInconsistency; skip it
        // so the same problem is not listed under two rules.
        const spellings = [...locations];
        const onlySeparatorsDiffer = spellings
            .every((key) => key.replace(/[-_]/g, '') === spellings[0].replace(/[-_]/g, ''));
        if (!onlySeparatorsDiffer) {
            add('singular-plural-keys', file, spellings.join('  vs  '));
        }
    });
}

// ─── Rule: one token printed under two casings in the same list ──────────────────
// `status_effects` holds both "Charmed" and "charmed"; monsters.json does the same with damage
// types. Restricted to single-word tokens so prose strings ("Bludgeoning, Piercing, and Slashing
// from Nonmagical Attacks") are not mistaken for a casing conflict.
function checkValueCasing(data, file) {
    const seen = new Map();

    const walk = (node, path) => {
        if (Array.isArray(node)) {
            node.forEach((item) => {
                if (typeof item === 'string' && item && !item.includes(' ')) {
                    const at = `${path}@${item.toLowerCase()}`;
                    if (!seen.has(at)) seen.set(at, new Set());
                    seen.get(at).add(item);
                }
                walk(item, `${path}[]`);
            });
            return;
        }
        if (node && typeof node === 'object') {
            Object.entries(node).forEach(([key, value]) => {
                walk(value, path ? `${path}.${key}` : key);
            });
        }
    };

    walk(data, '');
    seen.forEach((spellings) => {
        if (spellings.size > 1) {
            const list = [...spellings].sort();
            add('value-casing-inconsistency', file, `${list.join('  vs  ')}`);
        }
    });
}

// ─── Rule: a scaling map that carries no scaling ─────────────────────────────────
// `damage.damage_at_slot_level` is meant to describe how a spell improves when upcast. When every
// level holds the same value the map says nothing — e.g. magic-missile repeats "1d4 + 1" nine times
// while the real rule ("one more dart per slot level above 1st") lives nowhere in the map. Worse
// when `higher_level` prose is also absent, because then the upcast rule is missing from the data
// entirely and no UI can show it.
function checkFlatScalingMaps(data, file) {
    const entries = Array.isArray(data) ? data : Object.values(data);

    const maps = [
        ['damage.damage_at_slot_level', (entry) => entry.damage && entry.damage.damage_at_slot_level],
        ['heal_at_slot_level', (entry) => entry.heal_at_slot_level],
        ['upcast_at_slot_level', (entry) => entry.upcast_at_slot_level],
    ];

    entries.forEach((entry) => {
        if (!entry || typeof entry !== 'object') return;
        const name = entry.name || entry.index || '(unnamed)';

        maps.forEach(([label, read]) => {
            const map = read(entry);
            if (!map || typeof map !== 'object' || Array.isArray(map)) return;

            const values = Object.values(map).filter((v) => v !== undefined && v !== null && v !== '');
            if (values.length < 2) return;

            const distinct = new Set(values.map(String));
            if (distinct.size > 1) return;

            const hasProse = Boolean(entry.higher_level)
                && (typeof entry.higher_level === 'string' ? entry.higher_level.trim() : entry.higher_level.length > 0);

            add('flat-scaling-map', file, hasProse
                ? `${name}: ${label} is "${values[0]}" at all ${values.length} levels — the rule is only in higher_level prose`
                : `${name}: ${label} is "${values[0]}" at all ${values.length} levels AND higher_level is missing — no upcast rule anywhere`);
        });
    });
}

// ─── Rule: character-level scaling stored under a slot-level key ──────────────────
// 18 of the 2024 cantrips put their 1/5/11/17 character-level scaling in
// `damage.damage_at_slot_level`, keyed from `0`. A slot level never starts at 0, so the key set
// gives it away. The UI relabels it, but the data should say which it means.
function checkCantripScalingKey(data, file) {
    const entries = Array.isArray(data) ? data : Object.values(data);

    entries.forEach((entry) => {
        if (!entry || typeof entry !== 'object') return;
        const map = entry.damage && entry.damage.damage_at_slot_level;
        if (!map || typeof map !== 'object' || Array.isArray(map)) return;

        const keys = Object.keys(map).map(Number);
        if (keys.length === 0 || !keys.includes(0)) return;

        const name = entry.name || entry.index || '(unnamed)';
        add('character-level-in-slot-key', file,
            `${name}: damage_at_slot_level is keyed ${keys.sort((a, b) => a - b).join('/')} — `
            + 'character-level scaling stored under a slot-level key');
    });
}

// ─── Rule: a list of named entities with no `index` ──────────────────────────────
// `index` is the stable key every other data file carries. Without it the UI cannot key cards on
// anything durable, which is exactly why 2024 races had to be keyed on a slugified name (bug R1).
function checkMissingIndex(data, file) {
    if (!Array.isArray(data)) return;

    const named = data.filter((entry) => entry && typeof entry === 'object'
        && (entry.name || entry.index));
    if (named.length === 0) return;

    const missing = named.filter((entry) => entry.index === undefined || entry.index === null);
    if (missing.length === 0) return;

    const examples = missing.slice(0, 4).map((entry) => entry.name || entry.index).join(', ');
    add('missing-index', file,
        `${missing.length} of ${named.length} entities have no \`index\` (e.g. ${examples})`);
}

// ─── Rule: an object field that is {} on every entity carrying it ─────────────────
// A placeholder, not data. `races.json` carries `subraces[].race: {}` on all five subraces that
// have the key at all.
function checkEmptyPlaceholderObjects(data, file) {
    const stats = new Map();

    const walk = (node, path) => {
        if (Array.isArray(node)) {
            node.forEach((item) => walk(item, `${path}[]`));
            return;
        }
        if (node && typeof node === 'object') {
            Object.entries(node).forEach(([key, value]) => {
                const childPath = path ? `${path}.${key}` : key;
                if (value && typeof value === 'object' && !Array.isArray(value)) {
                    const at = stats.has(childPath) ? stats.get(childPath) : { empty: 0, total: 0 };
                    if (Object.keys(value).length === 0) at.empty += 1;
                    at.total += 1;
                    stats.set(childPath, at);
                }
                walk(value, childPath);
            });
        }
    };

    walk(data, '');
    stats.forEach((stat, path) => {
        if (stat.total > 0 && stat.empty === stat.total) {
            add('empty-placeholder-object', file,
                `${path} is {} on all ${stat.total} entities that carry it`);
        }
    });
}

// ─── Rule: duplicate `level` values inside one class_levels[] ────────────────────
function checkDuplicateLevels(data, file) {
    const visitList = (list, label) => {
        if (!Array.isArray(list)) return;
        const counts = new Map();
        list.forEach((entry) => {
            if (entry && typeof entry.level === 'number') {
                counts.set(entry.level, (counts.get(entry.level) || 0) + 1);
            }
        });
        counts.forEach((count, level) => {
            if (count > 1) add('duplicate-level', file, `${label}: level ${level} appears ${count} times`);
        });
    };

    const entries = Array.isArray(data) ? data : Object.values(data);
    entries.forEach((entry) => {
        if (!entry || typeof entry !== 'object') return;
        const name = entry.name || entry.index || '(unnamed)';
        visitList(entry.class_levels, name);
        ['subclasses', 'majors', 'subraces'].forEach((key) => {
            (entry[key] || []).forEach((child) => {
                if (child && typeof child === 'object') {
                    visitList(child.class_levels, `${name}/${child.name || child.index}`);
                }
            });
        });
    });
}

// ─── Rule: spell_casting_ability on a class that never casts ─────────────────────
function checkSpellAbilityMismatch(data, file) {
    const entries = Array.isArray(data) ? data : Object.values(data);
    entries.forEach((entry) => {
        if (!entry || typeof entry !== 'object' || !entry.spell_casting_ability) return;
        const castsAtClassLevel = (entry.class_levels || []).some((level) => level && level.spellcasting);
        const castsViaSubclass = ['subclasses', 'majors']
            .flatMap((key) => entry[key] || [])
            .some((child) => child && (child.spellcasting
                || (child.class_levels || []).some((level) => level && level.spellcasting)));
        if (!castsAtClassLevel && !castsViaSubclass) {
            add('spell-ability-mismatch', file,
                `${entry.name || entry.index}: spell_casting_ability="${entry.spell_casting_ability}" but no spellcasting anywhere`);
        }
    });
}

// ─── Rule: skill keys outside the canonical 18 ────────────────────────────────────
// `skills` is an object keyed by skill name — `{ perception: { modifier: 5 } }` — so the skill is
// the KEY, not anything nested inside it.
function checkUnknownSkills(data, file) {
    const canonical = new Set(CANONICAL_SKILLS.map((skill) => skill.toLowerCase().replace(/\s/g, '_')));
    walk(data, (key, _value, path) => {
        if (path[path.length - 1] !== 'skills') return;
        const normalized = key.toLowerCase().replace(/[\s_-]/g, '_');
        if (!canonical.has(normalized)) {
            add('unknown-skill', file, `skills.${key}`);
        }
    });
}

// ─── Rule: a key that is one word repeated ────────────────────────────────────────
// `disadvantage_disadvantage` in magic-items.json is one concept with the word typed twice. The
// rule is deliberately narrow — every hyphen/underscore-separated token must be the *same* word —
// so ordinary compound keys (`damage_dice`, `bright_light_radius`) are untouched.
function checkDoubledWordKey(data, file) {
    const found = new Set();
    walk(data, (key) => {
        const tokens = key.toLowerCase().split(/[-_\s]+/).filter(Boolean);
        if (tokens.length < 2) return;
        if (tokens.every((token) => token === tokens[0])) found.add(key);
    });
    [...found].sort().forEach((key) => add('doubled-word-key', file, key));
}

// ─── Rule: a list of strings carrying the same value twice ───────────────────────
// Restricted to homogeneous string lists so a list of objects is never judged. Verified against the
// whole dataset: 16 lists qualify and every one is a genuine error — `["Action", "Action"]` on
// Energy Bow, a doubled `blinded` on Flying Sword, and Lizardfolk's male list being a copy of its
// female list. No false positives.
function checkDuplicateListValues(data, file) {
    const visit = (key, value, path) => {
        if (!Array.isArray(value) || value.length === 0) return;
        if (!value.every((item) => typeof item === 'string')) return;

        const counts = new Map();
        value.forEach((item) => counts.set(item, (counts.get(item) || 0) + 1));
        const repeated = [...counts.entries()].filter(([, count]) => count > 1);
        if (repeated.length === 0) return;

        const where = [...path, key].join('.');
        const detail = repeated
            .map(([item, count]) => `${item} ×${count}`)
            .slice(0, 3)
            .join(', ');
        add('duplicate-list-values', file, `${where} (${value.length} entries): ${detail}`);
    };

    // Arrays are transparent to `walk`, so detect them one level up instead.
    const scan = (node, path) => {
        if (Array.isArray(node)) {
            visit(path[path.length - 1] || '(root)', node, path.slice(0, -1));
            node.forEach((item) => scan(item, [...path, '[]']));
            return;
        }
        if (node && typeof node === 'object') {
            Object.entries(node).forEach(([key, value]) => scan(value, [...path, key]));
        }
    };

    scan(data, []);
}

// ─── Rule: OCR corruption — a lowercase letter flanked by `1` ────────────────────
// Scans EVERY string, not an allowlist of prose keys. The allowlist used to be
// description / equipment / text, which missed `2024/spells.json` → `school: "Transn1utation"` —
// nine corrupted strings exist, and the narrow version reported eight. Verified against the whole
// dataset: the wide scan returns exactly those nine and no false positives.
function checkOcrSuspect(data, file) {
    const pattern = /\w*[a-z]1[a-z]\w*/g;
    walk(data, (key, value, path) => {
        if (typeof value !== 'string' || value.length < 8) return;
        const match = value.match(pattern);
        if (match) {
            const unique = [...new Set(match)];
            // `walk` passes the ANCESTOR path, so the key has to be appended here.
            const where = [...path, key].join('.');
            add('ocr-suspect', file, `${where}: ${unique.slice(0, 3).join(', ')}`);
        }
    });
}

// ─── Rule: dice notation with a letter (l/I/O) where a digit belongs ───────────────
// "12dl0" / "1dlO" / "1dl2" — OCR-style corruption of dice tokens (12d10, 1d10, 1d12) that
// survives into rendered card prose. Whole-string scan like the OCR rule, but no length guard:
// the corrupted tokens are short. Verified against the whole dataset post-fix: zero findings,
// no false positives (the pattern requires digit + `d` + letter, which no legitimate token has).
function checkDiceNotationTypos(data, file) {
    const pattern = /\d+d[lIO]\d*/g;
    walk(data, (key, value, path) => {
        if (typeof value !== 'string') return;
        const match = value.match(pattern);
        if (match) {
            const unique = [...new Set(match)];
            // `walk` passes the ANCESTOR path, so the key has to be appended here.
            const where = [...path, key].join('.');
            add('dice-notation-typo', file, `${where}: ${unique.slice(0, 3).join(', ')}`);
        }
    });
}

// ─── Rule: internal authoring metadata in monsters.json prose ──────────────────────
// The bug-upstream-monster-internal-metadata-leaks class: engine/QA references that were
// embedded in RENDERED prose and shipped as if they were game text — MA-####/CLA-####
// ticket IDs, "(no X consumer)" app-implementation notes, standalone `te` effect-key
// tokens, and "picker" modeling language. Stripped upstream (dnd-campaign-suite 904314a,
// 187 values); this rule is the regression lock on the synced side. Two exclusions, both
// verified against the whole synced corpus post-fix (zero findings, no false positives —
// every remaining hit of these patterns lives in an excluded subtree): `automation.*` is
// never rendered (the adapter strips it) and still carries internal jargon by design;
// `te_grants` holds structured effect keys, not prose. Scoped to monsters.json — the
// leak class was confirmed there; a bare `\bte\b` or `picker` hit in another dataset has
// not been vetted as illegitimate.
//
// The last four patterns lock the RESIDUAL engine-vocab classes from
// bug-upstream-monster-residual-engine-vocab-leaks — fragments the 904314a strip missed
// because they rode inside sentences that ALSO carry a kept "GM-enforced" phrase, so the
// sentence-anchored replacement rules never matched them: "〈condition〉 is the mechanical
// marker" engine notes (four monsters; the succubus one also "no automatic-control
// subsystem"), "no movement-distance producer" (one dragon), and the "selection advisory —
// single armed target resolves" target-resolution model (two dragons). The broad
// `\bproducer\b` is safe because a census of the whole file (excluded subtrees included)
// found exactly one occurrence — the leak itself. None of the four touches the KEPT
// GM-facing register ("…is GM-enforced", "GM picks targets", "GM clears the charmed
// marker", "movement advisory — GM moves the token", "duration is advisory") — verified
// against the synced corpus: zero findings, no false positives.
const INTERNAL_METADATA_PATTERNS = [
    { name: 'ticket-id', re: /\b(?:MA|CLA)-\d{4}\b/g },
    { name: 'consumer-note', re: /\(no [a-z -]+ consumer\)/gi },
    { name: 'te-token', re: /(?<![A-Za-z0-9_])te(?![A-Za-z0-9_])/g },
    { name: 'picker-note', re: /\bpicker\b/gi },
    { name: 'mechanical-marker', re: /\bmechanical marker\b/gi },
    { name: 'producer-note', re: /\bproducer\b/gi },
    { name: 'selection-advisory', re: /selection advisory/gi },
    { name: 'armed-target-note', re: /armed target resolves/gi },
];

function checkInternalMetadataLeaks(data, file) {
    if (file !== 'monsters.json') return;
    walk(data, (key, value, path) => {
        if (typeof value !== 'string') return;
        if (path.includes('automation') || path.includes('te_grants')) return;
        // `walk` passes the ANCESTOR path, so the key has to be appended here.
        const where = [...path, key].join('.');
        for (const p of INTERNAL_METADATA_PATTERNS) {
            const match = value.match(p.re);
            if (match) {
                const unique = [...new Set(match)];
                add('internal-metadata-leak', file, `${where} [${p.name}]: ${unique.slice(0, 3).join(', ')}`);
            }
        }
    });
}

// ─── Rule: soft-hyphen corruption — an invisible U+00AD smuggled into text ────────
// A soft hyphen is an invisible line-break hint that editors render as nothing, so it
// survives copy/paste into prose and then reads as a lost letter or a stray space
// ("dec­ipher", "non­ magical"). JSON.parse decodes the ­ escape into the real
// character, so a single scan of parsed values covers BOTH spellings — a raw-text scan
// of the file misses the escaped ones entirely. U+2011 NON-BREAKING-HYPHEN is
// deliberate typography ("sun‑baked" in 2024/races.json) and is NOT flagged.
function checkSoftHyphen(data, file) {
    walk(data, (key, value, path) => {
        if (typeof value !== 'string' || !value.includes('\u00ad')) return;
        // `walk` passes the ANCESTOR path, so the key has to be appended here.
        const where = [...path, key].join('.');
        const count = value.split('\u00ad').length - 1;
        add('soft-hyphen', file, `${where}: ${count} soft hyphen(s)`);
    });
}

// ─── Rule: manifest files with no data hook ──────────────────────────────────────
function checkOrphanedFiles(manifest) {
    let hooks = '';
    try {
        hooks = readFileSync(HOOKS_PATH, 'utf8');
    } catch {
        add('orphaned-file', '(all)', 'could not read src/data/dataServiceHooks.js');
        return;
    }
    manifest.forEach((file) => {
        if (!hooks.includes(`data/${file}`)) {
            add('orphaned-file', file, 'no hook in dataServiceHooks.js references this file');
        }
    });
}

async function main() {
    const writeReport = !process.argv.includes('--stdout');
    const manifest = await loadManifest();
    const checkedFiles = await loadCheckedFiles();

    checkedFiles.forEach((file) => {
        let data;
        try {
            data = JSON.parse(readFileSync(join(DATA_ROOT, file), 'utf8'));
        } catch (error) {
            add('unreadable-file', file, error.message);
            return;
        }
        checkSpaceInKeys(data, file);
        checkKeyInconsistency(data, file);
        checkSingularPluralKeys(data, file);
        checkValueCasing(data, file);
        checkFlatScalingMaps(data, file);
        checkMissingIndex(data, file);
        checkDoubledWordKey(data, file);
        checkEmptyPlaceholderObjects(data, file);
        checkCantripScalingKey(data, file);
        checkEmptyValues(data, file);
        checkDuplicateLevels(data, file);
        checkSpellAbilityMismatch(data, file);
        checkUnknownSkills(data, file);
        checkOcrSuspect(data, file);
        checkDiceNotationTypos(data, file);
        checkInternalMetadataLeaks(data, file);
        checkSoftHyphen(data, file);
        checkDuplicateListValues(data, file);
    });

    checkOrphanedFiles(manifest);

    const byRule = new Map();
    findings.forEach((finding) => {
        if (!byRule.has(finding.rule)) byRule.set(finding.rule, []);
        byRule.get(finding.rule).push(finding);
    });

    const lines = [
        '# Data quality report',
        '',
        'Generated by `npm run check-data-quality`. **Do not edit by hand** — it is overwritten on',
        'every run. These are flagged for fixing in `dnd-campaign-suite` (the authoritative source),',
        'then brought across with `npm run sync-data`. Per the agreed decision, the UI does not',
        'paper over any of them.',
        '',
        `Files checked: ${checkedFiles.length}. Findings: ${findings.length} across ${byRule.size} rules.`,
        '',
    ];

    [...byRule.keys()].sort().forEach((rule) => {
        const items = byRule.get(rule);
        lines.push(`## ${rule} (${items.length})`);
        lines.push('');
        items.slice(0, 60).forEach((item) => lines.push(`- \`${item.file}\` — ${item.detail}`));
        if (items.length > 60) lines.push(`- …and ${items.length - 60} more`);
        lines.push('');
    });

    const report = lines.join('\n');

    if (writeReport) {
        mkdirSync(dirname(REPORT_PATH), { recursive: true });
        writeFileSync(REPORT_PATH, report);
        console.log(`wrote ${REPORT_PATH} (${findings.length} findings)`);
    } else {
        console.log(report);
    }

    console.log(`\nsummary: ${findings.length} findings`);
    [...byRule.entries()]
        .sort((a, b) => b[1].length - a[1].length)
        .forEach(([rule, items]) => console.log(`  ${rule.padEnd(26)} ${items.length}`));
}

main();
