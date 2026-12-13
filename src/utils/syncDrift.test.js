// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

// src/utils/ → repo root (same path-resolution pattern as
// classesDataIntegrity.test.js — recount the `..` depth when copying).
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SYNC_SCRIPT = resolve(REPO_ROOT, 'scripts', 'sync-data.mjs');

// Mirrors parseArgs() in scripts/sync-data.mjs: the default source is the
// sibling dnd-campaign-suite checkout; the CAMPAIGN_SUITE_DATA env var
// overrides it. CI checkouts (and any machine) without the sibling repo skip
// this gate instead of failing — a skipped test still exits 0.
const SOURCE_DIR =
    process.env.CAMPAIGN_SUITE_DATA ||
    resolve(REPO_ROOT, '..', 'dnd-campaign-suite', 'public', 'data');
const sourceAvailable = existsSync(SOURCE_DIR);

// Automated early-warning for sync-data drift: `classesDataIntegrity.test.js`
// pins two values only; this gate covers the WHOLE manifest via the script's
// own --check mode (sha256 per file, exit 1 on any DRIFT/MISSING). --check is
// strictly read-only — copy mode is never invoked here.
describe.skipIf(!sourceAvailable)('sync-data drift gate (public/data vs dnd-campaign-suite)', () => {
    it(
        'sync-data.mjs --check exits 0: no drift, no missing manifest files',
        () => {
            // Hashing the 18 manifest JSON files takes <1s; the 15s cap is a
            // generous bound so a wedged child can never hang the suite.
            const result = spawnSync(process.execPath, [SYNC_SCRIPT, '--check'], {
                cwd: REPO_ROOT,
                encoding: 'utf8',
                timeout: 15000,
            });
            const output = `${result.stdout || ''}${result.stderr || ''}`;
            const lines = output.split('\n').filter(Boolean);
            // Failure message must name the problem: the DRIFT/MISSING/WOULD
            // lines the script prints per file, plus a tail of the output so
            // the summary line and any stderr diagnostics ride along.
            const problemLines = lines.filter((line) => /^(DRIFT|MISSING|WOULD)\b/.test(line));
            const tail = lines.slice(-10).join('\n');
            expect(
                result.status,
                `sync-data:check failed — exit status ${result.status}` +
                    (result.error ? ` (${result.error.message})` : '') +
                    '\n--- problem lines ---\n' +
                    (problemLines.join('\n') || '(none)') +
                    '\n--- tail of check output ---\n' +
                    tail
            ).toBe(0);
            expect(output, 'check summary should report zero drift').toContain('drift=0');
        },
        15000
    );
});