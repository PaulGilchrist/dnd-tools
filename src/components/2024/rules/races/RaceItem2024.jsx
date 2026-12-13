import { renderHtmlContent } from '../../../../utils/htmlUtils';
import { cardToggleProps } from '../../../../utils/cardToggleProps';
import { slugifyRaceName, getLanguages } from '../../../../utils/raceUtils';
import '../../../common/index.css';
import { RaceTraits, RaceSubraces } from './RaceComponents2024';

/**
 * The 2024 race card.
 *
 * `2024/races.json` has no `index` on any race (0 of 10), so cards are keyed on the slugified name —
 * the same approach `Feats.jsx` already uses for 2024 feats. Flagged upstream: `index` should be
 * added so both rule versions behave the same.
 *
 * The old version also read `age`, `alignment`, `book`, `page` and called `getAbilityBonuses`; none
 * of those keys exist in the 2024 data (2024 races genuinely have no ability scores), so those
 * branches were dead and have been removed.
 */
function RaceItem2024({ race, expand, onExpand }) {
    const toggleDetails = () => {
        // Optional-call guard (F8 class, 2026-12-13 wave 2; wave 1 Feat/RaceItem
        // precedent): onExpand is a parent notification and may be omitted — an
        // unguarded call threw TypeError on header click. Fully controlled card
        // (expand prop drives the body), so a prop-less click is a silent no-op —
        // expansion stays parent-driven.
        onExpand?.(!expand);
    };

    if (!race) {
        return null;
    }

    const raceId = slugifyRaceName(race.name);
    const languages = getLanguages(race);

    return (
        <div className={`card w-100 ${expand ? 'active' : ''}`} id={raceId}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */}
            <div className="card-header clickable" {...cardToggleProps(expand, toggleDetails)}>
                <div>
                    <div className="card-title">{race.name}</div>
                    <div>
                        <i>
                            {race.creature_type && <><b>Creature Type:</b> {race.creature_type}, </>}
                            <b>Size:</b> {race.size}, <b>Speed:</b> {race.speed} feet
                        </i>
                    </div>
                </div>
            </div>

            {expand && (
                <div className="card-body">
                    {race.description && (
                        <div className="description-section">
                            <div dangerouslySetInnerHTML={renderHtmlContent(race.description)} />
                        </div>
                    )}

                    {/* Size already appears in the header line; repeating it here doubled a
                        100-character sentence on the Aasimar card. */}
                    {race.damage_resistance && (
                        <div className="raceItem2024-damage-resistance">
                            <b>Damage Resistance:</b>&nbsp;{race.damage_resistance}<br />
                        </div>
                    )}

                    {languages && (
                        <div className="raceItem2024-languages">
                            <b>Languages:</b>&nbsp;{languages}<br />
                        </div>
                    )}

                    <RaceTraits race={race} />
                    <RaceSubraces race={race} />
                </div>
            )}
        </div>
    );
}

export default RaceItem2024;