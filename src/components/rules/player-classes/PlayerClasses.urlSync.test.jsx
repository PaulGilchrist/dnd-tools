import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import PlayerClasses from './PlayerClasses';
import { scrollIntoView } from '../../../data/utils';

// Run-30 improvement: the classes-lane inner-section selection is URL-synced through
// DEDICATED params — ?subclass=<slug> (5e subclass buttons) and ?major=<slug> (2024
// major-option cards) — riding alongside ?index=<class>. The nested option ids contain
// spaces/case that would collide with ?index='s slug-normalised CLASS-key space, so
// they never overload it. Contract locked here (owner decision 2026-12-11):
//   - click writes the slug param in ONE functional setSearchParams write (?index= and
//     the sibling inner param survive); toggle-off deletes it; re-selection rewrites it.
//   - cold deep links apply the inner selection with no further clicks; the landing
//     scroll stays the lane's card scroll (the inner scroll effects are gated to
//     user-initiated changes — the PlayerClassLevels deep-link-race precedent).
//   - reads are case/space tolerant via normaliseIndexParam (= slugify); invalid values,
//     inner params without a matching expanded class, and cross-version params are
//     silent no-ops (roster absence IS the version boundary).
//   - collapsing the class card clears the inner params with it (no orphans).
// Convention: REAL child tree + mocked data/hooks/scroll (PlayerClasses.deepLink.test.jsx);
// UrlParamsProbe follows MonsterLore.urlSync.test.jsx.

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e' };

vi.mock('../../../hooks/useVersionedData', () => ({
    useVersionedData: vi.fn(() => useVersionedDataState),
}));

