/**
 * Field registry for public/data/spells.json and public/data/2024/spells.json.
 *
 * Filled in by Plan 04. Each entry is one of:
 *   { path: 'a.b.c', component: SingleInfo, config: { … } }   // rendered
 *   { path: 'a.b.c', exclude: 'reason' }                      // deliberately not rendered
 *
 * Paths start at the top level of the file; array indices are transparent (see
 * src/utils/fieldCoverage.js). A path covers everything nested beneath it.
 */
export const spells5eFields = [];

export const spells2024Fields = [];
