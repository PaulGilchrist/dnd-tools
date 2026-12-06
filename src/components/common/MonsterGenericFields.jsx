import { asLabel } from '../../utils/fieldFormatters';

/**
 * Generic key/value renderer for structured data the UI has no bespoke component for.
 *
 * This is the safety net the coverage goal depends on: any action field upstream adds becomes
 * visible here without a code change, rather than being silently dropped the way `damage_dice` was
 * (bug B1). Every entry prints its key as a label — a bare value with no key is unreadable.
 *
 * @param {object} props
 * @param {Array<{key: string, value: *}>|object[]} props.fields
 * @param {string} [props.label] - heading for the block
 * @param {boolean} [props.list] - `fields` is an array of records, one block each
 */
function MonsterGenericFields({ fields, label, list = false }) {
    if (!fields) return null;

    const entries = list
        ? fields.map((entry, index) => ({ key: `entry-${index}`, value: entry, record: entry }))
        : Array.isArray(fields)
            ? fields
            : Object.entries(fields).map(([key, value]) => ({ key, value }));

    const visible = entries.filter((entry) => {
        const { value } = entry;
        if (value === undefined || value === null || value === '') return false;
        if (Array.isArray(value) && value.length === 0) return false;
        if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) return false;
        return true;
    });

    if (visible.length === 0) return null;

    return (
        <div className="monster-generic-fields">
            {label && <b>{label}:</b>}
            {visible.map((entry) => (
                <div key={entry.key} className="monster-generic-field">
                    <FieldRow entry={entry} />
                </div>
            ))}
        </div>
    );
}

/**
 * One row. A record (list mode) leads with its own `label`/`name`; otherwise the key is the label.
 */
function FieldRow({ entry }) {
    const { value, record } = entry;

    if (value === null || value === undefined) return null;

    if (Array.isArray(value)) {
        const items = value.map(asLabel).filter(Boolean).join(', ');
        if (!items) return null;
        return (
            <>
                <b>{asLabel(entry.key)}:</b>&nbsp;{items}
            </>
        );
    }

    if (typeof value === 'object') {
        // A record (list mode) leads with its own label; otherwise the key is the heading.
        const heading = (record && (record.label || record.name)) || asLabel(entry.key);
        return (
            <>
                {heading && <b>{heading}:</b>}
                <MonsterGenericFields fields={Object.entries(value).map(([key, val]) => ({ key, value: val }))} />
            </>
        );
    }

    return (
        <>
            <b>{asLabel(entry.key)}:</b>&nbsp;{String(value)}
        </>
    );
}

export default MonsterGenericFields;