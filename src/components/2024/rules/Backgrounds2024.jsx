import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { use2024Backgrounds } from '../../../data/dataService';
import { scrollIntoView } from '../../../data/utils';
import { cardToggleProps } from '../../../utils/cardToggleProps';
import { normaliseIndexParam } from '../../../utils/slug';
import Only2024ContentNotice from '../../common/Only2024ContentNotice';
import StateMessage from '../../common/StateMessage';

/**
 * One labelled line, omitted entirely when the value is absent.
 *
 * The old markup printed `<b>Tool Proficiency</b>: {undefined}` — an empty label on all 16 cards —
 * because it read `tool_proficiency` while the data key is `tool_proficiencies`.
 */
function BackgroundLine({ label, value }) {
    if (value === undefined || value === null || value === '') return null;
    return (
        <div>
            <b>{label}</b>:&nbsp;{value}
        </div>
    );
}

function BackgroundFeatures({ features }) {
    if (!Array.isArray(features) || features.length === 0) return null;

    return (
        <div>
            <b>Feature</b>
            {features.map((feature) => (
                <div key={feature.name}>
                    <i>{feature.name}:</i>&nbsp;{feature.description}
                </div>
            ))}
        </div>
    );
}

function Backgrounds2024() {
    // Derive shownCard from the URL so a cold ?index= deep link expands + scrolls the card and
    // expanding writes the param back (Conditions.jsx / Races.jsx pattern). normaliseIndexParam
    // slug-normalises the param so it matches the card's DOM id (background.index) however typed.
    const [searchParams, setSearchParams] = useSearchParams();
    const shownCard = normaliseIndexParam(searchParams.get('index') || '');

    const { data: backgroundsData, loading, error, retry } = use2024Backgrounds();

    // Scroll to the deep-linked card once data is loaded — the effect deps include the data so the
    // scroll fires after the cards render, not during the loading state (Races.jsx pattern). Only
    // scroll when the target actually exists, so a garbage ?index= is a silent no-op.
    useEffect(() => {
        if (backgroundsData && backgroundsData.length > 0 && shownCard) {
            const target = backgroundsData.find((background) => background.index === shownCard);
            if (target) {
                scrollIntoView(shownCard);
            }
        }
    }, [backgroundsData, shownCard]);

    if (loading) {
        return <div className="list"><div>Loading backgrounds...</div></div>;
    }

    // A failed data fetch is NOT a silent empty list — distinct error state +
    // retry action (same pattern as the filter lanes). Previously this lane
    // rendered silently empty on a failed fetch (the backgroundsData && guard
    // short-circuited on null with no feedback).
    if (error) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load backgrounds" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retry}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
    };

    return (
        <div className="list">
            <Only2024ContentNotice />
            <div className="page-header">
                <h1 className="card-title">Backgrounds</h1>
                <div className="page-description">A background represents the character&apos;s origins and life before becoming an adventurer. Each background provides ability score increases, a feat, skill proficiencies, tool proficiencies, and starting equipment options.</div>
            </div>
            {backgroundsData && backgroundsData.map((background) => (
                // No id on the wrapper: the card below already carries it, and two elements sharing
                // an id is invalid HTML (the same bug family as the 2024 race cards).
                <div key={background.index}>
                    <div
                        className={`card w-100 ${shownCard === background.index ? 'active' : ''}`}
                        id={background.index}
                    >
                        {/* Shared keyboard-toggle contract (cardToggleProps) —
                            whole-header variant, built per card inside the map. */}
                        <div
                            className="card-header clickable"
                            {...cardToggleProps(shownCard === background.index, () => expandCard(background.index, shownCard !== background.index))}
                        >
                            <div className="card-title">{background.name}</div>
                        </div>

                        {shownCard === background.index && (
                            <div className="card-body">
                                <div className="card-text">
                                    {background.description}
                                    <BackgroundLine label="Ability Scores" value={background.ability_scores} />
                                    <BackgroundLine label="Feat" value={background.feat} />
                                    <BackgroundLine label="Skill Proficiencies" value={background.skill_proficiencies} />
                                    {/* The data key is plural on all 16 backgrounds. */}
                                    <BackgroundLine label="Tool Proficiencies" value={background.tool_proficiencies} />
                                    <BackgroundLine label="Equipment" value={background.equipment} />
                                    <BackgroundFeatures features={background.features} />
                                    {background.book && (
                                        <BackgroundLine
                                            label="Source"
                                            value={background.page === undefined || background.page === null
                                                ? background.book
                                                : `${background.book} (page ${background.page})`}
                                        />
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default Backgrounds2024;