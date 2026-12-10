import { useState } from 'react';
import { use2024Backgrounds } from '../../../data/dataService';
import Only2024ContentNotice from '../../common/Only2024ContentNotice';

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
    const [shownCard, setShownCard] = useState('');

    const { data: backgroundsData, loading } = use2024Backgrounds();

    if (loading) {
        return <div className="list"><div>Loading backgrounds...</div></div>;
    }

    const expandCard = (index) => {
        setShownCard(shownCard === index ? '' : index);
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
                        <div
                            className="card-header clickable"
                            onClick={() => expandCard(background.index)}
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