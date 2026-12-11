import MonsterActionDetails from './MonsterActionDetails';
import { UsageBadge } from './MonsterActions';

/**
 * Common MonsterReactions component - Displays monster reactions
 * Works with normalized monster data from both 5e and 2024 versions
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
                        {reaction.name}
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