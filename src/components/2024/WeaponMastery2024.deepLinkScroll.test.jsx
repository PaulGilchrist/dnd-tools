import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WeaponMastery2024 from './WeaponMastery2024';
import { useWeaponMastery2024 } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';

vi.mock('../../data/dataService', () => ({
    useWeaponMastery2024: vi.fn(),
}));

// Scroll-spy convention (Maneuvers2024.test.jsx / lane scroll-race recipe): the
// real scrollIntoView fires through a 300ms setTimeout — mocked out here so the
// effect's CALL (target resolution + gating) is what gets locked.
vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// The page renders Only2024ContentNotice, which reads the rule version from context.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

// The REAL 8-item 2024 roster (public/data/2024/weapon-mastery.json) — 'vex' is
// the last item, the late-list target named in the backlog acceptance criteria.
const WEAPONS = [
    { name: 'Cleave', description: 'Extra attack against a second creature.' },
    { name: 'Graze', description: 'Damage on a miss.' },
    { name: 'Nick', description: 'Light property extra attack as the Attack action.' },
    { name: 'Push', description: 'Push a creature up to 10 feet away.' },
    { name: 'Sap', description: 'Disadvantage on the target\'s next attack roll.' },
    { name: 'Slow', description: 'Subtract the damage roll from the target\'s Speed.' },
    { name: 'Topple', description: 'Chance to knock the target prone.' },
    { name: 'Vex', description: 'Advantage on the next attack roll.' },
];

describe('WeaponMastery2024 — ?index= deep-link scroll', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useWeaponMastery2024.mockReturnValue({ data: WEAPONS, loading: false });
        mockRuleVersionState.ruleVersion = '2024';
    });

    const renderWithRouter = (path = '/2024/rules/weapon-mastery') =>
        render(<MemoryRouter initialEntries={[path]}><WeaponMastery2024 /></MemoryRouter>);

    // The command palette writes ?index=<slug> for Weapon mastery results
    // (useSearchIndex.js) — the lane must consume it and scroll (the flat-lane
    // deep-link gap, run-32 backlog item; graze previously stayed in-viewport by
    // luck of the page's length).
    it('scrolls to the resolvable ?index= target (the palette Weapon mastery path)', () => {
        renderWithRouter('/2024/rules/weapon-mastery?index=vex');
        expect(scrollIntoView).toHaveBeenCalledWith('vex');
        // The target item renders under that id — the scroll util's
        // getElementById resolves against exactly this element.
        expect(document.getElementById('vex')).not.toBeNull();
    });

    it('scrolls to a middle-of-roster target (?index=graze — the historically lucky item)', () => {
        renderWithRouter('/2024/rules/weapon-mastery?index=graze');
        expect(scrollIntoView).toHaveBeenCalledWith('graze');
    });

    // normaliseIndexParam (= slugify) discipline — the races/maneuvers/backgrounds
    // lanes' case+space tolerance must hold here too.
    it('normalizes case + spaces in ?index= (normaliseIndexParam discipline)', () => {
        renderWithRouter('/2024/rules/weapon-mastery?index=TOPPLE');
        expect(scrollIntoView).toHaveBeenCalledWith('topple');
    });

    it('does not scroll or throw for a dead ?index= (silent no-op)', () => {
        renderWithRouter('/2024/rules/weapon-mastery?index=zzqx-nonexistent');
        expect(scrollIntoView).not.toHaveBeenCalled();
        // The lane still renders normally — the dead param changes nothing.
        expect(screen.getByText('Cleave')).toBeInTheDocument();
        expect(screen.getAllByText(/Vex/).length).toBeGreaterThan(0);
    });

    it('does not scroll on a bare load (no ?index=)', () => {
        renderWithRouter();
        expect(scrollIntoView).not.toHaveBeenCalled();
        expect(screen.getByText('Cleave')).toBeInTheDocument();
    });

    // The effect gates on loaded data — a loading render must not fire the scroll
    // (the items are not in the DOM yet; the scroll would find nothing).
    it('does not scroll while data is still loading', () => {
        useWeaponMastery2024.mockReturnValue({ data: null, loading: true });
        renderWithRouter('/2024/rules/weapon-mastery?index=vex');
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    // Version-agnostic effect: weapon-mastery is 2024-only content, but the lane
    // RENDERS under either version (Only2024ContentNotice under 5e) — the deep-link
    // scroll must fire under whichever version renders it.
    it('scrolls under the 5e rule version too (version-agnostic effect)', () => {
        mockRuleVersionState.ruleVersion = '5e';
        renderWithRouter('/2024/rules/weapon-mastery?index=vex');
        expect(screen.getByTestId('only-2024-content-notice')).toBeInTheDocument();
        expect(scrollIntoView).toHaveBeenCalledWith('vex');
    });
});