// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SpellCard from './SpellCard';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('SpellCard', () => {
    const createSpell = (overrides = {}) => ({
        index: 'fireball',
        name: 'Fireball',
        level: 3,
        school: 'Evocation',
        castingTime: '1 action',
        range: '150 feet',
        components: 'V, S, M',
        material: 'a pinch of sulfur',
        duration: 'Instantaneous',
        concentration: false,
        ritual: false,
        classes: ['Wizard'],
        subclasses: [],
        description: ['A bright streak flashes from your pointing finger.'],
        damage: null,
        savingThrow: 'Dexterity',
        areaOfEffect: null,
        statusEffects: [],
        higherLevel: 'The radius increases by 5 feet for each slot level above 3rd.',
        known: false,
        prepared: false,
        ...overrides,
    });

    const mockOnExpand = vi.fn();
    const mockOnKnownChange = vi.fn();
    const mockOnPreparedChange = vi.fn();
    const mockOnBookmarkChange = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    const card = (spell = createSpell(), props = {}) => (
        <SpellCard
            spell={spell}
            expand={false}
            onExpand={mockOnExpand}
            onKnownChange={mockOnKnownChange}
            onPreparedChange={mockOnPreparedChange}
            onBookmarkChange={mockOnBookmarkChange}
            {...props}
        />
    );

    const renderCard = (spell, props) => render(card(spell, props));

    it('renders nothing when the spell is missing', () => {
        const { container } = renderCard(null);
        expect(container.firstChild).toBeNull();
    });

    it('displays the spell name, level text, and school in the header', () => {
        renderCard();
        expect(screen.getByText('Fireball')).toBeInTheDocument();
        expect(screen.getByText(/3rd-level/)).toBeInTheDocument();
        expect(screen.getByText(/evocation/)).toBeInTheDocument();
    });

    it('carries the spell index as its DOM id — exactly once (the list wrapper must not duplicate it)', () => {
        const { container } = renderCard();
        expect(container.querySelectorAll('#fireball')).toHaveLength(1);
    });

    it('marks ritual spells and hides the marker when not ritual', () => {
        const { rerender } = renderCard(createSpell({ ritual: true }));
        expect(screen.getByText(/\(ritual\)/)).toBeInTheDocument();
        rerender(card(createSpell({ ritual: false })));
        expect(screen.queryByText(/\(ritual\)/)).not.toBeInTheDocument();
    });

    it('shows the Cantrip label for a level 0 spell', () => {
        renderCard(createSpell({ level: 0 }));
        expect(screen.getByText(/Cantrip/)).toBeInTheDocument();
    });

    it('shows details only while expanded and follows external expand changes', () => {
        const { rerender } = renderCard();
        expect(screen.queryByText(/Casting Time:/)).not.toBeInTheDocument();

        rerender(card(createSpell(), { expand: true }));
        expect(screen.getByText(/Casting Time:/)).toBeInTheDocument();

        rerender(card(createSpell(), { expand: false }));
        expect(screen.queryByText(/Casting Time:/)).not.toBeInTheDocument();
    });

    // Fully controlled expansion (blessed lane-card pattern — the AbilityScore /
    // PlayerClass2024 family per the resolved dual-expansion bug-class doc):
    // `expand` is the single source of truth. The click is parent-notification
    // only; feeding the prop back (the lane's URL round-trip: onExpand →
    // setSearchParams → shownCard → expand) is what expands the card. Pre-fix
    // hybrid: the click set local state the sync effect immediately reset to the
    // stale prop, so this test could only observe the callback (run1#153).
    it('click fires onExpand; expansion follows the expand prop (fully controlled)', () => {
        const { rerender } = renderCard();
        const toggle = screen.getByText('Fireball').closest('[role="button"]');

        fireEvent.click(toggle);
        expect(mockOnExpand).toHaveBeenCalledWith(true);
        // Prop-less click does not self-expand: the body stays unmounted and the
        // cardToggleProps aria contract stays "false".
        expect(screen.queryByText(/Casting Time:/)).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        // The parent feeding the prop back is what expands the card.
        rerender(card(createSpell(), { expand: true }));
        expect(screen.getByText(/Casting Time:/)).toBeInTheDocument();
        expect(screen.getByText('Fireball').closest('[role="button"]')).toHaveAttribute('aria-expanded', 'true');

        // While expanded (prop still true) the click notifies collapse, and the
        // card stays expanded — expansion remains prop-driven in both directions.
        fireEvent.click(screen.getByText('Fireball').closest('[role="button"]'));
        expect(mockOnExpand).toHaveBeenCalledWith(false);
        expect(screen.getByText(/Casting Time:/)).toBeInTheDocument();
    });

    it('reports bookmark toggles through onBookmarkChange', () => {
        renderCard();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Bookmarked' }));
        expect(mockOnBookmarkChange).toHaveBeenCalledWith('fireball', true);
    });

    it.each([
        ['Known', { known: false }, mockOnKnownChange, true],
        ['Known', { known: true }, mockOnKnownChange, false],
        ['Prepared', { known: true, prepared: false }, mockOnPreparedChange, true],
        ['Prepared', { known: true, prepared: true }, mockOnPreparedChange, false],
    ])('clicking the %s checkbox reports the toggled value (%j)', (label, overrides, callback, expected) => {
        renderCard(createSpell(overrides));
        fireEvent.click(screen.getByRole('checkbox', { name: label }));
        expect(callback).toHaveBeenCalledWith('fireball', expected);
    });

    it('unchecking Known also unchecks Prepared', () => {
        renderCard(createSpell({ known: true, prepared: true }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Known' }));
        expect(mockOnPreparedChange).toHaveBeenCalledWith('fireball', false);
        expect(mockOnKnownChange).toHaveBeenCalledWith('fireball', false);
    });

    it('enables Prepared only while the spell is known', () => {
        const { rerender } = renderCard(createSpell({ known: false }));
        expect(screen.getByRole('checkbox', { name: 'Prepared' })).toBeDisabled();
        rerender(card(createSpell({ known: true })));
        expect(screen.getByRole('checkbox', { name: 'Prepared' })).not.toBeDisabled();
    });

    it('shows casting time, range, material, and concentration duration while expanded', () => {
        renderCard(createSpell({ concentration: true, duration: '1 minute' }), { expand: true });
        expect(screen.getByText(/Casting Time:/)).toBeInTheDocument();
        expect(screen.getByText(/1 action/)).toBeInTheDocument();
        expect(screen.getByText(/Range:/)).toBeInTheDocument();
        expect(screen.getByText(/150 feet/)).toBeInTheDocument();
        expect(screen.getByText(/a pinch of sulfur/)).toBeInTheDocument();
        expect(screen.getByText(/Duration:/)).toBeInTheDocument();
        expect(screen.getByText(/Concentration/)).toBeInTheDocument();
    });

    it.each([
        // The 5e string renders as raw text inside the shared stats column — match by regex.
        ['the 5e string form', 'V S M', [/V S M/]],
        ['the 2024 array form', ['V', 'S', 'M'], [/^Verbal$/, /^Somatic$/, /^Material$/]],
    ])('renders components for %s', (_label, components, expectedMatchers) => {
        renderCard(createSpell({ components }), { expand: true });
        expect(screen.getByText(/Components:/)).toBeInTheDocument();
        expectedMatchers.forEach((matcher) => expect(screen.getByText(matcher)).toBeInTheDocument());
    });

    it.each([
        ['null components', { components: null }],
        ['empty-string components', { components: '' }],
        ['whitespace-only components', { components: '   ' }],
        ['empty-array components', { components: [] }],
    ])('omits the entire Components: row for %s — no dangling label', (_label, overrides) => {
        renderCard(createSpell(overrides), { expand: true });
        expect(screen.queryByText(/Components:/)).not.toBeInTheDocument();
        // The material span rides on the same row, so it must go too (no spell in the
        // datasets carries material without components).
        expect(screen.queryByText(/a pinch of sulfur/)).not.toBeInTheDocument();
    });

    it.each([
        ['null classes', { classes: null }],
        ['empty-array classes', { classes: [] }],
        ['array of empty strings', { classes: [''] }],
    ])('omits the entire Classes: row for %s — no dangling label', (_label, overrides) => {
        renderCard(createSpell(overrides), { expand: true });
        expect(screen.queryByText(/Classes:/)).not.toBeInTheDocument();
    });

    it('attaches each label directly to its content (label + content, no gap)', () => {
        renderCard(createSpell({ components: 'V, S, M', classes: ['Wizard', 'Druid'] }), { expand: true });
        expect(screen.getByText('Components:').parentElement).toHaveTextContent('Components: V, S, M');
        expect(screen.getByText('Classes:').parentElement).toHaveTextContent('Classes: Wizard, Druid');
    });

    it('lists classes, subclasses, saving throw, and status effects while expanded', () => {
        renderCard(
            createSpell({ subclasses: ['School of Evocation'], statusEffects: ['blinded', 'deafened'] }),
            { expand: true }
        );
        expect(screen.getByText(/Classes:/)).toBeInTheDocument();
        expect(screen.getByText(/Wizard/)).toBeInTheDocument();
        expect(screen.getByText(/Subclasses:/)).toBeInTheDocument();
        expect(screen.getByText(/School of Evocation/)).toBeInTheDocument();
        expect(screen.getByText(/Saving Throw:/)).toBeInTheDocument();
        expect(screen.getByText(/Dexterity/)).toBeInTheDocument();
        expect(screen.getByText(/Status Effects:/)).toBeInTheDocument();
        expect(screen.getByText(/blinded, deafened/)).toBeInTheDocument();
    });

    it.each([
        ['the 5e string', 'The radius increases by 5 feet.'],
        ['the 2024 array', ['The radius increases.', 'Damage increases.']],
    ])('renders higher-level text for %s', (_label, higherLevel) => {
        renderCard(createSpell({ higherLevel }), { expand: true });
        expect(screen.getByText(/At higher levels/)).toBeInTheDocument();
        const entries = Array.isArray(higherLevel) ? higherLevel : [higherLevel];
        entries.forEach((text) => expect(screen.getByText(text)).toBeInTheDocument());
    });

    it('shows damage type, base dice, and slot-level scaling while expanded', () => {
        renderCard(
            createSpell({
                damage: {
                    damage_type: 'Fire',
                    damage_dice_primary: '8d6',
                    damage_at_slot_level: { '4': '2d6' },
                },
            }),
            { expand: true }
        );
        expect(screen.getByText(/Damage Type:/)).toBeInTheDocument();
        // Exact match: 'Fire' must not be satisfied by the 'Fireball' title.
        expect(screen.getByText('Fire')).toBeInTheDocument();
        expect(screen.getByText(/Damage:/)).toBeInTheDocument();
        expect(screen.getByText('8d6')).toBeInTheDocument();
        // SpellDetails wires the slot map through to SpellScalingInfo.
        expect(screen.getByText(/At Higher Levels/)).toBeInTheDocument();
    });

    it('formats the 5e area-of-effect object shape', () => {
        renderCard(createSpell({ areaOfEffect: { size: 20, type: 'cube' } }), { expand: true });
        expect(screen.getByText(/Area of Effect:/)).toBeInTheDocument();
        // Bug A3 regression: the old template rendered "20 foot cube" / "5-foot-radius foot".
        expect(screen.getByText(/20-foot cube/)).toBeInTheDocument();
    });

    it('formats the 2024 area-of-effect shape without a trailing "foot"', () => {
        renderCard(createSpell({ areaOfEffect: { shape: 'sphere', size: '5-foot-radius' } }), { expand: true });
        expect(screen.getByText(/5-foot-radius sphere/)).toBeInTheDocument();
        expect(screen.queryByText(/foot-radius foot/)).not.toBeInTheDocument();
    });

    it('hides optional sections when the spell carries no such data', () => {
        renderCard(
            createSpell({
                school: null,
                components: null,
                classes: [],
                subclasses: [],
                statusEffects: [],
                savingThrow: null,
                areaOfEffect: null,
                damage: null,
                higherLevel: null,
                description: [],
            }),
            { expand: true }
        );
        // Renders without a school.
        expect(screen.getByText('Fireball')).toBeInTheDocument();
        expect(screen.queryByText(/Components:/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Classes:/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Saving Throw:/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Area of Effect:/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Status Effects:/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Subclasses:/)).not.toBeInTheDocument();
        expect(screen.queryByText(/At higher levels/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Damage/)).not.toBeInTheDocument();
        expect(screen.queryByText(/A bright streak/)).not.toBeInTheDocument();
        expect(screen.queryByText('Verbal')).not.toBeInTheDocument();
    });
});