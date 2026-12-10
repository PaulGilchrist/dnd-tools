import SelectFilter from '../../monsters/SelectFilter';
import { BOOKMARKED_FILTER_OPTIONS, normalizeBookmarkedFilterValue } from '../../../utils/bookmarkedFilter';
import { MAX_NAME_LENGTH } from '../../../utils/filterName';

function MagicItems2024FilterForm({ filter, setFilter, onFilterChange }) {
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

            {/* Rarity */}
            <label htmlFor="rarity" className="col-form-label">Rarity</label>
            <select 
                name="rarity" 
                className="form-control"
                value={filter.rarity ?? 'All'}
                onChange={handleRarityChange}
            >
                <option>All</option>
                <option value="common">Common</option>
                <option value="uncommon">Uncommon</option>
                <option value="rare">Rare</option>
                <option value="very rare">Very Rare</option>
                <option value="legendary">Legendary</option>
                <option value="artifact">Artifact</option>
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
                <option>All</option>
                <option value="Wondrous Item">Wondrous Item</option>
                <option value="Rod">Rod</option>
                <option value="Staff">Staff</option>
                <option value="Wand">Wand</option>
                <option value="Weapon">Weapon</option>
                <option value="Armor">Armor</option>
                <option value="Shield">Shield</option>
                <option value="Potion">Potion</option>
                <option value="Scroll">Scroll</option>
                <option value="Ring">Ring</option>
                <option value="Amulet">Amulet</option>
            </select>

            {/* Attunement */}
            <label htmlFor="attunement" className="col-form-label">Attunement</label>
            <select 
                name="attunement" 
                className="form-control"
                value={filter.attunement ?? 'All'}
                onChange={handleAttunementChange}
            >
                <option>All</option>
                <option>Required</option>
                <option>Not Required</option>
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
        </form>
    );
}

export default MagicItems2024FilterForm;