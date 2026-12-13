// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { resolveMonsterIRV } from './monsterIrv';

describe('resolveMonsterIRV', () => {
    it('returns empty lists for empty or null data', () => {
        const empty = {
            immunities: [],
            resistances: [],
            vulnerabilities: [],
            conditionImmunities: [],
        };
        expect(resolveMonsterIRV({})).toEqual(empty);
        expect(resolveMonsterIRV(null)).toEqual(empty);
    });

    it('prefers 2024 damage_* and singular condition keys when both schemas are present', () => {
        const result = resolveMonsterIRV({
            damage_immunities: ['lightning', 'poison'],
            damage_resistances: ['necrotic'],
            damage_vulnerabilities: ['slashing'],
            condition_immunities: ['charmed'],
            conditions_immunities: ['frightened'],
            immunities: ['acid'],
            resistances: ['bludgeoning'],
            vulnerabilities: ['piercing'],
        });

        expect(result).toEqual({
            immunities: ['lightning', 'poison'],
            resistances: ['necrotic'],
            vulnerabilities: ['slashing'],
            conditionImmunities: ['charmed'],
        });
    });

    it('falls back to legacy keys when 2024 keys are empty', () => {
        const result = resolveMonsterIRV({
            damage_immunities: [],
            damage_resistances: [],
            damage_vulnerabilities: [],
            condition_immunities: [],
            resistances: ['Cold', 'Fire'],
            vulnerabilities: ['Acid'],
        });

        expect(result.immunities).toEqual([]);
        expect(result.resistances).toEqual(['Cold', 'Fire']);
        expect(result.vulnerabilities).toEqual(['Acid']);
        expect(result.conditionImmunities).toEqual([]);
    });

    it('splits legacy mixed immunities case-insensitively into damage types and conditions', () => {
        const result = resolveMonsterIRV({
            immunities: ['Poison', 'ACID', 'charmed', 'Exhaustion', 'GRAPPLED'],
        });

        expect(result.immunities).toEqual(['Poison', 'ACID']);
        expect(result.conditionImmunities).toEqual(['charmed', 'Exhaustion', 'GRAPPLED']);
    });

    it('uses condition_immunities when the legacy list has no condition names', () => {
        const result = resolveMonsterIRV({
            immunities: ['acid'],
            condition_immunities: ['charmed'],
        });

        expect(result.immunities).toEqual(['acid']);
        expect(result.conditionImmunities).toEqual(['charmed']);
    });

    it('falls back to conditions_immunities when the singular key is empty', () => {
        // 53 monsters carry their condition immunities ONLY under `conditions_immunities` (plural).
        // Reading just the singular key left "Condition Immunities" blank on all of them.
        const result = resolveMonsterIRV({
            damage_immunities: ['Poison'],
            condition_immunities: [],
            conditions_immunities: ['Charmed', 'Exhaustion'],
        });

        expect(result.conditionImmunities).toEqual(['Charmed', 'Exhaustion']);
        expect(result.immunities).toEqual(['Poison']);
    });
});
