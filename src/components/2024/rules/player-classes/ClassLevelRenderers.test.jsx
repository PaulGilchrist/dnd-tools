import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Feats2024, ExtraAttacks, EnergyInfo, SpellcastingInfo, ClassSpecificInfo, BarbarianInfo, BardicInfo, ChannelDivinity, DruidInfo, FighterInfo, MonkInfo, RangerInfo, RogueInfo, SorcererInfo, WarlockInfo } from './ClassLevelRenderers';
import { SpellSlotsInfo } from '../../../common/FieldInfo';

describe('Feats2024', () => {
    it('returns null when level is not provided', () => {
        const { container } = render(<Feats2024 level={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when level is 0', () => {
        const { container } = render(<Feats2024 level={0} />);
        expect(container.firstChild).toBeNull();
    });

    it('shows origin feat at level 1', () => {
        const { container } = render(<Feats2024 level={1} />);
        expect(container.firstChild).not.toBeNull();
        expect(screen.getByText(/1 Origin/)).toBeInTheDocument();
    });

    it('shows general feats at level 4', () => {
        render(<Feats2024 level={4} />);
        expect(screen.getByText(/1 General/)).toBeInTheDocument();
    });

    it('shows multiple general feats at higher levels', () => {
        render(<Feats2024 level={12} />);
        expect(screen.getByText(/3 General/)).toBeInTheDocument();
    });

    it('shows epic boon at level 19', () => {
        render(<Feats2024 level={19} />);
        expect(screen.getByText(/1 Epic Boon/)).toBeInTheDocument();
    });

    it('shows all feat types at level 19', () => {
        render(<Feats2024 level={19} />);
        expect(screen.getByText(/1 Origin/)).toBeInTheDocument();
        expect(screen.getByText(/4 General/)).toBeInTheDocument();
        expect(screen.getByText(/1 Epic Boon/)).toBeInTheDocument();
    });
});

describe('ExtraAttacks', () => {
    it('returns null when extra_attacks is not defined', () => {
        const { container } = render(<ExtraAttacks level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when extra_attacks is 0', () => {
        const { container } = render(<ExtraAttacks level={{ extra_attacks: 0 }} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays extra attacks when greater than 0', () => {
        render(<ExtraAttacks level={{ extra_attacks: 2 }} />);
        expect(screen.getByText(/Extra Attacks/)).toBeInTheDocument();
        expect(screen.getByText(/2/)).toBeInTheDocument();
    });
});

describe('EnergyInfo', () => {
    it('returns null when energy is not provided', () => {
        const { container } = render(<EnergyInfo energy={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when energy die info is incomplete', () => {
        const { container } = render(<EnergyInfo energy={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays energy info when complete', () => {
        render(<EnergyInfo energy={{ energy_die_num: 2, energy_die_type: 6 }} />);
        expect(screen.getByText(/Energy/)).toBeInTheDocument();
        expect(screen.getByText(/2d6/)).toBeInTheDocument();
    });
});

describe('SpellcastingInfo', () => {
    // The old SpellSlotsInfo always rendered an empty wrapper div; the generic SpellSlotsInfo in
    // src/components/common/FieldInfo.jsx returns null when there is nothing to show. This test's
    // title always described the null case — its assertion was the thing that was wrong.
    it('returns null when no spellcasting info', () => {
        const { container } = render(<SpellcastingInfo spellcasting={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when spellcasting is undefined', () => {
        const { container } = render(<SpellcastingInfo spellcasting={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders spells known when present', () => {
        render(<SpellcastingInfo spellcasting={{ spells_known: 4 }} />);
        expect(screen.getByText(/Spells Known/)).toBeInTheDocument();
        expect(screen.getByText(/4/)).toBeInTheDocument();
    });

    it('hides spells known when showSpellsKnown is false', () => {
        const { container } = render(
            <SpellSlotsInfo
                source={{ spells_known: 4, cantrips_known: 2 }}
                config={{ maxLevel: 9, showSpellsKnown: false }}
            />
        );
        expect(container.textContent).not.toContain('Spells Known');
        expect(container.textContent).toContain('Cantrips Known');
    });

    it('displays cantrips known', () => {
        render(<SpellcastingInfo spellcasting={{ cantrips_known: 3 }} />);
        expect(screen.getByText(/Cantrips Known/)).toBeInTheDocument();
        expect(screen.getByText(/3/)).toBeInTheDocument();
    });

    it('displays spell slots', () => {
        render(<SpellcastingInfo spellcasting={{ spell_slots_level_1: 2, spell_slots_level_2: 1 }} />);
        expect(screen.getByText(/Spell Slots/)).toBeInTheDocument();
        expect(screen.getByText(/2 of level 1/)).toBeInTheDocument();
        expect(screen.getByText(/1 of level 2/)).toBeInTheDocument();
    });
});

describe('BarbarianInfo', () => {
    it('returns null when no barbarian info', () => {
        const { container } = render(<BarbarianInfo level={{}} className="Barbarian" />);
        expect(container.firstChild).toBeNull();
    });

    it('displays rages', () => {
        render(<BarbarianInfo level={{ rages: 2 }} className="Barbarian" />);
        expect(screen.getByText(/Rages/)).toBeInTheDocument();
        expect(screen.getByText(/2/)).toBeInTheDocument();
    });

    it('displays rage damage', () => {
        render(<BarbarianInfo level={{ rage_damage: 2 }} className="Barbarian" />);
        expect(document.body.textContent).toContain('Rage Damage');
        expect(document.body.textContent).toContain('+2');
    });
});

describe('BardicInfo', () => {
    it('returns null when no bardic die', () => {
        const { container } = render(<BardicInfo level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays bardic die', () => {
        render(<BardicInfo level={{ bardic_die: 8 }} />);
        expect(document.body.textContent).toContain('Bardic Die');
        expect(document.body.textContent).toContain('d8');
    });
});

describe('ChannelDivinity', () => {
    it('returns null when channel divinity is not defined', () => {
        const { container } = render(<ChannelDivinity level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays channel divinity uses', () => {
        render(<ChannelDivinity level={{ channel_divinity: 2 }} />);
        expect(screen.getByText(/Channel Divinity/)).toBeInTheDocument();
        expect(screen.getByText(/2 uses/)).toBeInTheDocument();
    });
});

describe('DruidInfo', () => {
    it('returns null when no druid info', () => {
        const { container } = render(<DruidInfo level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays wild shape', () => {
        render(<DruidInfo level={{ wild_shape: 'Yes' }} />);
        expect(screen.getByText(/Wild Shape/)).toBeInTheDocument();
    });
});

describe('FighterInfo', () => {
    it('returns null when no fighter info', () => {
        const { container } = render(<FighterInfo level={{}} className="Fighter" />);
        expect(container.firstChild).toBeNull();
    });

    it('displays second wind', () => {
        render(<FighterInfo level={{ second_wind: 1 }} className="Fighter" />);
        expect(screen.getByText(/Second Wind/)).toBeInTheDocument();
    });
});

describe('MonkInfo', () => {
    it('returns null when no monk info', () => {
        const { container } = render(<MonkInfo level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays martial arts die', () => {
        render(<MonkInfo level={{ martial_arts_die: 6 }} />);
        expect(document.body.textContent).toContain('Martial Arts Die');
        expect(document.body.textContent).toContain('d6');
    });

    it('displays focus points', () => {
        render(<MonkInfo level={{ focus_points: 4 }} />);
        expect(screen.getByText(/Focus Points/)).toBeInTheDocument();
        expect(screen.getByText(/4/)).toBeInTheDocument();
    });
});

describe('RangerInfo', () => {
    it('returns null when no ranger info', () => {
        const { container } = render(<RangerInfo level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays favored enemy', () => {
        render(<RangerInfo level={{ favored_enemy: 1 }} />);
        expect(screen.getByText(/Favored Enemy/)).toBeInTheDocument();
    });
});

describe('RogueInfo', () => {
    it('returns null when no rogue info', () => {
        const { container } = render(<RogueInfo level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays sneak attack', () => {
        render(<RogueInfo level={{ sneak_attack_num_d6: 3 }} />);
        expect(document.body.textContent).toContain('Sneak Attack');
        expect(document.body.textContent).toContain('3d6');
    });
});

describe('SorcererInfo', () => {
    it('returns null when no sorcerer info', () => {
        const { container } = render(<SorcererInfo level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays sorcery points', () => {
        render(<SorcererInfo level={{ sorcery_points: 3 }} />);
        expect(screen.getByText(/Sorcery Points/)).toBeInTheDocument();
        expect(screen.getByText(/3/)).toBeInTheDocument();
    });
});

describe('WarlockInfo', () => {
    it('returns null when no warlock info', () => {
        const { container } = render(<WarlockInfo level={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays eldritch invocations', () => {
        render(<WarlockInfo level={{ eldritch_invocations: 2 }} />);
        expect(screen.getByText(/Eldritch Invocations/)).toBeInTheDocument();
        expect(screen.getByText(/2/)).toBeInTheDocument();
    });
});

describe('WarlockInfo pact magic', () => {
    it('renders pact magic slot level', () => {
        render(<WarlockInfo level={{ eldritch_invocations: 2, pact_slot_levels: 5 }} />);
        expect(screen.getByText(/Eldritch Invocations/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('Pact Magic Slot Level');
        expect(document.body.textContent).toContain('5');
    });

    it('hides a zero pact slot level', () => {
        const { container } = render(<WarlockInfo level={{ pact_slot_levels: 0 }} />);
        expect(container.textContent).not.toContain('Pact Magic Slot Level');
    });
});

describe('FighterInfo superiority dice', () => {
    // Wrapped in a router because the field now links to the Maneuvers page.
    it('renders superiority dice from level 3', () => {
        render(<MemoryRouter><FighterInfo level={{ superiority_dice: 4 }} /></MemoryRouter>);
        expect(screen.getByText(/Superiority Dice/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('4');
    });

    it('links superiority dice to the maneuvers page', () => {
        render(<MemoryRouter><FighterInfo level={{ superiority_dice: 4 }} /></MemoryRouter>);
        const link = document.querySelector('a[href="/2024/maneuvers"]');
        expect(link).toBeInTheDocument();
        expect(link.textContent).toContain('4');
    });

    it('hides superiority dice at level 1-2 (value 0)', () => {
        const { container } = render(<FighterInfo level={{ superiority_dice: 0 }} />);
        expect(container.textContent).not.toContain('Superiority Dice');
    });
});

describe('weapon mastery label', () => {
    it('is pluralised on the barbarian config', () => {
        render(<BarbarianInfo level={{ weapon_mastery: 3 }} />);
        expect(document.body.textContent).toContain('Weapon Masteries');
        expect(document.body.textContent).not.toContain('Weapon Mastery:');
    });

    it('appears exactly once on the fighter card (bug B23 regression)', () => {
        render(<FighterInfo level={{ weapon_mastery: 3 }} />);
        const matches = document.body.textContent.match(/Weapon Masteries/g) || [];
        expect(matches).toHaveLength(1);
    });
});

describe('ClassSpecificInfo', () => {
    // The data nests these under `class_specific`; the caller passes the whole level object.
    it('renders arcane recovery levels', () => {
        render(<ClassSpecificInfo level={{ class_specific: { arcane_recovery_levels: 5 } }} />);
        expect(screen.getByText(/Arcane Recovery Levels/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('5');
    });

    it('renders magical secrets', () => {
        render(<ClassSpecificInfo level={{ class_specific: { magical_secrets: 2 } }} />);
        expect(screen.getByText(/Magical Secrets/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('2');
    });

    it('returns null when the level has no class_specific block', () => {
        const { container } = render(<ClassSpecificInfo level={{ other: 1 }} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when class_specific has neither key', () => {
        const { container } = render(<ClassSpecificInfo level={{ class_specific: { other: 1 } }} />);
        expect(container.firstChild).toBeNull();
    });

    it('hides a zero arcane recovery level', () => {
        const { container } = render(
            <ClassSpecificInfo level={{ class_specific: { arcane_recovery_levels: 0 } }} />
        );
        expect(container.textContent).not.toContain('Arcane Recovery');
    });
});
