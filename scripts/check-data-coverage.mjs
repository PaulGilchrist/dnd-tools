#!/usr/bin/env node
/*
 * check-data-coverage.mjs — report which fields in the synced D&D data are reachable in the UI.
 *
 * For every file in the registry (src/utils/field-configs/index.js) it walks the JSON, compares
 * each property path against the declared field registry, and reports:
 *
 *   unaccounted  a data path with no registry entry — i.e. data the UI cannot show
 *   stale        a registry entry that matches no data — upstream renamed or removed a field
 *   excluded     paths swallowed by a declared exclusion (currently only `automation`)
 *
 * Usage:
 *   node scripts/check-data-coverage.mjs                 # summary for every file
 *   node scripts/check-data-coverage.mjs --verbose       # summary + every unaccounted path
 *   node scripts/check-data-coverage.mjs --strict        # exit 1 if anything is unaccounted
 *   node scripts/check-data-coverage.mjs classes.json   # one file
 *
 * See .opencode/plan/dnd-data-coverage/00-foundation-data-coverage.md
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCoverage, formatCoverageReport } from '../src/utils/fieldCoverage.js';
import { DATA_FILE_REGISTRY, getConfigsFor } from '../src/utils/field-configs/index.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_ROOT = join(REPO_ROOT, 'public', 'data');

function parseArgs(argv) {
    const args = argv.slice(2);
    return {
        verbose: args.includes('--verbose') || args.includes('-v'),
        strict: args.includes('--strict'),
        files: args.filter((arg) => !arg.startsWith('-')),
    };
}

function load(file) {
    return JSON.parse(readFileSync(join(DATA_ROOT, file), 'utf8'));
}

function main() {
    const args = parseArgs(process.argv);

    const registry = args.files.length > 0
        ? DATA_FILE_REGISTRY.filter((entry) => args.files.includes(entry.file))
        : DATA_FILE_REGISTRY;

    if (registry.length === 0) {
        const unknown = args.files.filter(
            (file) => !DATA_FILE_REGISTRY.some((entry) => entry.file === file),
        );
        console.error(`no registered data file matches: ${unknown.join(', ')}`);
        console.error(`known files: ${DATA_FILE_REGISTRY.map((entry) => entry.file).join(', ')}`);
        process.exit(1);
    }

    let totalUnaccounted = 0;
    let totalStale = 0;
    const rows = [];

    registry.forEach((entry) => {
        let data;
        try {
            data = load(entry.file);
        } catch (error) {
            console.error(`ERROR     ${entry.file}: ${error.message}`);
            process.exitCode = 1;
            return;
        }

        const result = checkCoverage(data, getConfigsFor(entry.file));
        totalUnaccounted += result.unaccounted.length;
        totalStale += result.stale.length;

        const status = result.unaccounted.length === 0 && result.stale.length === 0 ? 'OK      ' : 'GAPS    ';
        rows.push(
            `${status} ${entry.file.padEnd(26)} paths=${String(result.dataPaths.length).padStart(5)}` +
            ` unaccounted=${String(result.unaccounted.length).padStart(5)}` +
            ` excluded=${String(result.excludedCount).padStart(5)}` +
            ` stale=${String(result.stale.length).padStart(3)}`,
        );

        if (args.verbose && (result.unaccounted.length > 0 || result.stale.length > 0)) {
            rows.push(formatCoverageReport(`  ${entry.label} (${entry.file})`, result));
        }
    });

    console.log(rows.join('\n'));
    console.log(
        `\nsummary: files=${registry.length} unaccounted=${totalUnaccounted} stale=${totalStale}`,
    );

    if (totalUnaccounted > 0) {
        console.log('\nRun with --verbose to list every unaccounted path.');
    }

    if (args.strict && (totalUnaccounted > 0 || totalStale > 0)) {
        console.error('\nstrict mode: unaccounted paths or stale registry entries remain');
        process.exit(1);
    }
}

main();
