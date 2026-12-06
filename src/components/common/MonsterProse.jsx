import { renderHtmlContent } from '../../utils/htmlUtils';

/**
 * The prose tail of a monster card: flavor text, description, source citation and combat strategy.
 *
 * Extracted from MonsterCard to keep it inside the `max-lines-per-function` limit and to give the
 * flavor-text block (added in plan 03) a home of its own.
 *
 * `flavor_text` is atmosphere and `description` is mechanics — 14 monsters carry both, so both
 * render rather than one replacing the other.
 *
 * @param {object} props
 * @param {object} props.monster - normalised monster data
 */
function MonsterProse({ monster }) {
    if (!monster) return null;

    return (
        <>
            {monster.flavorText && (
                <div>
                    <hr />
                    <div className="monster-card-flavor-text">
                        <i>{monster.flavorText}</i>
                    </div>
                </div>
            )}
            {monster.description && (
                <div>
                    <hr />
                    <h5>Description</h5>
                    <div dangerouslySetInnerHTML={renderHtmlContent(monster.description)} />
                    <br />
                    {monster.page && (
                        <div>{monster.book} (page {monster.page})</div>
                    )}
                </div>
            )}
            {monster.combatStrategy && (
                <div>
                    <hr />
                    <div className="monster-card-combat-strategy">
                        <h5><i className="fa-solid fa-chess" />Combat Strategy</h5>
                        <div dangerouslySetInnerHTML={renderHtmlContent(monster.combatStrategy)} />
                    </div>
                </div>
            )}
        </>
    );
}

export default MonsterProse;