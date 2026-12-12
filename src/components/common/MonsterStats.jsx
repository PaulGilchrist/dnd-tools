import { useState } from 'react';
import { getMonsterImageUrl } from '../../utils/monsterUtils';

/**
 * Common MonsterStats component - Displays basic monster statistics
 * Works with normalized monster data from both 5e and 2024 versions
 * @param {object} monster - The normalized monster data object
 * @param {function} handleImageClick - Callback to open image modal
 */
function MonsterStats({ monster, handleImageClick }) {
    // 7 of the 636 monsters have no public/images/<index>.jpg art yet (e.g.
    // fey-spirit-trickster, rhinoceros). Degrade gracefully: drop the whole image
    // box (thumbnail + artist credit) on load failure instead of showing a
    // broken-image icon and a dead fullscreen overlay. Cards are keyed by monster
    // index upstream, so this state resets per monster.
    const [imageFailed, setImageFailed] = useState(false);

    if (!monster) {
        return null;
    }

    return (
        <div className="stats">
            <div>
                <b>Armor Class:</b>&nbsp;{monster.armorClass}
                {monster.armorClassDetails && <span>({monster.armorClassDetails})</span>}
                {/* boolean on 6 monsters — a spell slot can raise the AC */}
                {monster.armorClassScalesWithSlot && (
                    <span> (scales with spell slot)</span>
                )}<br />
                <b>Hit Points:</b>&nbsp;{monster.hitPoints}&nbsp;({monster.hitDice})<br />
                {/* `initiative` is the raw number (488 monsters); `initiative_details` is the
                    printed string (420). Prefer the string, fall back to the number. */}
                {(monster.initiativeDetails || monster.initiative !== undefined && monster.initiative !== null) && (
                    <>
                        <b>Initiative:</b>&nbsp;
                        {monster.initiativeDetails
                            || `${monster.initiative >= 0 ? '+' : ''}${monster.initiative}`}<br />
                    </>
                )}
                <b>Speed:</b>&nbsp;{monster.speed?.walk ? monster.speed.walk : '0 ft.'}
                {monster.speed?.burrow && (
                    <span>, burrow {monster.speed.burrow}</span>
                )}
                {monster.speed?.climb && (
                    <span>, climb {monster.speed.climb}</span>
                )}
                {monster.speed?.fly && (
                    <span>, fly {monster.speed.fly}</span>
                )}
                {monster.speed?.hover && (
                    <span> (hover)</span>
                )}
                {monster.speed?.swim && (
                    <span>, swim {monster.speed.swim}</span>
                )}
                {monster.speed?.other && monster.speed.other.length > 0 && (
                    <span>, {monster.speed.other.join(', ')}</span>
                )}<br />
            </div>
            {!imageFailed && (
                <div className="monster-image">
                    {/* Keyboard-operable overlay opener (run-48 dialog/focus
                        fix): role=button + tabIndex make the thumbnail a real
                        tab stop so closing the overlay can return focus to it,
                        and Enter/Space open it — pre-fix the fullscreen image
                        was mouse-only. The cardToggleProps Enter/Space +
                        preventDefault contract (Space must never scroll). */}
                    <img
                        className="monster-thumbnail"
                        src={getMonsterImageUrl(monster.index)}
                        alt={monster.name}
                        role="button"
                        tabIndex={0}
                        aria-label={`View ${monster.name} image`}
                        onClick={handleImageClick}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                handleImageClick(event);
                            }
                        }}
                        onError={() => setImageFailed(true)}
                    />
                    {/* Image attribution — 368 of 636 monsters carry an `artist`. Shown on the card and
                        repeated in the full-size overlay. */}
                    {monster.artist && (
                        <div className="monster-image-credit">
                            <i>Artist: {monster.artist}</i>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default MonsterStats;