vi.mock('../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// URL probe: renders the live params so tests can assert exact rewrites under
// MemoryRouter (the router's location is the only URL authority there). url-search
// carries the FULL query string — an exact-match assertion there locks the
// single-write contract (no duplicated or stale keys).
function UrlParamsProbe() {
    const [searchParams] = useSearchParams();
    return (
        <div>
            <span data-testid="url-index">{searchParams.get('index') ?? ''}</span>
            <span data-testid="url-subclass">{searchParams.get('subclass') ?? ''}</span>
            <span data-testid="url-major">{searchParams.get('major') ?? ''}</span>
            <span data-testid="url-search">{searchParams.toString()}</span>
        </div>
    );
}

// Minimal renderable class shapes — every expanded-card child guards its optional
// fields (the deepLink test's fixture convention), extended with the inner rosters.
const wizard5e = {
    index: 'wizard',
    name: 'Wizard',
    hit_die: 6,
    class_levels: [
        { level: 1, features: [] },
        { level: 2, features: [] },
    ],
    subclasses: [
        { index: 'evocation', name: 'Evocation', subclass_flavor: 'Arcane Tradition', description: 'Evocation bends energy.', class_levels: [{ level: 2, features: [] }] },
        { index: 'abjuration', name: 'Abjuration', subclass_flavor: 'Arcane Tradition', description: 'Abjuration guards.', class_levels: [{ level: 2, features: [] }] },
    ],
};

const cleric5e = {
    index: 'cleric',
    name: 'Cleric',
    hit_die: 8,
    class_levels: [{ level: 1, features: [] }],
    subclasses: [
        { index: 'life', name: 'Life', subclass_flavor: 'Divine Domain', description: 'Life domain.', class_levels: [{ level: 1, features: [] }] },
    ],
};

const wizard2024 = {
    index: 'wizard',
    name: 'Wizard',
    class_levels: [
        { level: 1, features: [] },
        { level: 3, features: [] },
    ],
    majors: [
        { name: 'Abjurer', subtitle: 'Abjuration focus', description: 'The Abjurer school.', features: [{ level: 3, name: 'Arcane Ward', description: 'A ward.' }] },
        { name: 'Evoker', subtitle: 'Evocation focus', description: 'The Evoker school.', features: [{ level: 3, name: 'Potent Cantrip', description: 'Potent.' }] },
    ],
};

const barbarian2024 = {
    index: 'barbarian',
    name: 'Barbarian',
    class_levels: [{ level: 1, features: [] }, { level: 3, features: [] }],
    majors: [
        { name: 'Path of the Berserker', subtitle: 'Berserker', description: 'The Berserker path.', features: [] },
    ],
};

describe('PlayerClasses — 5e ?subclass= URL sync', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = [wizard5e, cleric5e];
        useVersionedDataState.loading = false;
    });

    const renderAt = (path = '/rules/classes') =>
        render(
            <MemoryRouter initialEntries={[path]}>
                <PlayerClasses />
                <UrlParamsProbe />
            </MemoryRouter>
        );

    const expandWizard = () => {
        fireEvent.click(screen.getByText('Wizard', { selector: '.card-title' }).closest('.card-header'));
    };

    const subclassButton = (name) => screen.getByRole('button', { name });

    it('clicking a subclass button writes ?subclass=<slug> while ?index= remains', () => {
        renderAt();
        expandWizard();
        expect(screen.getByTestId('url-index')).toHaveTextContent('wizard');

        fireEvent.click(subclassButton('Evocation'));

        expect(screen.getByTestId('url-subclass')).toHaveTextContent('evocation');
        expect(screen.getByTestId('url-index')).toHaveTextContent('wizard');
        // Exact query string: one write, no duplicated/stale keys.
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard&subclass=evocation');
        // The selection is applied: active button + prose panel.
        expect(subclassButton('Evocation')).toHaveClass('active');
        expect(screen.getByText('Arcane Tradition - Evocation')).toBeInTheDocument();
    });

    it('clicking the same subclass button again removes ?subclass= (toggle-off)', () => {
        renderAt();
        expandWizard();
        fireEvent.click(subclassButton('Evocation'));
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard&subclass=evocation');

        fireEvent.click(subclassButton('Evocation'));

        expect(screen.getByTestId('url-subclass').textContent).toBe('');
        expect(screen.getByTestId('url-index')).toHaveTextContent('wizard');
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard');
        expect(subclassButton('Evocation')).not.toHaveClass('active');
        expect(screen.queryByText('Arcane Tradition - Evocation')).not.toBeInTheDocument();
    });

    it('re-selecting a different subclass rewrites the value in one write', () => {
        renderAt();
        expandWizard();
        fireEvent.click(subclassButton('Evocation'));

        fireEvent.click(subclassButton('Abjuration'));

        // Single write: the value is REPLACED, not appended — no stale evocation key.
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard&subclass=abjuration');
        expect(subclassButton('Abjuration')).toHaveClass('active');
        expect(subclassButton('Evocation')).not.toHaveClass('active');
        expect(screen.getByText('Arcane Tradition - Abjuration')).toBeInTheDocument();
        expect(screen.queryByText('Arcane Tradition - Evocation')).not.toBeInTheDocument();
    });

    it('cold deep link expands the class AND applies the subclass with no further clicks', async () => {
        renderAt('/rules/classes?index=wizard&subclass=evocation');

        expect(document.querySelector('.card.active')?.id).toBe('wizard');
        expect(subclassButton('Evocation')).toHaveClass('active');
        expect(screen.getByText('Arcane Tradition - Evocation')).toBeInTheDocument();

        // The landing scroll stays the lane's card scroll; the gated inner scroll must
        // NOT compete on a cold mount (the 61px card landing contract).
        await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('wizard'));
        expect(scrollIntoView).not.toHaveBeenCalledWith('evocation');
    });

    it('user-initiated subclass changes still scroll to the subclass target', async () => {
        renderAt('/rules/classes?index=wizard');
        await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('wizard'));

        fireEvent.click(subclassButton('Evocation'));
        await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('evocation'));
    });

    it('a reload of a both-params URL restores class expansion + inner selection identically', () => {
        // Reload simulation: a fresh render AT the URL the click path wrote.
        renderAt('/rules/classes?index=wizard&subclass=abjuration');
        expect(document.querySelector('.card.active')?.id).toBe('wizard');
        expect(subclassButton('Abjuration')).toHaveClass('active');
        expect(screen.getByText('Arcane Tradition - Abjuration')).toBeInTheDocument();
    });

    it('collapsing the class card clears the inner param too — no orphans', () => {
        renderAt('/rules/classes?index=wizard&subclass=evocation');
        expect(subclassButton('Evocation')).toHaveClass('active');

        // Collapse: the card header toggles the class card off.
        fireEvent.click(screen.getByText('Wizard', { selector: '.card-title' }).closest('.card-header'));

        expect(screen.getByTestId('url-index').textContent).toBe('');
        expect(screen.getByTestId('url-subclass').textContent).toBe('');
        expect(screen.getByTestId('url-search').textContent).toBe('');
        expect(document.querySelector('.card.active')).toBeNull();
        expect(screen.queryByText('Arcane Tradition - Evocation')).not.toBeInTheDocument();
    });

    it('reads are case/space tolerant on BOTH params (normaliseIndexParam discipline)', () => {
        renderAt('/rules/classes?index=WIZARD&subclass=Evocation');

        expect(document.querySelector('.card.active')?.id).toBe('wizard');
        expect(subclassButton('Evocation')).toHaveClass('active');
        expect(screen.getByText('Arcane Tradition - Evocation')).toBeInTheDocument();
    });

    it('a garbage ?subclass= value is a silent no-op', () => {
        renderAt('/rules/classes?index=wizard&subclass=zzqx');

        // The class still expands; no button activates and no panel renders.
        expect(document.querySelector('.card.active')?.id).toBe('wizard');
        expect(document.querySelector('.playerClass-btn-subclass.active')).toBeNull();
        expect(screen.queryByText(/^Arcane Tradition - /)).not.toBeInTheDocument();
    });

    it('?subclass= without a matching expanded class is a silent no-op', () => {
        // No ?index= at all: nothing expands, so the inner param has no target.
        const { unmount } = renderAt('/rules/classes?subclass=evocation');
        expect(document.querySelector('.card.active')).toBeNull();
        expect(screen.queryByText('Arcane Tradition - Evocation')).not.toBeInTheDocument();
        unmount();

        // ?index= names a class whose roster lacks the value (evocation is wizard's,
        // not cleric's): the card expands, the inner param stays inert.
        renderAt('/rules/classes?index=cleric&subclass=evocation');
        expect(document.querySelector('.card.active')?.id).toBe('cleric');
        expect(document.querySelector('.playerClass-btn-subclass.active')).toBeNull();
        expect(screen.queryByText('Divine Domain - Life')).not.toBeInTheDocument();
    });
});

