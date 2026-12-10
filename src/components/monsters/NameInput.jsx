import { MAX_NAME_LENGTH } from '../../utils/filterName';

function NameInput({ filter, updateFilter }) {
    const handleChange = (e) => {
        const value = e.target.value;

        if (value.length <= MAX_NAME_LENGTH) {
            updateFilter('name', value);
        }
    };

    return (
        <>
            <label htmlFor="name" className="col-form-label">Name</label>
            <div className={`has-error ${(filter.name && filter.name.length > MAX_NAME_LENGTH) ? 'invalid' : ''}`}>
                {/* Pattern mirrors the characters actually present in monster names
                    (letters, digits, space, parens, hyphen, slash, apostrophe);
                    escaped for u/v regex modes. maxLength shares MAX_NAME_LENGTH
                    with the validation bound below, so typing can never produce
                    the alert state. */}
                <input 
                    type="text" 
                    className="form-control" 
                    id="name" 
                    name="name"
                    value={filter.name ?? ''}
                    onChange={handleChange}
                    pattern="[A-Za-z0-9 \(\)\/'\-]+" 
                    maxLength={MAX_NAME_LENGTH}
                />
                {filter.name && filter.name.length > MAX_NAME_LENGTH && (
                    <div className="alert alert-danger">
                        Name should be less than 50 characters
                    </div>
                )}
            </div>
        </>
    );
}

export default NameInput;
