function Feat2024Filter({ filter, onFilterChange, children }) {
    const handleChange = (field, value) => {
        onFilterChange({ ...filter, [field]: value });
    };

    const featTypes = ['All', 'General Feat', 'Fighting Style Feat', 'Origin Feat', 'Epic Boon Feat'];
    const abilities = ['All', 'Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];
    const repeatableOptions = ['All', 'Yes', 'No'];

    return (
         <form className="filter-form">
             {/* Name Search */}
             <label htmlFor="name" className="col-form-label">Name</label>
             <input
                type="text"
                className="form-control"
                id="name"
                name="name"
                value={filter.name ?? ''}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Search feats..."
             />

             {/* Feat Type */}
             <label htmlFor="type" className="col-form-label">Type</label>
             <select
                name="type"
                className="form-control"
                id="type"
                value={filter.type ?? 'All'}
                onChange={(e) => handleChange('type', e.target.value)}
             >
                 {featTypes.map((type) => (
                     <option key={type} value={type}>
                         {type}
                     </option>
                 ))}
             </select>

             {/* Repeatable */}
             <label htmlFor="repeatable" className="col-form-label">Repeatable</label>
             <select
                name="repeatable"
                className="form-control"
                id="repeatable"
                value={filter.repeatable ?? 'All'}
                onChange={(e) => handleChange('repeatable', e.target.value)}
             >
                 {repeatableOptions.map((option) => (
                     <option key={option} value={option}>
                         {option}
                     </option>
                 ))}
             </select>

             {/* Minimum Level — the axis matches the FEAT's level prerequisite
                 (showFeat keeps feats with NO level requirement or a
                 requirement ≥ value), not character eligibility
                 (2026-12-13 QA backlog run 70). */}
             <label htmlFor="minLevel" className="col-form-label">Min Level (feat requires)</label>
             <input
                type="number"
                className="form-control"
                id="minLevel"
                name="minLevel"
                value={filter.minLevel ?? ''}
                onChange={(e) => handleChange('minLevel', parseInt(e.target.value) || 0)}
                min="0"
                max="20"
                step="1"
             />

             {/* Ability Score — the axis matches the FEAT's ability-score
                 prerequisite (prerequisites.ability_scores), not the
                 ability_score_increase benefit (2026-12-13 QA backlog run 70). */}
             <label htmlFor="abilityScore" className="col-form-label">Ability Score Prerequisite</label>
             <select
                name="abilityScore"
                className="form-control"
                id="abilityScore"
                value={filter.abilityScore ?? 'All'}
                onChange={(e) => handleChange('abilityScore', e.target.value)}
             >
                 {abilities.map((ability) => (
                     <option key={ability} value={ability}>
                         {ability}
                     </option>
                 ))}
             </select>

             {/* In-form extras slot — the lane's FilterResetControl passes
                 through here (SpellFilter children-slot pattern). */}
             {children}
         </form>
     );
}

export default Feat2024Filter;