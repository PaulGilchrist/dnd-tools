#!/usr/bin/env node
/*
 * sync-data.mjs — one-way sync of authoritative D&D reference data from
 * dnd-campaign-suite into dnd-tools.
 *
 * dnd-campaign-suite/public/data is the SOURCE OF TRUTH. This script copies the
 * shared MANIFEST below into dnd-tools/public/data. Files that exist only in
 * dnd-tools (locations, rules, monster-subtypes, …) and files that exist only in
 * campaign-suite (settlements, shop-names, …) are deliberately left untouched.
 *
 * Usage:
 *   node scripts/sync-data.mjs                # copy changed files
 *   node scripts/sync-data.mjs --dry-run      # list what would change, no writes
 *   node scripts/sync-data.mjs --check        # report drift; exit 1 if out of sync
 *   node scripts/sync-data.mjs --source <dir> # override the campaign-suite data dir
 *                                              # (or set env CAMPAIGN_SUITE_DATA)
 *
 * If campaign-suite adds a new shared file, add it to MANIFEST below.
 */
import { readFileSync, mkdirSync, copyFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE = resolve(REPO_ROOT, '..', 'dnd-campaign-suite', 'public', 'data');
const DEST = join(REPO_ROOT, 'public', 'data');

// The shared/authoritative manifest (11 × 5e + 7 × 2024 + 2 × name banks = 20). Keep in sync with
// .opencode/plans/02-data-sync.md.
//
// Six files were dropped in plan 07 Part B because nothing in the UI reads them and their contents
// already appear inside other files' choice lists: languages, alignments, resistances-immunities,
// environments, actions and passive-skills. They stay in dnd-campaign-suite; we simply stopped
// fetching them.
//
// `npc-names.json` and `building-names.json` joined the manifest in the npc-names-unify plan, which
// REVERSES plan 07's Q5 decision ("merge npc-names.json into names.json, deduplicated"). The old
// claim that npc-names.json "is local-only and has no upstream counterpart" was never true — an
// upstream copy has always existed here — and the merge it described left 143 duplicate entries
// behind. names.json is now dissolved into the upstream npc-names.json and deleted; dnd-campaign-suite
// owns both name banks.
// Exported so scripts/check-data-coverage.mjs and scripts/check-data-quality.mjs can reuse it
// rather than keeping a second copy of the list.
export const MANIFEST = [
    // 5e
    'ability-scores.json',
    'classes.json',
    'conditions.json',
    'equipment.json',
    'feats.json',
    'fighting-styles.json',
    'magic-items.json',
    'monsters.json',
    'races.json',
    'spells.json',
    'wild-magic-surge.json',
    // 2024
    '2024/backgrounds.json',
    '2024/classes.json',
    '2024/feats.json',
    '2024/maneuvers.json',
    '2024/races.json',
    '2024/spells.json',
    '2024/weapon-mastery.json',
    // name banks (authored upstream, consumed by the /names page)
    'building-names.json',
    'npc-names.json',
];

function parseArgs(argv) {
    const args = {
        dryRun: false,
        check: false,
        source: process.env.CAMPAIGN_SUITE_DATA || DEFAULT_SOURCE,
    };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--dry-run') args.dryRun = true;
        else if (a === '--check') args.check = true;
        else if (a === '--source') args.source = argv[++i];
        else if (a.startsWith('--source=')) args.source = a.slice('--source='.length);
    }
    return args;
}

function sha256(file) {
    return createHash('sha256').update(readFileSync(file)).digest('hex');
}

function identical(src, dst) {
    if (!existsSync(dst)) return false;
    return statSync(src).size === statSync(dst).size && sha256(src) === sha256(dst);
}

function main() {
    const args = parseArgs(process.argv.slice(2));
    const mode = args.check ? 'check' : args.dryRun ? 'dry-run' : 'copy';
    console.log(`sync-data [${mode}]`);
    console.log(`  source: ${args.source}`);
    console.log(`  dest:   ${DEST}\n`);

    let copied = 0;
    let unchanged = 0;
    let missing = 0;
    let drift = 0;

    for (const rel of MANIFEST) {
        const src = join(args.source, rel);
        const dst = join(DEST, rel);

        if (!existsSync(src)) {
            console.warn(`MISSING  ${rel} (absent from source)`);
            missing++;
            drift++;
            continue;
        }

        if (identical(src, dst)) {
            unchanged++;
            console.log(`same     ${rel}`);
            continue;
        }

        if (mode === 'copy') {
            mkdirSync(dirname(dst), { recursive: true });
            copyFileSync(src, dst);
            copied++;
            console.log(`copied   ${rel}`);
        } else {
            drift++;
            console.log(`${mode === 'check' ? 'DRIFT   ' : 'WOULD   '} ${rel}`);
        }
    }

    console.log(`\nsummary: copied=${copied} unchanged=${unchanged} missing=${missing} drift=${drift}`);

    if (missing > 0) {
        console.error('one or more manifest files are missing from the source');
        process.exit(1);
    }
    if (args.check && drift > 0) {
        console.error('data is out of sync with dnd-campaign-suite');
        process.exit(1);
    }
}

// Only run when executed directly, so importing MANIFEST does not trigger a sync.
const invokedDirectly = process.argv[1]
    && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (invokedDirectly) {
    main();
}