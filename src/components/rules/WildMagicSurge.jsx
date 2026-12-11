import { useWildMagicSurge } from '../../data/dataService';
import { TableInfo } from '../common/FieldInfoVariants';
import Only5eContentNotice from '../common/Only5eContentNotice';
import StateMessage from '../common/StateMessage';

/**
 * The 5e Wild Magic surge table.
 *
 * `wild-magic-surge.json` was orphaned. Plan 02 renders the *2024* surge table nested inside a
 * Sorcerer major's `wild_magic_surge_table`; this is the standalone 5e equivalent, so it lives
 * beside that rather than inside a class.
 *
 * 25 rows of `{ range, duration, effect }`, which is exactly the shape `TableInfo` renders.
 */
const SURGE_COLUMNS = [
    { key: 'range', header: 'd100' },
    { key: 'duration', header: 'Duration' },
    { key: 'effect', header: 'Effect' },
];

function WildMagicSurge() {
    const { data: surges, loading, error, retry } = useWildMagicSurge();

    if (loading) {
        return <div className="list"><div>Loading wild magic surges...</div></div>;
    }

    // A failed data fetch is NOT an empty list — distinct error state +
    // retry action (same pattern as the filter lanes; the deferred remainder
    // of bug-data-fetch-failure-silent-empty-state).
    if (error) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load wild magic surges" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retry}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    if (!Array.isArray(surges) || surges.length === 0) {
        return <div className="list"><div>No wild magic surges found.</div></div>;
    }

    return (
        <div className="list">
            {/* Above the page-header, matching the 2024-only pages' top-of-page banner placement.
                The 2024 surge table lives in the Sorcerer's major options on the classes page. */}
            <Only5eContentNotice showClassesLink />
            <div className="page-header">
                <h1 className="card-title">Wild Magic Surge</h1>
                <div className="page-description">Roll this table whenever your Wild Magic feature tells you to. The result lasts for the duration given, unless the effect says otherwise.</div>
            </div>
            <TableInfo
                source={surges}
                config={{ label: 'Surge Table', columns: SURGE_COLUMNS, rowKey: 'range' }}
            />
        </div>
    );
}

export default WildMagicSurge;