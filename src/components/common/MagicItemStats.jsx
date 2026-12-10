import { asList } from '../../utils/fieldFormatters';

/**
 * The creature-like stats a minority of magic items carry.
 *
 * Plan 06 did not list these — they surfaced only when the file was walked key by key. Six of them,
 * on far fewer items than the "obvious" blocks:
 *
 *   armor_class  18 items   Apparatus of Kwalish → 20
 *   hit_points    7 items   Apparatus of Kwalish → 200; Berserker Axe → "increases by 1 per level"
 *   darkvision    9 items   Axe of the Dwarvish Lords → 60
 *   languages     3 items   Belt of Dwarvenkind → ["Dwarvish"]
 *   alignment     2 items   Eye of Vecna → "Neutral Evil"
 *   exhaustion    2 items   Sword of Sharpness → { levels: 1 }
 *
 * `hit_points` is sometimes prose rather than a number, so it is printed verbatim.
 */

const StatLine = ({ label, children }) => {
    if (children === undefined || children === null || children === '') return null;
    return <div><b>{label}:</b>&nbsp;{children}</div>;
};

const Exhaustion = ({ exhaustion }) => {
    if (!exhaustion || typeof exhaustion !== 'object') return null;

    const { levels, condition } = exhaustion;
    if (levels === undefined && !condition) return null;

    const text = levels === undefined || levels === null
        ? condition
        : `${levels} level${levels === 1 ? '' : 's'}${condition ? ` — ${condition}` : ''}`;

    return <StatLine label="Exhaustion">{text}</StatLine>;
};

/**
 * @param {object} props
 * @param {object} props.magicItem - a normalised magic item
 */
function MagicItemStats({ magicItem }) {
    if (!magicItem) return null;

    return (
        <div className="magic-item-stats">
            <StatLine label="Armor Class">{magicItem.armorClass}</StatLine>
            <StatLine label="Hit Points">{magicItem.hitPoints}</StatLine>
            <StatLine label="Darkvision">
                {typeof magicItem.darkvision === 'number' ? `${magicItem.darkvision} ft.` : magicItem.darkvision}
            </StatLine>
            <StatLine label="Alignment">{magicItem.alignment}</StatLine>
            <StatLine label="Languages">{asList(magicItem.itemLanguages)}</StatLine>
            <Exhaustion exhaustion={magicItem.exhaustion} />
        </div>
    );
}

export default MagicItemStats;