import { groupSpellsByLandType } from '../../../../utils/spellUtils';

/**
 * A major's spell list. When the spells carry a `landType` (Druid / Circle of the Land) they are
 * grouped into labelled sub-lists; otherwise the list renders flat as before.
 */
const SpellRow = ({ spell }) => (
    <div className="spell-item">
        <span className="spell-level">{spell.name}</span>
        <small> (Level {spell.level})</small>
    </div>
);

function MajorSpells2024({ spells }) {
    if (!Array.isArray(spells) || spells.length === 0) return null;

    const hasAnyLandType = spells.some((spell) => spell && spell.landType);

    if (!hasAnyLandType) {
        return (
            <div className="spells-grid">
                {spells.map((spell) => <SpellRow key={spell.name} spell={spell} />)}
            </div>
        );
    }

    return (
        <div className="class2024-land-groups">
            {groupSpellsByLandType(spells).map((group) => (
                <div key={group.landType || 'other'} className="class2024-land-group">
                    <b>{group.label}:</b>
                    <div className="spells-grid">
                        {group.spells.map((spell) => (
                            <SpellRow key={`${group.landType}-${spell.name}`} spell={spell} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default MajorSpells2024;