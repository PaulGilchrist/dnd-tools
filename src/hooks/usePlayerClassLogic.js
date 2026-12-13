import { useState } from 'react';
import { getNameString } from '../utils/monsterUtils.js';
import { getPrerequisites } from '../utils/classUtils.js';

// `shownSubclass` is CONTROLLED (run-30 URL-sync improvement): the lane owns the 5e
// subclass selection through the dedicated ?subclass= param, so the hook receives the
// current value instead of keeping its own state (the old internal state + showSubclass
// toggle were component-only — a reload / deep link / version toggle lost the selection).
export function usePlayerClassLogic(playerClass, initialShownLevel = 0, shownSubclass = '') {
    const [shownLevel, setShownLevel] = useState(() => initialShownLevel > 0 ? initialShownLevel : 1);
    const [isExpanded, setIsExpanded] = useState(() => !!initialShownLevel);

    // Spell prerequisites carry `{ index: "cleric-1", type: "level", name: "Cleric 1" }`.
    // The old code sliced the index with substring(levelIndex + 1, 2), which only worked while
    // levels stayed under 100 and silently broke on a missing prerequisite.
    const getSpellLevel = (prerequisite) => {
        if (!prerequisite) return '';
        const fromIndex = String(prerequisite.index || '').match(/-(\d+)$/);
        if (fromIndex) return fromIndex[1];
        const fromName = String(prerequisite.name || '').match(/(\d+)\s*$/);
        return fromName ? fromName[1] : '';
    };

    const getSpells = (spells) => {
        if (!spells || spells.length === 0) return '';
        let spellNames = '';
        let lastFeature = '';
        let lastLevel = '';
        spells.forEach((spell) => {
            const prerequisites = spell.prerequisites || [];
            const level = getSpellLevel(prerequisites[0]);
            let feature = '';
            if (prerequisites[1]) {
                feature = prerequisites[1].name;
                if (feature !== lastFeature) {
                    if (lastFeature !== '') {
                        spellNames += `<br/><br/>`;
                    }
                    spellNames += `<b>${feature}</b>:<br/>`;
                }
            }
            if (level !== lastLevel) {
                if (lastLevel !== '' && feature === lastFeature) {
                    spellNames += `<br/>`;
                }
                // Defensive path: a prereq-less spell yields level '' — emit the bare name
                // instead of a dangling `Level :` label (classUtils filter-Boolean idiom).
                spellNames += level !== '' ? `Level ${level}: ${spell.spell.name}` : spell.spell.name;
            } else {
                // Un-leveled group: first entry appends bare; later entries join with a
                // comma rather than a leading `, `.
                spellNames += spellNames === '' ? spell.spell.name : `, ${spell.spell.name}`;
            }
            lastFeature = feature;
            lastLevel = level;
        });
        return spellNames;
    };

    const updateFeatures = () => {
        if (!playerClass.class_levels) return [];
        
        const classLevels = playerClass.class_levels.filter((classLevel) => classLevel.level <= shownLevel);
        // Go through levels highest to lowest so is an ability increases at higher levels, that is the one retained in the array
        const classFeatures = [];
        for (let i = classLevels.length - 1; i >= 0; i--) {
            if (classLevels[i].features) {
                classLevels[i].features.forEach((feature) => {
                    const featureSummary = {
                        name: feature.name,
                        description: feature.description,
                        details: feature.details,
                        level: feature.level,
                        feature_specific: feature.feature_specific
                     };
                    if (!classFeatures.some((classFeature) => classFeature.name === feature.name)) {
                        classFeatures.push(featureSummary);
                     }
                  });
              }
          }
        return classFeatures;
     };

    const updateSubclassFeatures = () => {
        if (!shownSubclass || !playerClass.subclasses) return [];
        
        const subclass = playerClass.subclasses.find((clonedSubclass) => clonedSubclass.index === shownSubclass);
        if (!subclass || !subclass.class_levels) return [];

        const subclassLevels = subclass.class_levels.filter((classLevel) => classLevel.level <= shownLevel);
        const subclassFeatures = [];
        for (let i = subclassLevels.length - 1; i >= 0; i--) {
            if (subclassLevels[i].features) {
                subclassLevels[i].features.forEach((feature) => {
                    const featureSummary = {
                        name: feature.name,
                        description: feature.description,
                        details: feature.details,
                        level: feature.level,
                        feature_specific: feature.feature_specific
                    };
                    if (!subclassFeatures.some((subclassFeature) => subclassFeature.name === feature.name)) {
                        subclassFeatures.push(featureSummary);
                    }
                });
            }
        }
        return subclassFeatures;
    };

    const toggleDetails = () => {
        setIsExpanded(!isExpanded);
    };

    const showLevel = (level) => {
        if (level === shownLevel) {
            setShownLevel(0);
        } else {
            setShownLevel(level);
        }
    };

    const classFeatures = updateFeatures();
    const subclassFeatures = updateSubclassFeatures();

    return {
        isExpanded,
        // Exported so the component can sync this state to the lane's URL-derived
        // `expand` prop (SpellCard/MagicItemCard pattern — see PlayerClass.jsx).
        setIsExpanded,
        shownLevel,
        shownSubclass,
        getNameString,
        getPrerequisites,
        getSpells,
        toggleDetails,
        showLevel,
        classFeatures,
        subclassFeatures
    };
}
