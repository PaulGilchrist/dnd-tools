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
    // lanes' case+space tolerance must hold here too.
    it('normalizes case + spaces in ?index= (normaliseIndexParam discipline)', () => {
        renderWithRouter('/rules/fighting-styles?index=Great%20Weapon%20Fighting');
        expect(scrollIntoView).toHaveBeenCalledWith('great-weapon-fighting');
    });

    it('does not scroll or throw for a dead ?index= (silent no-op)', () => {
        renderWithRouter('/rules/fighting-styles?index=zzqx-nonexistent');
        expect(scrollIntoView).not.toHaveBeenCalled();
        // The lane still renders normally — the dead param changes nothing.
        expect(screen.getByText('Archery')).toBeInTheDocument();
        expect(screen.getAllByText(/Superior Technique/)).toHaveLength(1);
    });

    it('does not scroll on a bare load (no ?index=)', () => {
        renderWithRouter();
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

    // Version-agnostic: fighting-styles renders under BOTH rule versions (5e content
    // with Only5eContentNotice under 2024) — the deep-link scroll must fire either way.
    it('scrolls under the 2024 rule version too (version-agnostic effect)', () => {
        mockRuleVersionState.ruleVersion = '2024';
        renderWithRouter('/rules/fighting-styles?index=superior-technique');
        expect(screen.getByTestId('only-5e-content-notice')).toBeInTheDocument();
        expect(scrollIntoView).toHaveBeenCalledWith('superior-technique');
    });
});