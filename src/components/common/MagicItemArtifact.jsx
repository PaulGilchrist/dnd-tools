/**
 * The `artifact_properties` block on the 10 artifacts.
 *
 * The random-property counts are the least interesting part; `destroy_conditions` is prose and is
 * the genuinely useful content, so it renders in full.
 */

const CountLine = ({ label, counts }) => {
    if (!counts || typeof counts !== 'object') return null;

    const parts = [];
    if (counts.minor_count !== undefined && counts.minor_count !== null) {
        parts.push(`${counts.minor_count} minor`);
    }
    if (counts.major_count !== undefined && counts.major_count !== null) {
        parts.push(`${counts.major_count} major`);
    }
    if (parts.length === 0) return null;

    return (
        <div>
            <b>{label}:</b>&nbsp;{parts.join(', ')}
        </div>
    );
};

/**
 * @param {object} props
 * @param {object} props.artifactProperties
 */
function MagicItemArtifact({ artifactProperties }) {
    if (!artifactProperties || typeof artifactProperties !== 'object') return null;

    const {
        random_beneficial_properties: beneficial,
        random_detrimental_properties: detrimental,
        destroy_conditions: destroyConditions,
    } = artifactProperties;

    const hasCounts = beneficial || detrimental;
    if (!hasCounts && !destroyConditions) return null;

    return (
        <div className="magic-item-artifact">
            {beneficial && <CountLine label="Random Beneficial Properties" counts={beneficial} />}
            {detrimental && <CountLine label="Random Detrimental Properties" counts={detrimental} />}
            {destroyConditions && (
                <div>
                    <b>Destroy Conditions:</b>&nbsp;{destroyConditions}
                </div>
            )}
        </div>
    );
}

export default MagicItemArtifact;