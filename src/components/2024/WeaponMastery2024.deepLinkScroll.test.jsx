// @maintained-by-ai 2026-12-12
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
    // deep-link gap, run-32 backlog item). Covered: last-item target ('vex') and
    // a middle-of-roster target ('graze', previously in-viewport by luck of the
    // page's length). The target item renders under that id — the scroll util's
    // getElementById resolves against exactly this element.
    it.each(['vex', 'graze'])('scrolls to the resolvable ?index=%s (the palette Weapon mastery path)', (slug) => {
        renderWithRouter(`/2024/rules/weapon-mastery?index=${slug}`);
        expect(scrollIntoView).toHaveBeenCalledWith(slug);
        expect(document.getElementById(slug)).not.toBeNull();
    });

    // normaliseIndexParam (= slugify) discipline — the races/maneuvers/backgrounds
    // lanes' case+space tolerance must hold here too.
    it('normalizes case + spaces in ?index= (normaliseIndexParam discipline)', () => {
        renderWithRouter('/2024/rules/weapon-mastery?index=TOPPLE');
        expect(scrollIntoView).toHaveBeenCalledWith('topple');
    });

    // A dead ?index= (no roster match) and no ?index= at all are both silent
    // no-ops — the lane still renders normally; the param changes nothing.
    it.each([
        ['a dead ?index=', '/2024/rules/weapon-mastery?index=zzqx-nonexistent'],
        ['no ?index=', '/2024/rules/weapon-mastery'],
    ])('does not scroll or throw for %s (silent no-op)', (_label, path) => {
        renderWithRouter(path);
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
});
