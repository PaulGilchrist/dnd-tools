// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FightingStyles from './FightingStyles';
import { useFightingStyles } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';

vi.mock('../../data/dataService', () => ({
    useFightingStyles: vi.fn(),
}));

// Scroll-spy convention (Maneuvers2024.test.jsx / lane scroll-race recipe): the
// real scrollIntoView fires through a 300ms setTimeout — mocked out here so the
// effect's CALL (target resolution + gating) is what gets locked.
vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// The page renders Only5eContentNotice, which reads the rule version from context.
// The notice itself is asserted in FightingStyles.test.jsx — not re-tested here.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

// Real-roster slice: 'Superior Technique' is the LAST of the 13 styles in
// public/data/fighting-styles.json — the below-the-fold palette target the
// backlog item named — plus a multi-word slug for the normalization case.
const STYLES = [
    { name: 'Archery', description: '+2 to attack rolls with ranged weapons.' },
    { name: 'Great Weapon Fighting', description: 'Reroll 1s on damage dice.' },
    { name: 'Superior Technique', description: 'Gain a combat superiority die when you attack.' },
];

describe('FightingStyles — ?index= deep-link scroll', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useFightingStyles.mockReturnValue({ data: STYLES, loading: false });
        mockRuleVersionState.ruleVersion = '5e';
    });

    const renderWithRouter = (path = '/rules/fighting-styles') =>
        render(<MemoryRouter initialEntries={[path]}><FightingStyles /></MemoryRouter>);

    // The command palette writes ?index=<slug> for Fighting style results
    // (useSearchIndex.js) — the lane must consume it and scroll (the flat-lane
    // deep-link gap, run-32 backlog item).
    it('scrolls to the resolvable ?index= target (the palette Fighting style path)', () => {
        renderWithRouter('/rules/fighting-styles?index=superior-technique');
        expect(scrollIntoView).toHaveBeenCalledWith('superior-technique');
        // The target item renders under that id — the scroll util's
        // getElementById resolves against exactly this element.
        expect(document.getElementById('superior-technique')).not.toBeNull();
    });

    // normaliseIndexParam (= slugify) discipline — the races/maneuvers/backgrounds
    // lanes' case+space tolerance must hold here too (integration-level pin; the
    // util itself is unit-tested in utils/slug.test.js).
    it('normalizes case + spaces in ?index= (normaliseIndexParam discipline)', () => {
        renderWithRouter('/rules/fighting-styles?index=Great%20Weapon%20Fighting');
        expect(scrollIntoView).toHaveBeenCalledWith('great-weapon-fighting');
    });

    // The effect gates on a resolvable target: no param, or a garbage param, is
    // a silent no-op — and the lane still renders normally either way.
    it.each([
        ['a bare load (no ?index=)', '/rules/fighting-styles'],
        ['an unresolvable ?index=', '/rules/fighting-styles?index=zzqx-nonexistent'],
    ])('does not scroll on %s', (_label, path) => {
        renderWithRouter(path);
        expect(scrollIntoView).not.toHaveBeenCalled();
        expect(screen.getByText('Archery')).toBeInTheDocument();
    });

    // The effect gates on loaded data — a loading render must not fire the scroll
    // (the items are not in the DOM yet; the scroll would find nothing).
    it('does not scroll while data is still loading', () => {
        useFightingStyles.mockReturnValue({ data: null, loading: true });
        renderWithRouter('/rules/fighting-styles?index=superior-technique');
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    // Version-agnostic: fighting-styles renders under BOTH rule versions — the
    // deep-link scroll must fire under 2024 too (the notice render is covered in
    // FightingStyles.test.jsx).
    it('scrolls under the 2024 rule version too (version-agnostic effect)', () => {
        mockRuleVersionState.ruleVersion = '2024';
        renderWithRouter('/rules/fighting-styles?index=superior-technique');
        expect(scrollIntoView).toHaveBeenCalledWith('superior-technique');
    });
});