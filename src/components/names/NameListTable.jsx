import './Names.css';

function NameListTable({ filter, shownNames, isNameUsed, toggleUsed, isBookmarked, toggleBookmark }) {
    const renderBookmarkCell = (name) => (
        <td>
            <button
                type="button"
                className={`name-bookmark${isBookmarked(name) ? ' active' : ''}`}
                onClick={() => toggleBookmark(name, !isBookmarked(name))}
                aria-label={isBookmarked(name) ? `Remove bookmark for ${name}` : `Bookmark ${name}`}
                title="Bookmark"
            >
                <i className="fa-solid fa-bookmark" aria-hidden="true"></i>
            </button>
        </td>
    );
    const renderFirstTable = () => (
        <table className="table table-condensed table-striped table-hover">
            <thead>
                <tr>
                    <th className="col-form-label">
                        {filter.type === 'race' ? (
                            <span>First Names</span>
                        ) : (
                            <span>First Part</span>
                        )}
                    </th>
                    <th className="col-form-label">Used</th>
                    <th className="col-form-label">Saved</th>
                </tr>
            </thead>
            <tbody>
                {shownNames.firstNames.map(name => (
                    <tr key={name}>
                        <td>{name}</td>
                        <td>
                            <input 
                                className="form-check-input" 
                                type="checkbox" 
                                onChange={() => toggleUsed(name)}
                                checked={isNameUsed(name)}
                            />
                        </td>
                        {renderBookmarkCell(name)}
                    </tr>
                ))}
            </tbody>
        </table>
    );

    const renderSecondTable = () => (
        <table className="table table-condensed table-striped table-hover">
            <thead>
                <tr>
                    <th className="col-form-label">
                        {filter.type === 'race' ? (
                            <span>{shownNames.familyType} Names</span>
                        ) : (
                            <span>Last Part</span>
                        )}
                    </th>
                    <th className="col-form-label">Used</th>
                    <th className="col-form-label">Saved</th>
                </tr>
            </thead>
            <tbody>
                {shownNames.lastNames.map(name => (
                    <tr key={name}>
                        <td>{name}</td>
                        <td>
                            <input 
                                className="form-check-input" 
                                type="checkbox" 
                                onChange={() => toggleUsed(name)}
                                checked={isNameUsed(name)}
                            />
                        </td>
                        {renderBookmarkCell(name)}
                    </tr>
                ))}
            </tbody>
        </table>
    );

    return (
        <div className={`list ${filter.type === 'building' || shownNames.familyType != null ? 'names-dualList' : ''}`}>
            {renderFirstTable()}
            {(filter.type === 'building' || shownNames.familyType != null) && renderSecondTable()}
        </div>
    );
}

export default NameListTable;
