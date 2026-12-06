import { getNameString } from '../../utils/monsterUtils';
import { asLabel } from '../../utils/fieldFormatters';

/**
 * Common MonsterDefenses component - Displays monster defenses
 * Works with normalized monster data from both 5e and 2024 versions
 * @param {object} monster - The normalized monster data object
 */
function MonsterDefenses({ monster }) {
    if (!monster) {
        return null;
      }

    // Saving throws and skills arrive in three shapes: `{ modifier }`, `{ modifier, bonus }` and a
    // bare number. Reading `value.modifier` unconditionally rendered "+undefined" on the 79 saving
    // throws and 37 skills stored as bare numbers.
    const readModifier = (value) => {
        if (value === null || value === undefined) return undefined;
        if (typeof value === 'number') return value;
        if (typeof value === 'object') return value.modifier;
        return undefined;
    };

    const formatModifier = (value) => {
        const modifier = readModifier(value);
        if (modifier === undefined) return '';
        return `${modifier >= 0 ? '+' : ''}${modifier}`;
    };

    const getSavingThrows = () => {
        if (!monster.savingThrows || Object.keys(monster.savingThrows).length === 0) return '';
        const entries = Object.entries(monster.savingThrows);
        // The data uses both short (`str`) and long (`strength`) ability keys; 33 monsters mix them.
        const abilityMap = {
            str: 'STR', strength: 'STR',
            dex: 'DEX', dexterity: 'DEX',
            con: 'CON', constitution: 'CON',
            int: 'INT', intelligence: 'INT',
            wis: 'WIS', wisdom: 'WIS',
            cha: 'CHA', charisma: 'CHA',
        };
        return entries.map(([key, value]) => {
            const abilityName = abilityMap[String(key).toLowerCase()] || asLabel(key);
            const modifier = formatModifier(value);
            return modifier ? `${abilityName} ${modifier}` : abilityName;
         }).join(', ');
     };

    const getSkills = () => {
        if (!monster.skills || Object.keys(monster.skills).length === 0) return '';
        const entries = Object.entries(monster.skills);
        return entries.map(([key, value]) => {
            const skillName = asLabel(key);
            const modifier = formatModifier(value);
            return modifier ? `${skillName} ${modifier}` : skillName;
         }).join(', ');
     };

    const getSenses = () => {
        if (!monster.senses || Object.keys(monster.senses).length === 0) return '';
        let senses = '';
        if (monster.senses.blindsight) {
            senses += `blindsight ${monster.senses.blindsight}, `;
         }
        if (monster.senses.darkvision) {
            senses += `darkvision ${monster.senses.darkvision}, `;
         }
        if (monster.senses.truesight) {
            senses += `truesight ${monster.senses.truesight}, `;
         }
        if (monster.senses.tremorsense) {
            senses += `tremorsense ${monster.senses.tremorsense}, `;
         }
        if (monster.senses.passive_perception) {
            senses += `passive perception ${monster.senses.passive_perception}, `;
         }
        return senses.trim().replace(/, $/, '');
     };

    const hasSavingThrows = () => {
        return monster.savingThrows && Object.keys(monster.savingThrows).length > 0;
      };

    const hasSkills = () => {
        return monster.skills && Object.keys(monster.skills).length > 0;
      };

    return (
          <div className="monsterDefenses-monster-defenses">
              {hasSavingThrows() && (
                  <div>
                      <b>Saving Throws:</b>&nbsp;{getSavingThrows()}
                  </div>
              )}
              {hasSkills() && (
                  <div>
                      <b>Skills:</b>&nbsp;{getSkills()}
                  </div>
              )}
              {monster.conditionImmunities && monster.conditionImmunities.length > 0 && (
                  <div>
                      <b>Condition Immunities:</b>&nbsp;{getNameString(monster.conditionImmunities)}
                  </div>
              )}
              {monster.damageImmunities && monster.damageImmunities.length > 0 && (
                  <div>
                      <b>Damage Immunities:</b>&nbsp;{getNameString(monster.damageImmunities)}
                  </div>
              )}
              {monster.damageResistances && monster.damageResistances.length > 0 && (
                  <div>
                      <b>Damage Resistances:</b>&nbsp;{getNameString(monster.damageResistances)}
                  </div>
              )}
              {monster.damageVulnerabilities && monster.damageVulnerabilities.length > 0 && (
                  <div>
                      <b>Damage Vulnerabilities:</b>&nbsp;{getNameString(monster.damageVulnerabilities)}
                  </div>
              )}
              {monster.immunities && monster.immunities.length > 0 && (
                  <div>
                      <b>Immunities:</b>&nbsp;{getNameString(monster.immunities)}
                  </div>
              )}
              {monster.vulnerabilities && monster.vulnerabilities.length > 0 && (
                  <div>
                      <b>Vulnerabilities:</b>&nbsp;{getNameString(monster.vulnerabilities)}
                  </div>
              )}
              {monster.resistances && monster.resistances.length > 0 && (
                  <div>
                      <b>Resistances:</b>&nbsp;{getNameString(monster.resistances)}
                  </div>
              )}
              <div>
                  <b>Senses:</b>&nbsp;{getSenses()}
              </div>
              {monster.languages && (
                  <div>
                      <b>Languages:</b>&nbsp;{monster.languages}
                  </div>
              )}
              {monster.environments && monster.environments.length > 0 && (
                  <div>
                      <b>Environments:</b>&nbsp;{getNameString(monster.environments)}
                  </div>
              )}
              {monster.allies && monster.allies.length > 0 && (
                  <div>
                      <b>Allies:</b>&nbsp;{getNameString(monster.allies)}
                  </div>
              )}
              {monster.enemies && monster.enemies.length > 0 && (
                  <div>
                      <b>Enemies:</b>&nbsp;{getNameString(monster.enemies)}
                  </div>
              )}
              {monster.challengeRating && (
                  <div>
                      <b>Challenge:</b>&nbsp;{monster.challengeRating}&nbsp;({monster.xp} XP)
                  </div>
              )}
              {monster.legendaryResistance && monster.legendaryResistance > 0 && (
                  <div>
                      <b>Legendary Resistance:</b>&nbsp;{monster.legendaryResistance} uses/day
                  </div>
              )}
              {/* null on 122 of 636 monsters — rendered only where the data has a value. */}
              {monster.proficiencyBonus !== undefined && monster.proficiencyBonus !== null && (
                  <div>
                      <b>Proficiency Bonus:</b>&nbsp;+{monster.proficiencyBonus}
                  </div>
              )}
              {monster.equipment && monster.equipment.length > 0 && (
                  <div>
                      <b>Equipment:</b>&nbsp;{monster.equipment.join(', ')}
                  </div>
              )}
              {monster.habitat && (
                  <div>
                      <b>Habitat:</b>&nbsp;{monster.habitat}
                  </div>
              )}
              {monster.treasure && (
                  <div>
                      <b>Treasure:</b>&nbsp;{monster.treasure}
                  </div>
              )}
          </div>
      );
}

export default MonsterDefenses;