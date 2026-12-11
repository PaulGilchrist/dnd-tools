import './SpellFilter.css';
import SelectFilter from '../monsters/SelectFilter';
import { BOOKMARKED_FILTER_OPTIONS, normalizeBookmarkedFilterValue } from '../../utils/bookmarkedFilter';
import { MAX_NAME_LENGTH } from '../../utils/filterName';

/**
 * Common SpellFilter component - Filter form for spells
 * Works with both 5e and 2024 versions
 * @param {object} filter - Current filter state
 * @param {function} onFilterChange - Callback when filter changes
 */
function SpellFilter({ filter, onFilterChange }) {
    const handleChange = (field, value) => {
        if (onFilterChange) {
            onFilterChange({ ...filter, [field]: value });
           }
       };

    return (
           <form className="filter-form" onSubmit={(e) => e.preventDefault()}>
               {/* Name */}
               <label htmlFor="name" className="col-form-label">Name</label>
               <div className={`has-error ${filter.name && filter.name.length > MAX_NAME_LENGTH ? 'invalid' : ''}`}>
                   {/* Pattern mirrors the characters actually present in spell names
                       (letters, space, apostrophe, slash); escaped for u/v regex modes.
                       maxLength shares MAX_NAME_LENGTH with the validation bound
                       below, so typing can never produce the alert state. */}
                   <input 
                      type="text" 
                      className="form-control" 
                      id="name" 
                      name="name"
                      value={filter.name ?? ''}
                      onChange={(e) => handleChange('name', e.target.value)}
                      pattern="[A-Za-z '\/]+" 
                      maxLength={MAX_NAME_LENGTH}
                   />
                   {filter.name && filter.name.length > MAX_NAME_LENGTH && (
                       <div className="alert alert-danger">
                          Name should be less than 50 characters
                       </div>
                   )}
               </div>

               {/* Class */}
               <label htmlFor="class" className="col-form-label">Class</label>
               <select 
                              name="class" 
                              className="form-control"
                              value={filter.class ?? 'All'}
                              onChange={(e) => handleChange('class', e.target.value)}
                            >
                                <option value="All">All</option>
                                <option value="Bard">Bard</option>
                                <option value="Cleric">Cleric</option>
                                <option value="Druid">Druid</option>
                                <option value="Paladin">Paladin</option>
                                <option value="Ranger">Ranger</option>
                                <option value="Sorcerer">Sorcerer</option>
                                <option value="Warlock">Warlock</option>
                                <option value="Wizard">Wizard</option>
                            </select>

               {/* Levels */}
               <label htmlFor="levelMin" className="col-form-label">Level Range</label>
               <div className="spell-filter-level-range">
                   <input 
                      type="number" 
                      className="form-control level-min-input" 
                      id="levelMin" 
                      name="levelMin"
                      value={filter.levelMin ?? ''}
                      onChange={(e) => handleChange('levelMin', parseInt(e.target.value) || 0)}
                      min="0" 
                      max="9" 
                      step="1" 
                      placeholder="min"
                   />
                   <input 
                      type="number" 
                      className="form-control level-max-input" 
                      id="levelMax" 
                      name="levelMax"
                      value={filter.levelMax ?? ''}
                      onChange={(e) => handleChange('levelMax', parseInt(e.target.value) || 9)}
                      min="0" 
                      max="9" 
                      step="1" 
                      placeholder="max"
                   />
               </div>

               {/* Casting Time */}
               <label htmlFor="castingTime" className="col-form-label">Casting Time</label>
               <select 
                              name="castingTime" 
                              className="form-control"
                              value={filter.castingTime ?? 'All'}
                              onChange={(e) => handleChange('castingTime', e.target.value)}
                             >
                                 <option value="All">All</option>
                                 <option value="Action">Action</option>
                                 <option value="Bonus Action">Bonus Action</option>
                                 <option value="Non-Ritual, Long Cast Time">Non-Ritual, Long Cast Time</option>
                                 <option value="Reaction">Reaction</option>
                                 <option value="Ritual">Ritual</option>
                             </select>

               {/* Status */}
               <label htmlFor="status" className="col-form-label">Status</label>
               <select 
                              name="status" 
                              className="form-control"
                              value={filter.status ?? 'All'}
                              onChange={(e) => handleChange('status', e.target.value)}
                              >
                                  <option value="All">All</option>
                                  <option value="Known">Known</option>
                                  <option value="Prepared or Known Ritual">Prepared or Known Ritual</option>
                              </select>

                {/* Bookmarked — shares the sibling lanes' (monsters/magic-items/
                    equipment) 3-option contract via the same SelectFilter control
                    and BOOKMARKED_FILTER_OPTIONS vocabulary. The lane normalizes
                    the legacy persisted 'Bookmarked' value to 'true' on load; the
                    normalize call here is display-level defense-in-depth so the
                    select always shows the option matching the predicate's
                    semantics. */}
                <SelectFilter
                    label="Bookmarked"
                    name="bookmarked"
                    value={normalizeBookmarkedFilterValue(filter.bookmarked) ?? 'All'}
                    options={BOOKMARKED_FILTER_OPTIONS}
                    onChange={(value) => handleChange('bookmarked', value)}
                />
           </form>
       );
}

export default SpellFilter;