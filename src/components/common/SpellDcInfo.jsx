import { fullAbilityName } from '../../utils/abilityNames';

/**
 * `dc.dc_success` codes. `none` and `half` are unambiguous; `other` and `1d10` are opaque engine
 * codes with no prose attached, so they are printed verbatim rather than guessed at (Q1 decision).
 */
const DC_SUCCESS_PROSE = {
    none: 'no effect',
    half: 'half as much',
};

/**
 * The saving-throw / spell-DC block: ability, what a successful save does, and any extra prose.
 *
 * @param {object} props
 * @param {object} props.dc - the spell's `dc` object, or the normalised spell
 * @param {object} [props.spell] - required when `dc` is not passed directly
 */
function SpellDcInfo({ dc, spell }) {
    const block = dc || (spell ? spell.dc : null);
    if (!block || typeof block !== 'object') return null;

    const ability = block.dc_type ? fullAbilityName(block.dc_type) : '';
    const success = block.dc_success ? DC_SUCCESS_PROSE[String(block.dc_success).toLowerCase()] : '';
    const rawSuccess = block.dc_success && !success ? String(block.dc_success) : '';

    if (!ability && !success && !rawSuccess && !block.description) return null;

    return (
        <div className="spell-dc-info">
            {ability && (
                <div>
                    <b>Saving Throw:</b>&nbsp;{ability}
                </div>
            )}
            {(success || rawSuccess) && (
                <div>
                    <b>On a successful save:</b>&nbsp;{success || rawSuccess}
                </div>
            )}
            {block.description && (
                <div className="spell-dc-description">
                    {block.description}
                </div>
            )}
        </div>
    );
}

export default SpellDcInfo;