import MonsterActionDetails from './MonsterActionDetails';

/**
 * Common MonsterLegendaryActions component - Displays legendary actions
 * Works with normalized monster data from both 5e and 2024 versions
 * @param {object} monster - The normalized monster data object
 */
function MonsterLegendaryActions({ monster }) {
    if (!monster || !monster.legendaryActions || monster.legendaryActions.length === 0) {
        return null;
    }

    const pool = monster.legendaryActions.find((action) => action.name && action.uses);

    return (
        <div>
            {pool && (
                <div>
                    Monster can take {pool.uses} legendary actions, only one at a time. At the end of
                    another creature&apos;s turn, the monster can take one of the following actions.
                </div>
            )}
            {monster.legendaryActions.map((legendaryAction, index) => (
                <div key={legendaryAction.name || `legendary-${index}`}>
                    <b>{legendaryAction.name}:</b>&nbsp;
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