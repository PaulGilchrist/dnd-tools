import { LOCAL_STORAGE_KEYS, setLocalStorageItem } from '../../utils/localStorage';

/**
 * @param {object} props
 * @param {Array} props.names - the loaded names.json entries, used to build the race list
 */
function NameFilterForm({ filter, setFilter, filterChanged, names = [] }) {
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

    /** The entries of one `type`, or nothing when no type is chosen. */
    const entriesFor = (type) => {
        if (type !== 'building' && type !== 'race') return [];
        return names.filter((entry) => entry.type === type);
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
                    eight literal <option> elements, so any race added to names.json was silently
                    unreachable from this dropdown. */}
                {entriesFor(filter.type).map((entry) => (
                    <option key={entry.index} value={entry.index}>{entry.name}</option>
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

