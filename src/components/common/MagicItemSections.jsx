import React from 'react';
import { renderHtmlContent } from '../../utils/htmlUtils';
// SpellCasting and Bonuses moved to their own modules once the missing fields were added; they are
// re-exported here so `sectionRenderers` keeps its existing shape.
import { SpellCasting } from './MagicItemSpellcasting';
import { Bonuses } from './MagicItemBonuses';

/**
 * Helper function to render charge system info
 */
function ChargeSystem({ magicItem }) {
    if (!magicItem.chargeSystem) return null;
    
    const charges = magicItem.chargeSystem;
    const parts = [];
    
    if (charges.total_charges) {
        parts.push(`Has ${charges.total_charges} charges`);
      }
    if (charges.regain_type) {
        parts.push(`Regains ${charges.regain_type}`);
      }
    if (charges.regain_formula) {
        parts.push(`(${charges.regain_formula})`);
      }
    // The two exhaust warnings are styled HTML and must render through renderHtmlContent
    // (DOMPurify keeps <span class="...">), like every other multi-part renderer here. As plain
    // JSX children they were escaped: users literally saw the markup and the styling never applied.
    if (charges.destroy_on_exhaust) {
        parts.push('<span class="text-danger">Destroyed when last charge expended</span>');
      }
    if (charges.recovery_on_exhaust) {
        parts.push('<span class="text-success">Chance to recover charges when last charge expended</span>');
      }
    
    return <div dangerouslySetInnerHTML={renderHtmlContent(`<b>Charge System:</b> ${parts.join(' ')}`)} />;
}

/**
 * Helper function to render damage info
 */
function Damage({ magicItem }) {
    if (!magicItem.damage) return null;
    
    const { damage_dice, damage_type, extra_damage } = magicItem.damage;
    const parts = [];
    
    if (damage_dice) {
        parts.push(`<b>Damage:</b> ${damage_dice} ${damage_type}`);
      }
    if (extra_damage) {
        parts.push(`<b>Extra Damage:</b> ${extra_damage}`);
      }
    
    return <div dangerouslySetInnerHTML={renderHtmlContent(parts.join('<br />'))} />;
}

/**
 * Helper function to render saving throws
 */
function SavingThrows({ magicItem }) {
    if (!magicItem.savingThrows || magicItem.savingThrows.length === 0) return null;

    const parts = ['<b>Saving Throws:</b>'];
    magicItem.savingThrows.forEach((st) => {
        // 11 entries carry a `skill` alongside `ability` (Bag of Devouring: Strength / Athletics).
        const check = st.skill ? `${st.ability} (${st.skill})` : st.ability;
        // `effect_on_fail` is optional — Scroll of Protection carries only an `effect_on_success`,
        // which used to print "DC 15 Charisma: undefined".
        const fail = st.effect_on_fail ? `: ${st.effect_on_fail}` : '';
        parts.push(`DC ${st.dc} ${check}${fail}`);
        if (st.effect_on_success) {
            parts.push(`     (Success: ${st.effect_on_success})`);
            }
        });

    return <div dangerouslySetInnerHTML={renderHtmlContent(parts.join('<br />'))} />;
}

/**
 * Helper function to render advantage/disadvantage
 */
function AdvantageDisadvantage({ magicItem }) {
    if (!magicItem.advantageDisadvantage) return null;
    
    const { advantage_on, disadvantage_on } = magicItem.advantageDisadvantage;
    const parts = [];
    
    if (advantage_on && advantage_on.length > 0) {
        parts.push(`<b>Advantage on:</b> ${advantage_on.join(', ')}`);
      }
    if (disadvantage_on && disadvantage_on.length > 0) {
        parts.push(`<b>Disadvantage on:</b> ${disadvantage_on.join(', ')}`);
      }
    
    return parts.length > 0 ? <div dangerouslySetInnerHTML={renderHtmlContent(parts.join('<br />'))} /> : null;
}

/**
 * Helper function to render conditions
 */
