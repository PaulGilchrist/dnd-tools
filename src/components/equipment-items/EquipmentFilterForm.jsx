import SelectFilter from '../monsters/SelectFilter';
import { BOOKMARKED_FILTER_OPTIONS, normalizeBookmarkedFilterValue } from '../../utils/bookmarkedFilter';
import { MAX_NAME_LENGTH } from '../../utils/filterName';

function EquipmentFilterForm({ filter, setFilter, onFilterChange }) {
    const handleNameChange = (e) => {
        const newFilter = { ...filter, name: e.target.value };
        setFilter(newFilter);
        onFilterChange(newFilter);
    };

    const handleCategoryChange = (e) => {
        const newFilter = { ...filter, category: e.target.value };
        setFilter(newFilter);
        onFilterChange(newFilter);
    };

    const handleRangeChange = (e) => {
        const newFilter = { ...filter, range: e.target.value };
        setFilter(newFilter);
        onFilterChange(newFilter);
    };

    const handlePropertyChange = (e) => {
        const newFilter = { ...filter, property: e.target.value };
        setFilter(newFilter);
        onFilterChange(newFilter);
    };

    // SelectFilter passes the option value directly (not the event)
    const handleBookmarkedChange = (value) => {
        const newFilter = { ...filter, bookmarked: value };
        setFilter(newFilter);
        onFilterChange(newFilter);
    };

    // The weapon-property description panel is owned by WeaponPropertyDescription
    // (rendered below this form in EquipmentItems); this component renders the
    // filter controls only.
    return (
        <form className="filter-form" onSubmit={(e) => e.preventDefault()}>
            {/* Name */}
            <label htmlFor="name" className="col-form-label">Name</label>
            <div className={`has-error ${filter.name && filter.name.length > MAX_NAME_LENGTH ? 'invalid' : ''}`}>
                {/* Pattern mirrors the characters actually present in equipment names
                    (letters, digits, space, parens, apostrophe, comma, colon, hyphen);
                    escaped for u/v regex modes. maxLength shares MAX_NAME_LENGTH with
                    the validation bound below, so typing can never produce the alert. */}
                <input 
                    type="text" 
                    className="form-control" 
                    id="name" 
                    name="name"
                    value={filter.name ?? ''}
                    onChange={handleNameChange}
                    pattern="[A-Za-z0-9 \(\)',:'\-]+" 
                    maxLength={MAX_NAME_LENGTH}
                />
                {filter.name && filter.name.length > MAX_NAME_LENGTH && (
                    <div className="alert alert-danger">
                        Name should be less than 50 characters
                    </div>
                )}
            </div>

            {/* Category */}
            <label htmlFor="category" className="col-form-label">Category</label>
            <select 
                name="category" 
                className="form-control"
                value={filter.category ?? 'All'}
                onChange={handleCategoryChange}
            >
                <option>All</option>
                <option>Adventuring Gear</option>
                <option>Armor</option>
                <option>Material</option>
                <option>Mounts and Vehicles</option>
                <option>Property</option>
                <option>Tools</option>
                <option>Weapon</option>
            </select>

            {/* Range (only for weapons) */}
            {filter.category === 'Weapon' && (
                <>
                    <label htmlFor="range" className="col-form-label">Range</label>
                    <select 
                        name="range" 
                        className="form-control"
                        value={filter.range ?? 'All'}
                        onChange={handleRangeChange}
                    >
                        <option>All</option>
                        <option>Melee</option>
                        <option>Ranged</option>
                    </select>
                </>
            )}

            {/* Properties (only for weapons) — options mirror the property
                vocabulary in equipment.json (every unique `properties` value
                on the dataset, alphabetical after the "All" sentinel, so
                every item is reachable through this axis — including Special,
                carried by lance and net). EquipmentFilterForm.test.jsx locks
                this list to the data. */}
            {filter.category === 'Weapon' && (
                <>
                    <label htmlFor="property" className="col-form-label">Property</label>
                    <select 
                        name="property" 
                        className="form-control"
                        value={filter.property ?? 'All'}
                        onChange={handlePropertyChange}
                    >
                        <option>All</option>
                        <option>Ammunition</option>
                        <option>Finesse</option>
                        <option>Heavy</option>
                        <option>Light</option>
                        <option>Loading</option>
                        <option>Monk</option>
                        <option>Reach</option>
                        <option>Special</option>
                        <option>Thrown</option>
                        <option>Two-Handed</option>
                        <option>Versatile</option>
                    </select>
                </>
            )}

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

export default EquipmentFilterForm;