/**
 * Generic, config-driven field renderers shared across the app.
 *
 * Moved out of src/components/2024/rules/player-classes/ClassInfoComponents.jsx so that 5e and
 * 2024 class views — and every other domain — can describe fields declaratively instead of each
 * writing bespoke markup. See .opencode/plan/dnd-data-coverage/00-foundation-data-coverage.md.
 *
 * A "source" is any object from the JSON data: a class, a class level, a major, a monster action.
 * The pure logic behind these components lives in src/utils/fieldRenderers.js.
 */
import { Link } from 'react-router-dom';
import { shouldRender, resolveValue } from '../../utils/fieldRenderers';

/**
 * Render one scalar field:  <b>{label}:</b> {prefix}{value}{suffix}
 *
 * @param {object} props
 * @param {object} props.source - the data object to read `config.field` from
 * @param {object} props.config - { field, label, prefix?, suffix?, format?, condition?, showZero?,
 *   linkTo? } — `linkTo` wraps the value in a link to another page. Used to connect a resource
 *   (Superiority Dice) to the page that explains it (Maneuvers).
 */
function SingleInfo({ source, config }) {
    if (!shouldRender(source, config)) {
        return null;
    }

    const value = (
        <>
            {config.prefix && <span>{config.prefix}</span>}
            {resolveValue(source, config)}
            {config.suffix && <span>{config.suffix}</span>}
        </>
    );

    return (
        <div>
            <b>{config.label}:</b>&nbsp;
            {config.linkTo
                ? <Link to={config.linkTo}>{value}</Link>
                : value}
        </div>
    );
}

/**
 * Render several scalar fields as a group. Returns null when none of them are present.
 *
 * @param {object} props
 * @param {object} props.source
 * @param {object} props.config - { fields: Array<SingleInfo config> }
 */
function ClassInfo({ source, config }) {
    if (!config || !Array.isArray(config.fields) || config.fields.length === 0) {
        return null;
    }

    const parts = config.fields
        .filter((field) => shouldRender(source, field))
        .map((field) => (
            <SingleInfo key={`${field.field}-${field.label}`} source={source} config={field} />
        ));

    if (parts.length === 0) {
        return null;
    }

    return <div>{parts}</div>;
}

/**
 * Spellcasting block: cantrips known, spells known, prepared spells, and slots 1..maxLevel.
 *
 * @param {object} props
 * @param {object} props.source - a `spellcasting` object
 * @param {object} props.config - { maxLevel, showSpellsKnown?, showPrepared? }
 */
function SpellSlotsInfo({ source, config }) {
    if (!source || !config || !config.maxLevel) {
        return null;
    }

    const slots = [];
    for (let level = 1; level <= config.maxLevel; level += 1) {
        const slotValue = source[`spell_slots_level_${level}`];
        if (typeof slotValue === 'number' && slotValue > 0) {
            slots.push(
                <div key={level}>
                    &nbsp;&nbsp;&nbsp;&nbsp;{slotValue} of level {level}
                </div>
            );
        }
    }

    const showCantrips = typeof source.cantrips_known === 'number' && source.cantrips_known > 0;
    const showSpellsKnown = config.showSpellsKnown !== false
        && typeof source.spells_known === 'number' && source.spells_known > 0;
    const showPrepared = config.showPrepared !== false
        && typeof source.prepared_spells === 'number' && source.prepared_spells > 0;
    // 2024 spells casters carry the ability in camelCase (`spellCastingAbility`); the data is
    // synced from upstream so the key is not "normalised" here.
    const showAbility = typeof source.spellCastingAbility === 'string' && source.spellCastingAbility !== '';
    const showSpellType = typeof source.spell_type === 'string' && source.spell_type !== '';

    if (!showCantrips && !showSpellsKnown && !showPrepared && !showAbility && !showSpellType && slots.length === 0) {
        return null;
    }

    return (
        <div className="playerClass-margin-bottom-small">
            {showCantrips && (
                <div>
                    <b>Cantrips Known:</b>&nbsp;{source.cantrips_known}<br />
                </div>
            )}

            {showSpellsKnown && (
                <div>
                    <b>Spells Known:</b>&nbsp;{source.spells_known}<br />
                </div>
            )}

            {showPrepared && (
                <div>
                    <b>Prepared Spells:</b>&nbsp;{source.prepared_spells}<br />
                </div>
            )}

            {showAbility && (
                <div>
                    <b>Spellcasting Ability:</b>&nbsp;{source.spellCastingAbility}<br />
                </div>
            )}

            {showSpellType && (
                <div>
                    <b>Spells:</b>&nbsp;{source.spell_type === 'known' ? 'Known' : 'Prepared'}<br />
                </div>
            )}

            {slots.length > 0 && (
                <div>
                    <b>Spell Slots:</b><br />
                    {slots}
                </div>
            )}
        </div>
    );
}

export { SingleInfo, ClassInfo, SpellSlotsInfo };
