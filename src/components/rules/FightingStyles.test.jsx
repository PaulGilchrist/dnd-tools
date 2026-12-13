// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FightingStyles from './FightingStyles';
import { useFightingStyles } from '../../data/dataService';

vi.mock('../../data/dataService', () => ({
    useFightingStyles: vi.fn(),
}));

// The page renders Only5eContentNotice, which reads the rule version from context.
// Mutable-state mock (Only2024ContentNotice.test.jsx pattern): flip the object, then render fresh.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

// Includes a multi-word name so the id contract (slugify, whitespace-free) is
// exercised on the hard case: 'Great Weapon Fighting' -> 'great-weapon-fighting'.
const STYLES = [
    { name: 'Archery', description: '+2 to attack rolls with ranged weapons.' },
    { name: 'Defense', description: '+1 to AC while wearing armor.' },
    { name: 'Great Weapon Fighting', description: 'Reroll 1s on damage dice.' },
];

// The lane reads ?index= via useSearchParams (deep-link scroll effect — see
// FightingStyles.deepLinkScroll.test.jsx), so every render needs a Router
// (Maneuvers2024.test.jsx renderWithRouter pattern).
const renderWithRouter = (component) =>
    render(<MemoryRouter initialEntries={['/rules/fighting-styles']}>{component}</MemoryRouter>);

describe('FightingStyles', () => {
    beforeEach(() => {
        useFightingStyles.mockReturnValue({ data: STYLES, loading: false });
        mockRuleVersionState.ruleVersion = '5e';
    });

    it('shows a loading state', () => {
        useFightingStyles.mockReturnValue({ data: null, loading: true });
        renderWithRouter(<FightingStyles />);
        expect(screen.getByText(/Loading fighting styles/)).toBeInTheDocument();
    });

    it('renders every style with its name and description', () => {
        renderWithRouter(<FightingStyles />);
        STYLES.forEach(({ name, description }) => {
            expect(screen.getByText(name)).toBeInTheDocument();
            expect(screen.getByText(description)).toBeInTheDocument();
        });
    });

    // The DOM id must be slugify(name) — the repo-wide convention for name-keyed
    // lanes (Maneuvers2024/Feat2024) — NOT the raw display name, which carries
    // whitespace and is invalid in an HTML id (backlog 2026-12-10 run 12). Exact
    // equality on the slug list also locks whitespace-free ids (plain-CSS-selector
    // reachability) and the .fighting-style-item class the collector selects on.
    it('keys each entry on its slugified name — a valid whitespace-free HTML id', () => {
        const { container } = renderWithRouter(<FightingStyles />);
        const ids = [...container.querySelectorAll('.fighting-style-item')].map((el) => el.id);
        expect(ids).toEqual(['archery', 'defense', 'great-weapon-fighting']);
        ids.forEach((id) => expect(id).not.toMatch(/\s/));
    });

    // Both operands of the source's `!Array.isArray(styles) || styles.length === 0`
    // guard land on the same empty message — parameterized, not duplicated.
    it.each([
        ['an empty roster', []],
        ['non-array data (null)', null],
    ])('shows an empty message for %s', (_label, data) => {
        useFightingStyles.mockReturnValue({ data, loading: false });
        renderWithRouter(<FightingStyles />);
        expect(screen.getByText(/No fighting styles found/)).toBeInTheDocument();
    });

    it('never prints undefined', () => {
        const { container } = renderWithRouter(<FightingStyles />);
        expect(container.textContent).not.toContain('undefined');
    });

    // Lane-level integration of the banner (the notice component's own branches —
    // switch action, 5e negative case — live in Only5eContentNotice.test.jsx;
    // same split as AbilityScores.test.jsx).
    it('renders the 5e-content notice when the rule version is 2024 and still shows the styles', () => {
        mockRuleVersionState.ruleVersion = '2024';
        renderWithRouter(<FightingStyles />);
        const notice = screen.getByTestId('only-5e-content-notice');
        expect(notice).toBeInTheDocument();
        expect(notice).toHaveTextContent('no 2024 counterpart');
        expect(screen.getByText('Archery')).toBeInTheDocument();
    });
});