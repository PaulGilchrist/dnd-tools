import { LOCAL_STORAGE_KEYS, setLocalStorageItem } from '../../utils/localStorage';

/**
 * @param {object} props
 * @param {object} props.names - the loaded npc-names.json object, keyed by race name ("Half-Elf")
 * @param {object} props.buildings - the loaded building-names.json object, keyed by building type
 */
function NameFilterForm({ filter, setFilter, filterChanged, names = {}, buildings = {} }) {
    const typeOptions = [
        { value: 'building', label: 'Building' },
        { value: 'race', label: 'Race' }
    ];

    const sexOptions = [
        { value: 'female', label: 'Female' },
        { value: 'male', label: 'Male' }
    ];

    const usedOptions = [
        { value: 'All', label: 'All' },
        { value: 'available', label: 'Available' },
        { value: 'used', label: 'Used' }
    ];

    // Race keys are already display-ready ("Half-Elf"); building keys are lowercase tokens
    // ("tavern"), so only those get a first-letter capital. The option VALUE is always the raw
    // key — that is what the filter stores and what the data is looked up by.
    const buildingLabel = (key) => key.charAt(0).toUpperCase() + key.slice(1);

    /** The keys of one `type`, sorted, or nothing when no type is chosen. */
    const keysFor = (type) => {
        if (type === 'race') return Object.keys(names).sort();
        if (type === 'building') return Object.keys(buildings).sort();
        return [];
    };

    const handleTypeChange = (e) => {
        const newFilter = { ...filter, type: e.target.value, index: 'Select' };
        setFilter(newFilter);
        setLocalStorageItem(LOCAL_STORAGE_KEYS.NAMES_FILTER, newFilter);
    };

    const handleIndexChange = (e) => {
        const newFilter = { ...filter, index: e.target.value };
        setFilter(newFilter);
        filterChanged(newFilter);
    };

    const handleSexChange = (e) => {
        const newFilter = { ...filter, sex: e.target.value };
        setFilter(newFilter);
        filterChanged(newFilter);
    };

    const handleUsedChange = (e) => {
        const newFilter = { ...filter, used: e.target.value };
        setFilter(newFilter);
        filterChanged(newFilter);
    };

    return (
        <form className="filter-form">
            {/* Type */}
            <label htmlFor="type" className="col-form-label">Type</label>
            <select 
                name="type" 
                className="form-control"
                value={filter.type ?? 'Select'}
                onChange={handleTypeChange}
            >
                <option disabled>Select</option>
                {typeOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>

            {/* Index */}
            <label htmlFor="index" className="col-form-label">
                {filter.type === 'building' && <span>Building</span>}
                {filter.type === 'race' && <span>Race</span>}
            </label>
            <select 
                name="index" 
                className="form-control"
                value={filter.index ?? 'Select'}
                onChange={handleIndexChange}
            >
                <option disabled>Select</option>
                {/* Built from the data rather than a hardcoded list: the race options used to be
                    eight literal <option> elements, so any race added to the name bank was silently
                    unreachable from this dropdown. The bank is keyed by race name, so the key serves
                    as both the option value and its label. */}
                {keysFor(filter.type).map((key) => (
                    <option key={key} value={key}>
                        {filter.type === 'building' ? buildingLabel(key) : key}
                    </option>
                ))}
            </select>

            {/* Sex (only for race) */}
            {filter.type === 'race' && (
                <>
                    <label htmlFor="sex" className="col-form-label">Sex</label>
                    <select 
                        name="sex" 
                        className="form-control"
                        value={filter.sex ?? 'Select'}
                        onChange={handleSexChange}
                    >
                        <option disabled>Select</option>
                        {sexOptions.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>
                </>
            )}

            {/* Used */}
            <label htmlFor="used" className="col-form-label">Used</label>
            <select 
                name="used" 
                className="form-control"
                value={filter.used ?? 'All'}
                onChange={handleUsedChange}
            >
                {usedOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>
        </form>
    );
}

export default NameFilterForm;