function Conditions({ magicItem }) {
    if (!magicItem.conditions || magicItem.conditions.length === 0) return null;
    
    return <div><b>Conditions:</b> {magicItem.conditions.join(', ')}</div>;
}

/**
 * Helper function to render resistances/immunities
 */
function ResistancesImmunities({ magicItem }) {
    const parts = [];
    
    if (magicItem.resistances && magicItem.resistances.length > 0) {
        parts.push(`<b>Resistances:</b> ${magicItem.resistances.join(', ')}`);
      }
    if (magicItem.immunities && magicItem.immunities.length > 0) {
        parts.push(`<b>Immunities:</b> ${magicItem.immunities.join(', ')}`);
      }
    
    return parts.length > 0 ? <div dangerouslySetInnerHTML={renderHtmlContent(parts.join('<br />'))} /> : null;
}

/**
 * Helper function to render curse info
 */
function Curse({ magicItem }) {
    if (!magicItem.curse) return null;
    
    const { description, removal } = magicItem.curse;
    return (
           <div className="text-danger">
               <b>Curse:</b><br />
               {description}<br />
               {removal && <small><i>Removal: {removal}</i></small>}
           </div>
       );
}

/**
 * Helper function to render sentience info
 */
function Sentience({ magicItem }) {
    if (!magicItem.sentience) return null;
    
    // `purpose` is read but absent from all 14 sentient items; kept because it is a plausible key.
    const {
        alignment, intelligence, wisdom, charisma, languages,
        personality, purpose, communication, darkvision,
    } = magicItem.sentience;
    const parts = [];

    if (alignment) parts.push(`<b>Alignment:</b> ${alignment}`);
    if (intelligence) parts.push(`<b>Intelligence:</b> ${intelligence}`);
    if (wisdom) parts.push(`<b>Wisdom:</b> ${wisdom}`);
    if (charisma) parts.push(`<b>Charisma:</b> ${charisma}`);
    if (darkvision) parts.push(`<b>Darkvision:</b> ${darkvision} ft.`);
    if (languages) parts.push(`<b>Languages:</b> ${languages.join(', ')}`);
    if (personality) parts.push(`<b>Personality:</b> ${personality}`);
    if (purpose) parts.push(`<b>Purpose:</b> ${purpose}`);
    if (communication) parts.push(`<b>Communication:</b> ${communication}`);

    return <div dangerouslySetInnerHTML={renderHtmlContent(parts.join('<br />'))} />;
}

/**
 * Helper function to render duration
 */
function Duration({ magicItem }) {
    if (!magicItem.duration) return null;
    
    return <div><b>Duration:</b> {magicItem.duration}</div>;
}

/**
 * Helper function to render action types
 */
function ActionTypes({ magicItem }) {
    if (!magicItem.actionTypes || magicItem.actionTypes.length === 0) return null;
    
    return <div><b>Action Types:</b> {magicItem.actionTypes.join(', ')}</div>;
}

/**
 * Helper function to render properties list
 */
function Properties({ magicItem }) {
    if (!magicItem.properties || magicItem.properties.length === 0) return null;
    
    return <div><b>Properties:</b> {magicItem.properties.join(', ')}</div>;
}

/**
 * Helper function to render attunement requirements
 */
function AttunementRequirements({ magicItem }) {
    if (!magicItem.attunementRequirements) return null;
    
    return <div><b>Attunement Requirement:</b> {magicItem.attunementRequirements}</div>;
}

export {
    ChargeSystem,
    SpellCasting,
    Damage,
    SavingThrows,
    Bonuses,
    AdvantageDisadvantage,
    Conditions,
    ResistancesImmunities,
    Curse,
    Sentience,
    Duration,
    ActionTypes,
    Properties,
    AttunementRequirements
};

export default {
    ChargeSystem,
    SpellCasting,
    Damage,
    SavingThrows,
    Bonuses,
    AdvantageDisadvantage,
    Conditions,
    ResistancesImmunities,
    Curse,
    Sentience,
    Duration,
    ActionTypes,
    Properties,
    AttunementRequirements
};