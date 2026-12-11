import MonsterActionDetails from './MonsterActionDetails';
import { formatUsage, isAlreadyDescribed } from '../../utils/monsterActionFormat';

/**
 * Usage / recharge badge shown after an action's name.
 *
 * Both `usage` shapes exist in the data — a bare string ("2/Day") and an object
 * `{ type, times, dice, min_value, rest_types }` — plus the 2024 `recharge` string.
 *
 * A part the name already states is suppressed: the printed stat-block convention embeds the
 * usage in the name itself ("Acid Breath (Recharge 5-6)"), so an unconditional badge
 * duplicated the parenthetical. Same discipline as the clause builder's `skipDescribed` — a
 * plain substring test via `isAlreadyDescribed`, checked per part so a usage+recharge
 * combination only drops the stated one.
 */
function UsageBadge({ item }) {
    const parts = [];

    const usageText = formatUsage(item.usage);
    if (usageText && !isAlreadyDescribed(item.name, usageText)) parts.push(usageText);

    if (item.recharge) {
        const rechargeText = `Recharge ${String(item.recharge).replace(/^Recharge\s*/i, '')}`;
        if (!isAlreadyDescribed(item.name, rechargeText)) parts.push(rechargeText);
    }

    if (parts.length === 0) return null;
    return <span>&nbsp;({parts.join(', ')})</span>;
}

/**
 * Common MonsterActions component - Displays monster actions, traits, bonus actions, and lair actions
 * Works with normalized monster data from both 5e and 2024 versions
 * @param {object} monster - The normalized monster data object
 * @param {string} sectionType - The type of section to display: 'actions', 'traits', 'bonusActions', or 'lairActions'
 */
function MonsterActions({ monster, sectionType = 'actions' }) {
    if (!monster) {
        return null;
    }

    let items = [];
    if (sectionType === 'actions') {
        items = monster.actions || [];
    } else if (sectionType === 'traits') {
        items = monster.traits || [];
    } else if (sectionType === 'bonusActions') {
        items = monster.bonusActions || [];
    } else if (sectionType === 'lairActions') {
        // Lair actions arrive as `{ summary, actions, usage }` after normalisation, but the legacy
        // bare-array shape is still tolerated. MonsterCard normally renders this section itself.
        items = Array.isArray(monster.lairActions)
            ? monster.lairActions
            : (monster.lairActions?.actions || []);
    }

    if (!Array.isArray(items) || items.length === 0) {
        return null;
    }

    return (
        <div>
            {items.map((item, index) => (
                <div key={item.name || `item-${index}`}>
                    <b>
                        {typeof item === 'string' ? item : item.name}
                        {typeof item !== 'string' && <UsageBadge item={item} />}
                        :
                    </b>&nbsp;
                    {item.renderDescription && <span dangerouslySetInnerHTML={item.renderDescription()} />}
                    {typeof item !== 'string' && <MonsterActionDetails action={item} />}
                    <br />
                </div>
            ))}
        </div>
    );
}

export default MonsterActions;
export { UsageBadge };