import { renderHtmlContent } from '../../utils/htmlUtils';
import { resolveMonsterIRV } from '../../utils/monsterIrv';

/**
 * Normalize a 2024 monster into a common data shape
 */
export function normalizeMonster2024(monster) {
    if (!monster) return null;

    // Extract saving throws and skills
    const savingThrows = monster.saving_throws || {};
    const skills = monster.skills || {};

    // Normalize actions, traits, bonus actions, reactions, legendary actions
    const normalizedActions = normalizeActionsList2024(monster.actions);
    const normalizedTraits = normalizeActionsList2024(monster.traits);
    const normalizedBonusActions = normalizeActionsList2024(monster.bonus_actions);
    const normalizedReactions = normalizeActionsList2024(monster.reactions);
    const normalizedLegendaryActions = normalizeActionsList2024(monster.legendary_actions);

    // Normalize lair actions (2024 format)
    const lairActions = normalizeLairActions2024(monster.lair_actions);

    // Normalize senses, speed, and damage traits (2024 keys win, legacy mixed lists are split)
    const senses = monster.senses || {};
    const speed = monster.speed || {};
    const irv = resolveMonsterIRV(monster);

    return {
        // Basic info
        index: monster.index,
        name: monster.name,
        size: monster.size,
        type: monster.type,
        subtype: monster.subtype,
        alignment: monster.alignment,
        image: monster.image,
        bookmarked: monster.bookmarked,
        artist: monster.artist,
        flavorText: monster.flavor_text,

        // Stats
        armorClass: monster.armor_class,
        armorClassDetails: monster.armor_class_details,
        armorClassScalesWithSlot: monster.armor_class_scales_with_slot,
        hitPoints: monster.hit_points,
        hitDice: monster.hit_dice,
        initiative: monster.initiative,
        initiativeDetails: monster.initiative_details,
        proficiencyBonus: monster.proficiency_bonus,
        speed: speed,

        // Abilities
        abilityScores: monster.ability_scores,
        abilityScoreModifiers: monster.ability_score_modifiers,

        // Defenses (damage-type immunities only; conditions live in conditionImmunities)
        savingThrows,
        skills,
        senses,
        damageImmunities: irv.immunities,
        damageResistances: irv.resistances,
        damageVulnerabilities: irv.vulnerabilities,
        conditionImmunities: irv.conditionImmunities,
        languages: monster.languages,
        environments: monster.environments || null,
        allies: monster.allies || null,
        enemies: monster.enemies || null,
        challengeRating: monster.challenge_rating,
        xp: monster.xp,
        legendaryResistance: monster.legendary_resistance,
        equipment: monster.equipment,
        habitat: monster.habitat,
        treasure: monster.treasure,

        // Combat
        actions: normalizedActions,
        traits: normalizedTraits,
        bonusActions: normalizedBonusActions,
        reactions: normalizedReactions,
        legendaryActions: normalizedLegendaryActions,
        lairActions: lairActions,
        regionalEffects: monster.regional_effects,
        combatStrategy: monster['combat-strategy'],

        // Description
        description: monster.description,
        book: monster.book,
        page: monster.page,

        // Version metadata
        version: '2024'
    };
}

// ─── Helper Functions ───────────────────────────────────────────────

/**
 * Normalise one action-shaped object.
 *
 * The previous implementation cherry-picked a fixed list of keys, which is how bug B1 happened: it
 * read `action.damage_dice` and `action.damage`, **neither of which exists** in monsters.json (0 of
 * 1639 actions), so every attack rendered the literal text "Atk: +4 (melee) — damage". Rather than
 * enumerate the ~60 real keys, the whole action is carried through and `automation` is stripped —
 * the renderer decides what to show, so a field upstream adds can never be silently dropped.
 *
 * The camelCase aliases are kept because MonsterActions / MonsterReactions /
 * MonsterLegendaryActions already read them.
 *
 * @param {object} action
 * @returns {object}
 */
function normalizeAction(action) {
    if (!action || typeof action !== 'object' || Array.isArray(action)) return action;

    // eslint-disable-next-line no-unused-vars
    const { automation, ...rest } = action;

    return {
        ...rest,
        attackBonus: rest.attack_bonus,
        saveDc: rest.save_dc,
        saveType: rest.save_type,
        saveEffect: rest.save_effect,
        renderDescription: () => renderHtmlContent(rest.description),
    };
}

function normalizeActionsList2024(actions) {
    return (actions || []).map(normalizeAction);
}

/**
 * Lair actions arrive in three shapes:
 *   - an array of strings (legacy prose)
 *   - an array of objects (2024 structured: damage dice, dc_success, zone, rescue_check, …)
 *   - an object `{ summary, actions, usage }`
 *
 * Bug B7: the object branch used to flatten each entry down to `action.description || ''`,
 * discarding `damage_dice_primary`, `dc_success` (57), `zone` (26) and `rescue_check` (2) before
 * MonsterCard ever saw them. Structured entries are now normalised like any other action; plain
 * strings are passed through untouched so legacy monsters do not regress.
 *
 * @param {*} lairActions
 * @returns {object}
 */
function normalizeLairActions2024(lairActions) {
    const result = {};
    if (lairActions) {
        if (Array.isArray(lairActions)) {
            result.summary = null;
            result.actions = lairActions.map((action) => {
                if (typeof action === 'string') return action;
                return normalizeAction(action);
            });
            result.usage = null;
        } else if (typeof lairActions === 'object') {
            result.summary = lairActions.summary || null;
            result.actions = (lairActions.actions || []).map((action) => (
                typeof action === 'string' ? action : normalizeAction(action)
            ));
            result.usage = lairActions.usage || null;
        } else {
            result.summary = null;
            result.actions = [lairActions];
            result.usage = null;
            // The bare-string shape is a lair/dwelling DESCRIPTION, not a set of
            // initiative-count actions — MonsterCard renders it under a "Lair"
            // heading instead of "Lair Actions".
            result.isProse = true;
        }
    }
    return result;
}