import SelectFilter from '../../monsters/SelectFilter';
import { BOOKMARKED_FILTER_OPTIONS, normalizeBookmarkedFilterValue } from '../../../utils/bookmarkedFilter';
import {
    MAGIC_ITEM_RARITY_OPTIONS,
    MAGIC_ITEM_TYPE_OPTIONS,
    MAGIC_ITEM_ATTUNEMENT_OPTIONS
} from '../../../utils/magicItemFilterOptions';
import { MAX_NAME_LENGTH } from '../../../utils/filterName';

function MagicItems2024FilterForm({ filter, setFilter, onFilterChange, children }) {
    const handleNameChange = (e) => {
        const newFilter = { ...filter, name: e.target.value };
        setFilter(newFilter);
        onFilterChange?.(newFilter);
    };

    const handleRarityChange = (e) => {
        const newFilter = { ...filter, rarity: e.target.value };
        setFilter(newFilter);
        onFilterChange?.(newFilter);
    };

    const handleTypeChange = (e) => {
        const newFilter = { ...filter, type: e.target.value };
        setFilter(newFilter);
        onFilterChange?.(newFilter);
    };

    const handleAttunementChange = (e) => {
        const newFilter = { ...filter, attunement: e.target.value };
        setFilter(newFilter);
        onFilterChange?.(newFilter);
    };

    // SelectFilter passes the option value directly (not the event)
    const handleBookmarkedChange = (value) => {
        const newFilter = { ...filter, bookmarked: value };
        setFilter(newFilter);
        onFilterChange?.(newFilter);
    };

    return (
        <form className="filter-form" onSubmit={(e) => e.preventDefault()}>
            {/* Name */}
            <label htmlFor="name" className="col-form-label">Name</label>
            <div className={`has-error ${filter.name && filter.name.length > MAX_NAME_LENGTH ? 'invalid' : ''}`}>
                {/* Pattern mirrors the characters actually present in magic item names
                    (letters, digits, space, parens, apostrophe, comma, plus, hyphen);
                    escaped for u/v regex modes. maxLength shares MAX_NAME_LENGTH with
                    the validation bound below, so typing can never produce the alert. */}
                <input 
                    type="text" 
                    className="form-control" 
                    id="name" 
                    name="name"
                    value={filter.name ?? ''}
                    onChange={handleNameChange}
                    pattern="[A-Za-z0-9 \(\)',+'\-]+" 
                    maxLength={MAX_NAME_LENGTH}
                />
                {filter.name && filter.name.length > MAX_NAME_LENGTH && (
                    <div className="alert alert-danger">
                        Name should be less than 50 characters
                    </div>
                )}
            </div>

            {/* Rarity — vocabulary shared with the URL boundary
                (magicItemFilterUrl.js) via magicItemFilterOptions.js; the
                option VALUES are the lowercase rarity strings the data
                carries (labels are title case for display). */}
            <label htmlFor="rarity" className="col-form-label">Rarity</label>
            <select
                name="rarity"
                className="form-control"
                value={filter.rarity ?? 'All'}
                onChange={handleRarityChange}
            >
                {MAGIC_ITEM_RARITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                ))}
            </select>

            {/* Type — options mirror the type vocabulary in magic-items.json
                (every unique `type` value in the shared dataset, so every item
                is reachable through this axis). There is no Artifact TYPE:
                artifact is a rarity, covered by the Rarity dropdown above.
                MagicItems2024FilterForm.test.jsx locks this list to the data. */}
            <label htmlFor="type" className="col-form-label">Type</label>
            <select
                name="type"
                className="form-control"
                value={filter.type ?? 'All'}
                onChange={handleTypeChange}
            >
                {MAGIC_ITEM_TYPE_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                ))}
            </select>

            {/* Attunement — vocabulary shared with the URL boundary via
                magicItemFilterOptions.js (literal text values, NOT true/false). */}
            <label htmlFor="attunement" className="col-form-label">Attunement</label>
            <select
                name="attunement"
                className="form-control"
                value={filter.attunement ?? 'All'}
                onChange={handleAttunementChange}
            >
                {MAGIC_ITEM_ATTUNEMENT_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                ))}
            </select>

            {/* Bookmarked — shares the monster lane's option set (All /
                Bookmarked Only / Not Bookmarked) via the same SelectFilter
                control. The lane normalizes the legacy persisted 'Bookmarked'
                value to 'true' on load; the normalize call here is display-
                level defense-in-depth so the select always shows the option
                matching the predicate's semantics. */}
            <SelectFilter
                label="Bookmarked"
                name="bookmarked"
                value={normalizeBookmarkedFilterValue(filter.bookmarked) ?? 'All'}
                options={BOOKMARKED_FILTER_OPTIONS}
                onChange={handleBookmarkedChange}
            />
            {children}
        </form>
    );
}

export default MagicItems2024FilterForm;