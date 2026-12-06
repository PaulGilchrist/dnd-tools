import { buildActionClauses, unknownActionFields } from '../../utils/monsterActionDetails';
import MonsterGenericFields from './MonsterGenericFields';
import MonsterRays from './MonsterRays';

/**
 * The structured detail block for one monster action.
 *
 * Renders the machine-readable fields (damage, reach, range, DC, conditions, usage) as stat-block
 * clauses, then any structured sub-objects (`rays`, `zone`, `variants`, `roar_stages`), then a
 * generic key/value fallback for anything not yet recognised — so a field upstream adds is reachable
 * without a code change here.
 *
 * @param {object} props
 * @param {object} props.action - a normalised action (automation already stripped by the adapter)
 * @param {boolean} [props.skipDescribed] - suppress clauses the description already states
 */
function MonsterActionDetails({ action, skipDescribed = true }) {
    if (!action || typeof action !== 'object') return null;

    const clauses = buildActionClauses(action, { skipDescribed });
    const unknowns = unknownActionFields(action);
    const hasRays = Array.isArray(action.rays) && action.rays.length > 0;
    const hasStructured = ['zone', 'variants', 'roar_stages']
        .some((key) => action[key] !== undefined && action[key] !== null);

    if (clauses.length === 0 && unknowns.length === 0 && !hasRays && !hasStructured) {
        return null;
    }

    return (
        <div className="monster-action-details">
            {clauses.map((clause) => (
                <span key={clause.key} className="monster-action-clause">
                    {clause.text}
                </span>
            ))}

            {hasRays && <MonsterRays rays={action.rays} />}
            {action.zone !== undefined && action.zone !== null && (
                <MonsterGenericFields label="Zone" fields={action.zone} />
            )}
            {Array.isArray(action.variants) && action.variants.length > 0 && (
                <MonsterGenericFields label="Variants" fields={action.variants} list />
            )}
            {Array.isArray(action.roar_stages) && action.roar_stages.length > 0 && (
                <MonsterGenericFields label="Roar Stages" fields={action.roar_stages} list />
            )}

            {unknowns.length > 0 && <MonsterGenericFields fields={unknowns} />}
        </div>
    );
}

export default MonsterActionDetails;