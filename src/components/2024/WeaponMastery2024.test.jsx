// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WeaponMastery2024 from './WeaponMastery2024';

vi.mock('../../data/dataService', () => ({
    useWeaponMastery2024: vi.fn(),
}));

// The page renders Only2024ContentNotice, which reads the rule version from context.
// Mutable-state mock (ErrorBoundary.test.jsx pattern): flip the object, then render fresh.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

import { useWeaponMastery2024 } from '../../data/dataService';

// The lane reads ?index= via useSearchParams (deep-link scroll effect — see
// WeaponMastery2024.deepLinkScroll.test.jsx), so every render needs a Router
// (Maneuvers2024.test.jsx renderWithRouter pattern).
const renderWithRouter = (component) =>
    render(<MemoryRouter initialEntries={['/2024/rules/weapon-mastery']}>{component}</MemoryRouter>);

// Coverage lives in the sibling files, not here:
//  - loading + fetch-error states: WeaponMastery2024.dataError.test.jsx
//    (its branch-order test locks the loading text on the same early return)
//  - ?index= deep-link scroll: WeaponMastery2024.deepLinkScroll.test.jsx
//  - banner visibility (5e shows / 2024 hides / switch action):
//    common/Only2024ContentNotice.test.jsx — the lane renders the notice
//    unconditionally, so only its wiring/placement is lane-specific.
describe('WeaponMastery2024', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockRuleVersionState.ruleVersion = '5e';
    });

    it('renders every weapon name and description from the loaded roster', () => {
        const weaponsData = [
            { name: 'Vex', description: 'Advantage on the next attack roll.' },
            { name: 'Push', description: 'Push a creature up to 10 feet away.' },
            { name: 'Slow', description: "Subtract the damage roll from the target's Speed." },
        ];

        useWeaponMastery2024.mockReturnValue({
            data: weaponsData,
            loading: false
        });

        renderWithRouter(<WeaponMastery2024 />);

        expect(document.querySelectorAll('.weapon-mastery-item')).toHaveLength(3);
        weaponsData.forEach((weapon) => {
            expect(screen.getByText(weapon.name)).toBeInTheDocument();
            expect(screen.getByText(weapon.description)).toBeInTheDocument();
        });
    });

    // The DOM id must be slugify(name) — the repo-wide convention for name-keyed
    // lanes (FightingStyles/Maneuvers2024/Feats2024) — NOT the raw display name,
    // which can carry whitespace and is invalid in an HTML id. All 8 current
    // mastery names are single-word (raw === slugified), so the multi-word entry
    // is the discriminating case: 'Great Cleave' -> 'great-cleave' fails under
    // the pre-fix id={weapon.name}.
    it('keys each entry on its slugified name — valid whitespace-free id, display name verbatim', () => {
        const weaponsData = [
            { name: 'Cleave', description: 'Description 1' },
            { name: 'Graze', description: 'Description 2' },
            { name: 'Great Cleave', description: 'Description 3' },
        ];

        useWeaponMastery2024.mockReturnValue({
            data: weaponsData,
            loading: false
        });

        const { container } = renderWithRouter(<WeaponMastery2024 />);
        const ids = [...container.querySelectorAll('.weapon-mastery-item')].map((el) => el.id);
        expect(ids).toEqual(['cleave', 'graze', 'great-cleave']);
        ids.forEach((id) => expect(id).not.toMatch(/\s/));

        // A slugified multi-word id must resolve via getElementById (exact,
        // case-sensitive — the API scrollIntoView uses) AND via a PLAIN CSS
        // selector — no CSS.escape needed.
        const byId = document.getElementById('great-cleave');
        expect(byId).toBe(container.querySelector('#great-cleave'));
        expect(byId).toHaveClass('weapon-mastery-item');
        // The display name still renders verbatim — only the id is slugified.
        expect(byId.querySelector('.weapon-mastery-name')).toHaveTextContent('Great Cleave');
    });

    it('renders the page heading above the weapon list', () => {
        const weaponsData = [
            { name: 'Cleave', description: 'Description 1' },
            { name: 'Graze', description: 'Description 2' },
        ];

        useWeaponMastery2024.mockReturnValue({
            data: weaponsData,
            loading: false
        });

        renderWithRouter(<WeaponMastery2024 />);

        // Heading pattern locked to the sibling convention (Backgrounds2024 / Maneuvers2024):
        // h1.card-title inside .page-header, above the Cleave/Graze content.
        const heading = screen.getByRole('heading', { level: 1, name: 'Weapon Mastery' });
        expect(heading).toHaveClass('card-title');
        expect(heading.closest('.page-header')).not.toBeNull();

        const firstWeapon = document.querySelector('.weapon-mastery-item');
        expect(heading.compareDocumentPosition(firstWeapon)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('includes the 2024-only banner above the page header', () => {
        useWeaponMastery2024.mockReturnValue({
            data: [{ name: 'Cleave', description: 'Description 1' }],
            loading: false
        });

        renderWithRouter(<WeaponMastery2024 />);

        // Document-order lock (jsdom has no geometry): the banner precedes the page-header.
        const notice = screen.getByTestId('only-2024-content-notice');
        expect(notice).toHaveTextContent('2024 rules');
        const pageHeader = document.querySelector('.page-header');
        expect(notice.compareDocumentPosition(pageHeader)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});