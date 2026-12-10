/**
 * Normalize a magic item into a common data shape.
 *
 * There is **one** magic-item dataset (`public/data/magic-items.json`) shared by both rule versions —
 * there is no `2024/magic-items.json`. The function used to be called `normalizeMagicItem2024`,
 * which misleadingly implied a 2024 variant existed.
 *
 * Two fields the old adapter read are gone: `item_slot` and `usage_limit` were present on 0 of 416
 * items, so `ItemSlot` / `UsageLimit` in MagicItemSections were dead renderers.
 */
export function normalizeMagicItem(magicItem) {
    if (!magicItem) return null;

    return {
          // Basic info
        index: magicItem.index,
        name: magicItem.name,
        type: magicItem.type,
        rarity: magicItem.rarity,
        requiresAttunement: magicItem.requiresAttunement,
        subtype: magicItem.subtype,
        bookmarked: magicItem.bookmarked,

          // Description
        description: magicItem.description,

          // Structured property blocks
        chargeSystem: magicItem.charge_system,
        spellCasting: magicItem.spell_casting,
        damage: magicItem.damage,
        savingThrows: magicItem.saving_throws || [],
        bonuses: magicItem.bonuses,
        advantageDisadvantage: magicItem.advantage_disadvantage,
        // Note the doubled word in the source key; flagged upstream.
        disadvantageDisadvantage: magicItem.disadvantage_disadvantage,
        conditions: magicItem.conditions || [],
        resistances: magicItem.resistances || [],
        immunities: magicItem.immunities || [],
        // Singular here, where monsters use `condition_immunities`; flagged upstream.
        conditionsImmunity: magicItem.conditions_immunity,
        curse: magicItem.curse,
        sentience: magicItem.sentience,
        duration: magicItem.duration,
        actionTypes: magicItem.action_types || [],
        properties: magicItem.properties || [],
        attunementRequirements: magicItem.attunement_requirements,

          // Added in plan 06 — previously dropped by the adapter
        tableEffects: magicItem.table_effects,
        artifactProperties: magicItem.artifact_properties,
        lightProperties: magicItem.light_properties,
        healingProperties: magicItem.healing_properties,
        temporaryHitPoints: magicItem.temporary_hit_points,
        cooldown: magicItem.cooldown,
        specialEffects: magicItem.special_effects,
        abilityChecks: magicItem.ability_checks,
        spellScrollDetails: magicItem.spell_scroll_details,
        speed: magicItem.speed,
        range: magicItem.range,
        // Creature-like stats a few items carry (Apparatus of Kwalish: AC 20, HP 200).
        armorClass: magicItem.armor_class,
        hitPoints: magicItem.hit_points,
        darkvision: magicItem.darkvision,
        alignment: magicItem.alignment,
        itemLanguages: magicItem.languages,
        exhaustion: magicItem.exhaustion,
        // Units are undocumented and the values mix multipliers with pounds; excluded from
        // rendering rather than guessed at (README Q3).
        weightCapacity: magicItem.weight_capacity,

          // Version metadata
        version: '2024'
      };
}

export default normalizeMagicItem;