describe('PlayerClasses — 2024 ?major= URL sync', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useRuleVersionState.ruleVersion = '2024';
        useVersionedDataState.data = [wizard2024, barbarian2024];
        useVersionedDataState.loading = false;
    });

    const renderAt = (path = '/rules/classes') =>
        render(
            <MemoryRouter initialEntries={[path]}>
                <PlayerClasses />
                <UrlParamsProbe />
            </MemoryRouter>
        );

    const expandWizard = () => {
        fireEvent.click(screen.getByText('Wizard', { selector: '.card-title' }).closest('.card-header'));
    };

    // The major accordion's toggle sits on the whole `.card-header` (PlayerClass2024Majors).
    const majorHeader = (name) => screen.getByText(name).closest('.card-header');

    it('expanding a major-option card writes ?major=<slug> keeping ?index=', () => {
        renderAt();
        expandWizard();
        expect(screen.getByTestId('url-index')).toHaveTextContent('wizard');

        fireEvent.click(majorHeader('Abjurer'));

        expect(screen.getByTestId('url-major')).toHaveTextContent('abjurer');
        expect(screen.getByTestId('url-index')).toHaveTextContent('wizard');
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard&major=abjurer');
        expect(screen.getByText('The Abjurer school.')).toBeInTheDocument();
    });

    it('collapsing a major removes ?major= while ?index= remains', () => {
        renderAt();
        expandWizard();
        fireEvent.click(majorHeader('Abjurer'));
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard&major=abjurer');

        fireEvent.click(majorHeader('Abjurer'));

        expect(screen.getByTestId('url-major').textContent).toBe('');
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard');
        expect(screen.queryByText('The Abjurer school.')).not.toBeInTheDocument();
    });

    it('accordion re-selection rewrites the value in one write (Abjurer → Evoker)', () => {
        renderAt();
        expandWizard();
        fireEvent.click(majorHeader('Abjurer'));

        fireEvent.click(majorHeader('Evoker'));

        // Single write: value REPLACED — no stale abjurer key, exactly one major param.
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard&major=evoker');
        expect(screen.getByText('The Evoker school.')).toBeInTheDocument();
        expect(screen.queryByText('The Abjurer school.')).not.toBeInTheDocument();
    });

    it('cold deep link expands the class AND the major with no further clicks', async () => {
        renderAt('/rules/classes?index=wizard&major=abjurer');

        expect(document.querySelector('.outer.card.active')?.id).toBe('wizard');
        expect(screen.getByText('The Abjurer school.')).toBeInTheDocument();

        // Landing stays the lane's card scroll; the gated major scroll must not compete.
        await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('wizard'));
        expect(scrollIntoView).not.toHaveBeenCalledWith('major-Abjurer');
    });

    it('user-initiated major changes still scroll to the major target', async () => {
        renderAt('/rules/classes?index=wizard');
        await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('wizard'));

        fireEvent.click(majorHeader('Evoker'));
        await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('major-Evoker'));
    });

    it('a spaced display name slugifies on write', () => {
        renderAt('/rules/classes?index=barbarian');
        fireEvent.click(majorHeader('Path of the Berserker'));

        // The URL carries the SLUG, not the raw display name.
        expect(screen.getByTestId('url-major')).toHaveTextContent('path-of-the-berserker');
        expect(screen.getByText('The Berserker path.')).toBeInTheDocument();
    });

    it('reads tolerate any case/space form of a spaced name (%20 form)', () => {
        renderAt('/rules/classes?index=BARBARIAN&major=PATH%20OF%20THE%20BERSERKER');

        expect(document.querySelector('.outer.card.active')?.id).toBe('barbarian');
        expect(screen.getByText('The Berserker path.')).toBeInTheDocument();
    });

    it('reads tolerate the + -encoded space form of a spaced name', () => {
        renderAt('/rules/classes?index=barbarian&major=Path+of+the+Berserker');

        expect(document.querySelector('.outer.card.active')?.id).toBe('barbarian');
        expect(screen.getByText('The Berserker path.')).toBeInTheDocument();
    });

    it('a garbage ?major= value is a silent no-op', () => {
        renderAt('/rules/classes?index=wizard&major=zzqx');

        expect(document.querySelector('.outer.card.active')?.id).toBe('wizard');
        expect(screen.queryByText('The Abjurer school.')).not.toBeInTheDocument();
        expect(screen.queryByText('The Evoker school.')).not.toBeInTheDocument();
    });

    it('?major= without a matching expanded class is a silent no-op', () => {
        renderAt('/rules/classes?major=abjurer');
        expect(document.querySelector('.outer.card.active')).toBeNull();
        expect(screen.queryByText('The Abjurer school.')).not.toBeInTheDocument();
    });
});

