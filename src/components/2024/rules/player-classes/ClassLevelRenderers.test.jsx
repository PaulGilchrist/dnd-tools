// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Feats2024, ExtraAttacks, EnergyInfo, SpellcastingInfo, ClassSpecificInfo, BarbarianInfo, BardicInfo, ChannelDivinity, DruidInfo, FighterInfo, MonkInfo, RangerInfo, RogueInfo, SorcererInfo, WarlockInfo } from './ClassLevelRenderers';

// These wrappers delegate to the generic SingleInfo/ClassInfo/SpellSlotsInfo renderers, whose
// null/zero/prefix/suffix behaviour is pinned in src/components/common/FieldInfo.test.jsx and
// src/utils/fieldRenderers.test.js. What is tested here is each wrapper's own contract: the
// field config it passes (key → label, prefix/suffix), its own guards, and its own formatting.

describe('Feats2024', () => {
    it.each([undefined, null, 0])('renders nothing for level %s', (level) => {
        const { container } = render(<Feats2024 level={level} />);
        expect(container.firstChild).toBeNull();
    });

    // The feat list grows with level: origin at 1, a general feat at 4/8/12/16, epic boon at 19.
    it.each([
        [1, ['1 Origin'], ['General', 'Epic Boon']],
        [4, ['1 Origin', '1 General'], ['Epic Boon']],
        [12, ['1 Origin', '3 General'], ['Epic Boon']],
        [19, ['1 Origin', '4 General', '1 Epic Boon'], []],
    ])('renders the feat summary for level %i', (level, present, absent) => {
        const { container } = render(<Feats2024 level={level} />);
        present.forEach((part) => expect(container.textContent).toContain(part));
        absent.forEach((part) => expect(container.textContent).not.toContain(part));
    });
});

