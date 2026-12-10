/**
 * Renders `subclasses[].class_levels[].subclass_specific`.
 *
 * Two shapes exist in the data:
 *   { aura_range }                          Paladin/Devotion 7, 15, 18, 20
 *   { additional_magical_secrets_max_lvl }  Bard/Lore 3, 6, 14
 *
 * Bard/Lore level 3 carries `additional_magical_secrets_max_lvl: 0` — "you may not pick level-3
 * spells yet" — so zero is correctly hidden rather than printed.
 */
function SubclassSpecificInfo({ subclassSpecific }) {
    if (!subclassSpecific) return null;

    const { aura_range: auraRange, additional_magical_secrets_max_lvl: magicalSecretsMax } = subclassSpecific;
    if (typeof auraRange !== 'number' && typeof magicalSecretsMax !== 'number') return null;

    return (
        <div>
            {typeof auraRange === 'number' && auraRange > 0 && (
                <div>
                    <b>Aura Range:</b>&nbsp;{auraRange} ft.<br />
                </div>
            )}

            {typeof magicalSecretsMax === 'number' && magicalSecretsMax > 0 && (
                <div>
                    <b>Additional Magical Secrets:</b>&nbsp;max level {magicalSecretsMax}<br />
                </div>
            )}
        </div>
    );
}

export default SubclassSpecificInfo;
