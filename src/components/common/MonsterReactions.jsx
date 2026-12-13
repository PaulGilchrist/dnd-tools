import MonsterActionDetails from './MonsterActionDetails';
import { UsageBadge } from './MonsterActions';

/**
 * Common MonsterReactions component - Displays monster reactions
 * Works with normalized monster data from both 5e and 2024 versions
 *
 * Entries are normally normalized action objects, but a bare prose STRING is tolerated: the
 * adapters pass non-objects through untouched (normalizeAction returns strings as-is), so a
 * legacy string renders as its own text instead of collapsing to a bare ':' line — the same
 * shape handling MonsterActions applies.
 *
 * @param {object} monster - The normalized monster data object
 */
function MonsterReactions({ monster }) {
    if (!monster || !monster.reactions || monster.reactions.length === 0) {
        return null;
    }

    return (
        <div>
            {monster.reactions.map((reaction, index) => (
                <div key={reaction.name || `reaction-${index}`} className="reaction-item">
                    <b>
                        {typeof reaction === 'string' ? reaction : reaction.name}
                        {typeof reaction !== 'string' && <UsageBadge item={reaction} />}
                        :
                    </b>&nbsp;
                    {reaction.renderDescription && <span dangerouslySetInnerHTML={reaction.renderDescription()} />}
                    {typeof reaction !== 'string' && <MonsterActionDetails action={reaction} />}
                </div>
            ))}
        </div>
    );
}

export default MonsterReactions;