describe('ExtraAttacks', () => {
    it.each([
        ['missing', {}],
        ['zero', { extra_attacks: 0 }],
    ])('renders nothing when extra_attacks is %s', (_label, level) => {
        const { container } = render(<ExtraAttacks level={level} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays the number of extra attacks', () => {
        const { container } = render(<ExtraAttacks level={{ extra_attacks: 2 }} />);
        expect(container.textContent).toMatch(/Extra Attacks:\s*2/);
    });
});

describe('EnergyInfo', () => {
    it.each([
        ['null', null],
        ['empty', {}],
        ['die size missing', { energy_die_num: 2 }],
    ])('renders nothing when energy is %s', (_label, energy) => {
        const { container } = render(<EnergyInfo energy={energy} />);
        expect(container.firstChild).toBeNull();
    });

    it('formats the energy die as XdY', () => {
        const { container } = render(<EnergyInfo energy={{ energy_die_num: 2, energy_die_type: 6 }} />);
        expect(container.textContent).toMatch(/Energy:\s*2d6/);
    });
});

describe('SpellcastingInfo', () => {
    // The wrapper only guards undefined/null; an empty object falls through to SpellSlotsInfo,
    // which returns null when there is nothing to show. Either way the row renders nothing.
    it.each([
        ['undefined', undefined],
        ['empty', {}],
    ])('renders nothing when spellcasting is %s', (_label, spellcasting) => {
        const { container } = render(<SpellcastingInfo spellcasting={spellcasting} />);
        expect(container.firstChild).toBeNull();
    });

    it('passes the spellcasting source through to the slot table', () => {
        const { container } = render(
            <SpellcastingInfo
                spellcasting={{ spells_known: 4, cantrips_known: 3, spell_slots_level_1: 2, spell_slots_level_2: 1 }}
            />
        );
        expect(container.textContent).toContain('Spells Known');
        expect(container.textContent).toContain('Cantrips Known');
        expect(container.textContent).toContain('2 of level 1');
        expect(container.textContent).toContain('1 of level 2');
    });
});

describe('ChannelDivinity', () => {
    it('renders nothing when channel divinity is not defined', () => {
        const { container } = render(<ChannelDivinity level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    // Regression (run1#20): cleric lvl 1 and paladin lvl 1-2 carry channel_divinity: 0 — zero
    // means "not yet gained" and must be hidden, like the generic field renderers do.
    it('renders nothing when channel divinity is zero', () => {
        const { container } = render(<ChannelDivinity level={{ channel_divinity: 0 }} />);
        expect(container.firstChild).toBeNull();
        expect(container.textContent).not.toContain('Channel Divinity');
    });

    // The \b keeps the singular case honest: "1 use" must not match "1 uses".
    it.each([
        [2, /Channel Divinity:\s*2 uses\b/],
        [1, /Channel Divinity:\s*1 use\b/],
    ])('pluralises the use count (%i)', (uses, pattern) => {
        const { container } = render(<ChannelDivinity level={{ channel_divinity: uses }} />);
        expect(container.textContent).toMatch(pattern);
    });
});

describe('BarbarianInfo', () => {
    it('displays rages and the rage damage bonus', () => {
        const { container } = render(<BarbarianInfo level={{ rages: 2, rage_damage: 2 }} />);
        expect(container.textContent).toMatch(/Rages:\s*2/);
        expect(container.textContent).toMatch(/Rage Damage:\s*\+2/);
    });
});

describe('BardicInfo', () => {
    it('displays the bardic die', () => {
        const { container } = render(<BardicInfo level={{ bardic_die: 8 }} />);
        expect(container.textContent).toMatch(/Bardic Die:\s*d8/);
    });
});

describe('DruidInfo', () => {
    it('displays wild shape', () => {
        const { container } = render(<DruidInfo level={{ wild_shape: 'Yes' }} />);
        expect(container.textContent).toMatch(/Wild Shape:\s*Yes/);
    });
});

describe('FighterInfo', () => {
    it('displays second wind', () => {
        const { container } = render(<FighterInfo level={{ second_wind: 1 }} />);
        expect(container.textContent).toMatch(/Second Wind:\s*1/);
    });

    // Wrapped in a router because the field links to the Maneuvers page — the dice are the
    // resource those maneuvers spend.
    it('links the superiority dice to the maneuvers page', () => {
        const { container } = render(
            <MemoryRouter><FighterInfo level={{ superiority_dice: 4 }} /></MemoryRouter>
        );
        expect(container.textContent).toContain('Superiority Dice');
        const link = container.querySelector('a[href="/2024/maneuvers"]');
        expect(link).toBeInTheDocument();
        expect(link.textContent).toContain('4');
    });

    // The one integration pin for zero-hiding through a wrapper config: fighter levels 1-2 carry
    // superiority_dice: 0 and must not print "0 Superiority Dice". (shouldRender's default is
    // unit-tested in fieldRenderers.test.js.)
    it('hides superiority dice while the value is zero', () => {
        const { container } = render(<FighterInfo level={{ superiority_dice: 0 }} />);
        expect(container.textContent).not.toContain('Superiority Dice');
    });
});

describe('MonkInfo', () => {
    it('displays the martial arts die and focus points', () => {
        const { container } = render(<MonkInfo level={{ martial_arts_die: 6, focus_points: 4 }} />);
        expect(container.textContent).toMatch(/Martial Arts Die:\s*d6/);
        expect(container.textContent).toMatch(/Focus Points:\s*4/);
    });
});

describe('RangerInfo', () => {
    it('displays favored enemy', () => {
        const { container } = render(<RangerInfo level={{ favored_enemy: 1 }} />);
        expect(container.textContent).toMatch(/Favored Enemy:\s*1/);
    });
});

describe('RogueInfo', () => {
    it('displays the sneak attack dice', () => {
        const { container } = render(<RogueInfo level={{ sneak_attack_num_d6: 3 }} />);
        expect(container.textContent).toMatch(/Sneak Attack:\s*3d6/);
    });
});

describe('SorcererInfo', () => {
    it('displays sorcery points', () => {
        const { container } = render(<SorcererInfo level={{ sorcery_points: 3 }} />);
        expect(container.textContent).toMatch(/Sorcery Points:\s*3/);
    });
});

describe('WarlockInfo', () => {
    it('displays eldritch invocations and the pact magic slot level', () => {
        const { container } = render(
            <WarlockInfo level={{ eldritch_invocations: 2, pact_slot_levels: 5 }} />
        );
        expect(container.textContent).toMatch(/Eldritch Invocations:\s*2/);
        expect(container.textContent).toMatch(/Pact Magic Slot Level:\s*5/);
    });
});

// Regression (bug B23): weapon_mastery is declared in both the barbarian and fighter field
// configs; it must render exactly once per card — never duplicated, never with a stale label.
describe.each([
    ['barbarian', BarbarianInfo],
    ['fighter', FighterInfo],
])('%s weapon mastery', (_name, Component) => {
    it('renders the Weapon Masteries label exactly once', () => {
        const { container } = render(<Component level={{ weapon_mastery: 3 }} />);
        expect(container.textContent.match(/Weapon Masteries/g) || []).toHaveLength(1);
    });
});

describe('ClassSpecificInfo', () => {
    // The data nests these under `class_specific`; the caller passes the whole level object, so
    // the wrapper has to drill into it.
    it.each([
        ['an undefined level', undefined],
        ['a level without a class_specific block', { other: 1 }],
    ])('renders nothing for %s', (_label, level) => {
        const { container } = render(<ClassSpecificInfo level={level} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders arcane recovery and magical secrets from the nested block', () => {
        const { container } = render(
            <ClassSpecificInfo level={{ class_specific: { arcane_recovery_levels: 5, magical_secrets: 2 } }} />
        );
        expect(container.textContent).toMatch(/Arcane Recovery Levels:\s*5/);
        expect(container.textContent).toMatch(/Magical Secrets:\s*2/);
    });
});