describe('PlayerClasses — inner params across a version toggle', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useVersionedDataState.loading = false;
    });

    // Same path on every rerender: MemoryRouter keeps its history across a
    // reconciliation rerender (no remount), and re-initialising to the SAME entry is
    // safe even if it did — the URL under test never changes mid-probe (only the
    // version + roster do, which is the point).
    const element = (path) => (
        <MemoryRouter initialEntries={[path]}>
            <PlayerClasses />
            <UrlParamsProbe />
        </MemoryRouter>
    );

    it('a ?subclass= param is inert under 2024 and re-applies on switch back', () => {
        const path = '/rules/classes?index=wizard&subclass=evocation';
        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = [wizard5e];
        const { rerender } = render(element(path));
        expect(screen.getByText('Arcane Tradition - Evocation')).toBeInTheDocument();

        // Toggle to 2024 mid-selection: the param has no target in the new roster —
        // inert, no crash, and the 2024 wizard still expands from ?index=.
        useRuleVersionState.ruleVersion = '2024';
        useVersionedDataState.data = [wizard2024];
        rerender(element(path));
        expect(document.querySelector('.outer.card.active')?.id).toBe('wizard');
        expect(screen.queryByText('The Abjurer school.')).not.toBeInTheDocument();

        // Switch back: the 5e selection re-applies from the untouched URL.
        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = [wizard5e];
        rerender(element(path));
        expect(screen.getByText('Arcane Tradition - Evocation')).toBeInTheDocument();
    });

    it('a ?major= param is inert under 5e and re-applies on switch back', () => {
        const path = '/rules/classes?index=wizard&major=abjurer';
        useRuleVersionState.ruleVersion = '2024';
        useVersionedDataState.data = [wizard2024];
        const { rerender } = render(element(path));
        expect(screen.getByText('The Abjurer school.')).toBeInTheDocument();

        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = [wizard5e];
        rerender(element(path));
        expect(document.querySelector('.card.active')?.id).toBe('wizard');
        // No 5e subclass selected — ?major= has no 5e roster target.
        expect(document.querySelector('.playerClass-btn-subclass.active')).toBeNull();

        useRuleVersionState.ruleVersion = '2024';
        useVersionedDataState.data = [wizard2024];
        rerender(element(path));
        expect(screen.getByText('The Abjurer school.')).toBeInTheDocument();
    });
});