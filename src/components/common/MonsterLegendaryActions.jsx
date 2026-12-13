import MonsterActionDetails from './MonsterActionDetails';

/**
 * Keys a pool-carrier item may have beyond the structural minimum.
 *
 * The pool carrier in monsters.json is the pseudo-entry "Legendary Action Uses: N" (sometimes
 * "General", sometimes suffixed "(M in Lair)") whose raw keyset is exactly {name, uses,
 * description}. The adapter's normalizeAction injects `renderDescription` (a function) plus
 * camelCase aliases whose values are `undefined` when the raw key is absent — both are ignored
 * when deciding whether an item carries action mechanics.
 */
const POOL_ITEM_KEYS = new Set(['name', 'uses', 'description']);

/**
 * Structural pool-carrier detection (run-22 backlog): an item WITH `uses` and NO
 * action-mechanical keys beyond name/uses/description. Real legendary actions (e.g. the lich's
 * Deathly Teleport / Disrupt Life) carry mechanical keys such as `damage_dice_primary`,
 * `save_dc` or `recharge`, so they are never treated as the pool.
 *
 * @param {*} item - a normalised legendary-action item
 * @returns {boolean}
 */
function isLegendaryActionPool(item) {
    if (typeof item !== 'object' || item === null || !item.uses) return false;
    return Object.keys(item).every(
        (key) => POOL_ITEM_KEYS.has(key) || item[key] === undefined || typeof item[key] === 'function'
    );
}

/**
 * The lair variant rides in the pool item's NAME ("Legendary Action Uses: 3 (4 in Lair)") —
 * there is no structured lair field in the data. A missing/unparseable name yields null.
 *
 * @param {*} name
 * @returns {string|null} the lair use count as a string, e.g. "4"
 */
function parseLairUses(name) {
    if (typeof name !== 'string') return null;
    const match = name.match(/\((\d+) in Lair\)/);
    return match ? match[1] : null;
}

/**
 * Common MonsterLegendaryActions component - Displays legendary actions
 * Works with normalized monster data from both 5e and 2024 versions
 *
 * Entries are normally normalized action objects, but a bare prose STRING is tolerated: the
 * adapters pass non-objects through untouched (normalizeAction returns strings as-is), so a
 * legacy string renders as its own text instead of collapsing to a bare ':' line — the same
 * shape handling MonsterActions applies.
 *
 * @param {object} monster - The normalized monster data object
 */
function MonsterLegendaryActions({ monster }) {
    if (!monster || !monster.legendaryActions || monster.legendaryActions.length === 0) {
        return null;
    }

    // The pool carrier is the section's intro sentence — suppressing its raw row avoids the
    // double render ("Legendary Action Uses: 3 … Uses: 3") observed live on aboleth in run 22.
    const pool = monster.legendaryActions.find(isLegendaryActionPool);
    const lairUses = pool ? parseLairUses(pool.name) : null;
    const actions = pool
        ? monster.legendaryActions.filter((legendaryAction) => legendaryAction !== pool)
        : monster.legendaryActions;

    return (
        <div>
            {pool && (
                <div>
                    Monster can take {pool.uses} legendary actions{lairUses && ` (${lairUses} in Lair)`}, only one
                    at a time. At the end of another creature&apos;s turn, the monster can take one of the
                    following actions.
                </div>
            )}
            {actions.map((legendaryAction, index) => (
                <div key={legendaryAction.name || `legendary-${index}`}>
                    <b>
                        {typeof legendaryAction === 'string' ? legendaryAction : legendaryAction.name}:
                    </b>&nbsp;
                    {legendaryAction.renderDescription && (
                        <span dangerouslySetInnerHTML={legendaryAction.renderDescription()} />
                    )}
                    {typeof legendaryAction !== 'string' && (
                        <MonsterActionDetails action={legendaryAction} />
                    )}
                </div>
            ))}
        </div>
    );
}

export default MonsterLegendaryActions;