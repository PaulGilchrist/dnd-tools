/**
 * Single source of truth for "which data file is checked against which field registry".
 *
 * Consumed by:
 *   - src/utils/fieldCoverage.test.js  (Vitest, the enforcement)
 *   - scripts/check-data-coverage.mjs  (standalone CLI, the baseline report)
 *
 * `file` paths are relative to `public/data`. Files deliberately absent from this list are NOT
 * checked — that is how the dropped enumeration files (languages, alignments,
 * resistances-immunities, environments, actions, passive-skills) stay out of the manifest without
 * being hidden as "exclusions".
 *
 * `names.json` used to sit here and is gone. Its contents were merged into `npc-names.json`, which
 * dnd-campaign-suite owns and this repo syncs, and the non-race banks moved to a new
 * `building-names.json`. Both are registered below.
 */
import { withGlobalExclusions } from './_exclusions.js';
import { classes5eFields } from './classes-5e.js';
import { classes2024Fields } from './classes-2024.js';
import { monstersFields } from './monsters.js';
import { spells5eFields, spells2024Fields } from './spells.js';
import { feats5eFields, feats2024Fields } from './feats.js';
import { races5eFields, races2024Fields } from './races.js';
import { magicItemsFields } from './magic-items.js';
import { equipmentFields } from './equipment.js';
import {
    conditionsFields,
    abilityScoresFields,
    monsterTypesFields,
    monsterSubtypesFields,
    locationsFields,
    rulesFields,
    weaponPropertiesFields,
    weaponMastery2024Fields,
} from './reference.js';
import {
    maneuvers2024Fields,
    backgrounds2024Fields,
    wildMagicSurgeFields,
    fightingStylesFields,
    npcNamesFields,
    buildingNamesFields,
} from './misc.js';

export const DATA_FILE_REGISTRY = [
    { file: 'classes.json', label: '5e classes', configs: classes5eFields },
    { file: '2024/classes.json', label: '2024 classes', configs: classes2024Fields },
    { file: 'monsters.json', label: 'monsters', configs: monstersFields },
    { file: 'spells.json', label: '5e spells', configs: spells5eFields },
    { file: '2024/spells.json', label: '2024 spells', configs: spells2024Fields },
    { file: 'feats.json', label: '5e feats', configs: feats5eFields },
    { file: '2024/feats.json', label: '2024 feats', configs: feats2024Fields },
    { file: 'races.json', label: '5e races', configs: races5eFields },
    { file: '2024/races.json', label: '2024 races', configs: races2024Fields },
    { file: 'magic-items.json', label: 'magic items', configs: magicItemsFields },
    { file: 'equipment.json', label: 'equipment', configs: equipmentFields },
    { file: '2024/maneuvers.json', label: '2024 maneuvers', configs: maneuvers2024Fields },
    { file: '2024/backgrounds.json', label: '2024 backgrounds', configs: backgrounds2024Fields },
    { file: 'wild-magic-surge.json', label: 'wild magic surge', configs: wildMagicSurgeFields },
    { file: 'fighting-styles.json', label: 'fighting styles', configs: fightingStylesFields },
    { file: 'npc-names.json', label: 'npc names', configs: npcNamesFields },
    { file: 'building-names.json', label: 'building names', configs: buildingNamesFields },
    { file: 'conditions.json', label: 'conditions', configs: conditionsFields },
    { file: 'ability-scores.json', label: 'ability scores', configs: abilityScoresFields },
    { file: 'monster-types.json', label: 'monster types', configs: monsterTypesFields },
    { file: 'monster-subtypes.json', label: 'monster subtypes', configs: monsterSubtypesFields },
    { file: 'locations.json', label: 'locations', configs: locationsFields },
    { file: 'rules.json', label: 'rules', configs: rulesFields },
    { file: 'weapon-properties.json', label: 'weapon properties', configs: weaponPropertiesFields },
    { file: '2024/weapon-mastery.json', label: '2024 weapon mastery', configs: weaponMastery2024Fields },
];

/**
 * Registry entries for one data file, with the global exclusions merged in.
 * @param {string} file - path relative to public/data
 * @returns {Array}
 */
export function getConfigsFor(file) {
    const entry = DATA_FILE_REGISTRY.find((item) => item.file === file);
    if (!entry) return withGlobalExclusions([]);
    return withGlobalExclusions(entry.configs);
}
