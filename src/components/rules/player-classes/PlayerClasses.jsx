import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useVersionedData } from '../../../hooks/useVersionedData';
import { useRuleVersion } from '../../../context/RuleVersionContext';
import { scrollIntoView } from '../../../data/utils';
import { normaliseIndexParam, slugify } from '../../../utils/slug';
import PlayerClass from './PlayerClass';
import PlayerClass2024 from '../../2024/rules/player-classes/PlayerClass2024';
import StateMessage from '../../common/StateMessage';
import './PlayerClasses.css';

const headerConfig = {
    '5e': {
        title: 'Classes',
        description: "Choose a class for your character. Your class defines your character's role in the game and determines their abilities, skills, and progression.",
    },
    '2024': {
        title: 'Player Classes',
        description: 'Classes from the 2024 Dungeons & Dragons rules update. Each class includes core traits, level progression, and major options (replacing traditional subclasses).',
    },
};

function PlayerClasses() {
    const [searchParams, setSearchParams] = useSearchParams();
    const { ruleVersion } = useRuleVersion();

    // Derive shownCard from URL params through the shared slug normaliser — same contract
    // as the races/maneuvers/backgrounds lanes (Races.jsx): ?index=BARBARIAN and
    // ?index=barbarian both resolve to the card's lowercase index (previously a local
    // .replace(/[\s+]/g,'-') made uppercase params a silent no-op).
    const shownCard = normaliseIndexParam(searchParams.get('index') || '');

    // Inner-section params (run-30 improvement): ?subclass= (5e subclass buttons) and
    // ?major= (2024 major-option cards) are DEDICATED slug params riding alongside
    // ?index= — the nested option ids contain spaces/case that would collide with
    // ?index='s slug-normalised CLASS-key space, so they never overload it. Reads go
    // through the same normaliseIndexParam (= slugify) discipline and resolve against
    // the EXPANDED class's roster: a garbage value, an inner param with no matching
    // expanded class, or one absent from the newly-active roster (version-toggle
    // mid-selection) is a silent no-op.
    const subclassParam = normaliseIndexParam(searchParams.get('subclass') || '');
    const majorParam = normaliseIndexParam(searchParams.get('major') || '');

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Fetch data directly from versioned hook — no local state copy
    const { data: playerClassesData, loading: playerClassesLoading, error: playerClassesError, retry: retryPlayerClasses } = useVersionedData('classes');

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
    };

    // Resolve an inner param to the expanded class's RAW option value ('' when the param
    // matches nothing — invalid value, wrong roster, or no expanded class). The RAW value
    // is what the cards compare against (DOM ids, required_major gates); only the URL
    // carries the slug. Roster absence is the version boundary: 5e classes carry no
    // `majors` and 2024 classes no `subclasses`, so a cross-version param resolves to ''
    // (inert) with no crash.
    const expandedPlayerClass = shownCard
        ? (playerClassesData || []).find((playerClass) => playerClass.index === shownCard)
        : null;

    const resolveInnerParam = (options, getOptionKey, param) => {
        if (!param || !expandedPlayerClass) return '';
        const match = (options || []).find((option) => slugify(getOptionKey(option)) === param);
        return match ? getOptionKey(match) : '';
    };

    const shownSubclass = resolveInnerParam(expandedPlayerClass?.subclasses, (subclass) => subclass.index, subclassParam);
    const shownMajor = resolveInnerParam(expandedPlayerClass?.majors, (major) => major.name, majorParam);

    // Toggle-resolved writes: the child sends the final value ('' = toggle-off; the toggle
    // decision lives with the option list, mirroring PlayerClass2024Majors' toggleMajor).
    // One functional setSearchParams per click rewrites ONLY this key, so ?index= and the
    // sibling inner param ride along untouched — an Abjurer→Evoker re-selection is a single
    // write. Collapsing the class card goes through expandCard's setSearchParams({}),
    // which clears the inner params with it (no orphans).
    const setInnerParam = (paramKey, rawValue) => {
        const slug = slugify(rawValue);
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            if (slug) {
                next.set(paramKey, slug);
            } else {
                next.delete(paramKey);
            }
            return next;
        });
    };

    if (playerClassesLoading) {
        return <div className="list"><div>Loading player classes...</div></div>;
    }

    // A failed data fetch is NOT a silent empty list — distinct error state +
    // retry action (same pattern as the filter lanes). Previously this lane
    // rendered silently empty on a failed fetch (playerClassesData?.map
    // short-circuited on null with no feedback).
    if (playerClassesError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load player classes" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryPlayerClasses}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    const header = headerConfig[ruleVersion] || headerConfig['5e'];

    return (
        <div className="list player-class-page">
            <div className="page-header">
                <h1 className="card-title">{header.title}</h1>
                <p className="page-description">{header.description}</p>
            </div>
            {playerClassesData?.map((playerClass) => (
                /* No id here: the inner PlayerClass/PlayerClass2024 card carries
                   id={playerClass.index}; duplicating it on the wrapper is
                   invalid HTML (d83b305 pattern). */
                <div key={playerClass.index}>
                    {ruleVersion === '2024' ? (
                        <PlayerClass2024
                            playerClass={playerClass}
                            expand={shownCard === playerClass.index}
                            onExpand={(expanded) => expandCard(playerClass.index, expanded)}
                            shownMajor={shownMajor}
                            onShowMajor={(majorName) => setInnerParam('major', majorName)}
                        />
                    ) : (
                        <PlayerClass
                            playerClass={playerClass}
                            expand={shownCard === playerClass.index}
                            onExpand={(expanded) => expandCard(playerClass.index, expanded)}
                            shownSubclass={shownSubclass}
                            onShowSubclass={(subclassIndex) => setInnerParam('subclass', subclassIndex)}
                        />
                    )}
                </div>
            ))}
        </div>
    );
}

export default PlayerClasses;
