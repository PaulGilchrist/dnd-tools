import { useEffect } from 'react';
import { usePlayerClassLogic } from '../../../hooks/usePlayerClassLogic';
import PlayerClassHeader from './PlayerClassHeader';
import PlayerClassBasicInfo from './PlayerClassBasicInfo';
import PlayerClassFeatures from './PlayerClassFeatures';
import PlayerClassLevels from './PlayerClassLevels';
import PlayerClassSubclasses from './PlayerClassSubclasses';

// shownSubclass/onShowSubclass: the 5e subclass selection is CONTROLLED by the lane
// (PlayerClasses.jsx) through the dedicated ?subclass= URL param — the component used
// to keep it in hook-local state, so reload / deep link / version toggle lost it.
function PlayerClass({ playerClass, expand, onExpand, shownSubclass = '', onShowSubclass }) {
    const {
        isExpanded,
        setIsExpanded,
        shownLevel,
        getNameString,
        getPrerequisites,
        getSpells,
        toggleDetails,
        showLevel,
        classFeatures,
        subclassFeatures
    } = usePlayerClassLogic(playerClass, expand ? 1 : 0, shownSubclass);

    // Sync hook-local expansion to the lane's URL-derived prop (SpellCard/
    // MagicItemCard pattern): the state is seeded ONCE at mount from `expand`, so
    // without this the previous card stayed expanded when the lane's ?index= moved
    // to another class (dual-expansion divergence — the cold deep-link initializer
    // is untouched: on first render prop and state already agree). setIsExpanded is
    // the hook's raw useState setter (stable), listed for exhaustive-deps.
    useEffect(() => {
        if (expand !== isExpanded) {
            setIsExpanded(expand);
        }
    }, [expand, isExpanded, setIsExpanded]);

    // Forward the onExpand callback from parent
    const handleToggle = () => {
        toggleDetails();
        // Optional-call guard (F8 class, 2026-12-13 wave 1; MonsterCard run1#44 /
        // AbilityScore run1#69 precedent): onExpand is a parent notification and
        // may be omitted — an unguarded call threw TypeError on header click.
        // Semi-controlled card (hook state + prop-sync effect), so the local
        // toggle still flips isExpanded; a prop-less click just doesn't notify
        // the parent.
        onExpand?.(!isExpanded);
    };

    if (!playerClass) {
        return null;
    }

    return (
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={playerClass.index}>
            <PlayerClassHeader
                playerClass={playerClass}
                isExpanded={isExpanded}
                onToggle={handleToggle}
            />

            {isExpanded && (
                <div className="card-body">
                    <PlayerClassBasicInfo playerClass={playerClass} getNameString={getNameString} />
                    {/* Features that are not level specific */}
                    {playerClass.features && playerClass.features.length > 0 && (
                        <div>
                            <PlayerClassFeatures
                                features={playerClass.features}
                                shownLevel={shownLevel}
                                getPrerequisites={getPrerequisites}
                            />
                        </div>
                    )}
                    <br />
                    <div>
                        <PlayerClassLevels
                            playerClass={playerClass}
                            shownLevel={shownLevel}
                            onShowLevel={showLevel}
                            classFeatures={classFeatures}
                        />
                    </div>
                    <div>
                        <PlayerClassSubclasses
                            playerClass={playerClass}
                            shownLevel={shownLevel}
                            shownSubclass={shownSubclass}
                            onShowSubclass={onShowSubclass}
                            getSpells={getSpells}
                            classFeatures={classFeatures}
                            subclassFeatures={subclassFeatures}
                        />
                    </div>
                    <div>
                        {playerClass.page && (
                            <div>{playerClass.book} (page {playerClass.page})</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default PlayerClass;
