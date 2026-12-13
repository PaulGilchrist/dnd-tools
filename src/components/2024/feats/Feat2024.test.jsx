// @maintained-by-ai 2026-12-12
import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Feat2024 from './Feat2024';

vi.mock('../../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// Stateful host — the component is controlled: `expand` drives the card-body.
function FeatWrapper({ feat }) {
    const [expanded, setExpanded] = useState(false);
    return <Feat2024 feat={feat} expand={expanded} onExpand={setExpanded} />;
}

describe('Feat2024', () => {
    const createFeat = (overrides = {}) => ({
        name: 'Alert',
        type: 'General',
        description: '<p>You gain a +5 bonus to initiative.</p>',
        prerequisites: { level: 4, ability_scores: [{ name: 'Dexterity', minimum: 13 }] },
        benefits: [{ name: 'Alert', description: 'You always act first in combat.' }],
        ability_score_increase: { scores: ['Dexterity'], amount: 1, max_value: 2 },
        tags: ['combat', 'initiative'],
        repeatable: false,
        ...overrides,
    });

    const mockOnExpand = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    const clickHeader = () =>
        fireEvent.click(screen.getByText('Alert').closest('.card-header'));

    it('renders nothing when feat is null or undefined', () => {
        const { container, rerender } = render(<Feat2024 feat={null} />);
        expect(container.firstChild).toBeNull();
        rerender(<Feat2024 feat={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders the name and type in the collapsed header, without a Repeatable badge', () => {
        render(<Feat2024 feat={createFeat()} onExpand={mockOnExpand} />);
        expect(screen.getByText('Alert')).toBeInTheDocument();
        expect(screen.getByText('General')).toBeInTheDocument();
        expect(screen.queryByText('Repeatable')).not.toBeInTheDocument();
    });

    it('shows the Repeatable badge when the feat is repeatable', () => {
        render(<Feat2024 feat={createFeat({ repeatable: true })} onExpand={mockOnExpand} />);
        expect(screen.getByText('Repeatable')).toBeInTheDocument();
    });

    it('keeps details collapsed until the header is clicked, then shows the description', async () => {
        render(<FeatWrapper feat={createFeat()} />);
        expect(screen.queryByText(/You gain a \+5 bonus to initiative\./)).not.toBeInTheDocument();
        clickHeader();
        expect(await screen.findByText(/You gain a \+5 bonus to initiative\./)).toBeInTheDocument();
    });

    it('calls onExpand(true) when the card header is clicked', () => {
        render(<Feat2024 feat={createFeat()} onExpand={mockOnExpand} />);
        clickHeader();
        expect(mockOnExpand).toHaveBeenCalledWith(true);
    });

    // Regression (F8 class, 2026-12-13 wave 2): onExpand is optional — the parent
    // notification must never throw when the prop is omitted. Feat2024 is fully
    // controlled (isExpanded = !!expand prop — the card family shape shared with
    // wave 1's Feat/RaceItem/ConditionItem), so with the prop omitted both header
    // toggle paths (mouse click and the shared cardToggleProps keyboard contract)
    // are silent no-ops: the card stays collapsed and expansion remains
    // parent-driven. Pre-fix this threw TypeError: onExpand is not a function.
    it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
        render(<Feat2024 feat={createFeat()} expand={false} />);
        const toggle = screen.getByText('Alert').closest('[role="button"]');

        expect(() => fireEvent.click(toggle)).not.toThrow();
        expect(screen.queryByText(/You gain a \+5 bonus to initiative\./)).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
        expect(screen.queryByText(/You gain a \+5 bonus to initiative\./)).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    it('renders prerequisites with level and ability-score minimums after expanding', async () => {
        render(<FeatWrapper feat={createFeat()} />);
        clickHeader();
        expect(await screen.findByText(/Prerequisites:/)).toBeInTheDocument();
        expect(screen.getByText(/Level 4\+ & Dexterity 13\+/)).toBeInTheDocument();
    });

    it('renders object and plain-string benefits after expanding', async () => {
        render(
            <FeatWrapper
                feat={createFeat({
                    benefits: [
                        { name: 'Lucky', description: 'Reroll initiative.', type: 'General' },
                        'You cannot be surprised.',
                    ],
                })}
            />
        );
        clickHeader();
        expect(await screen.findByText(/Benefits:/)).toBeInTheDocument();
        expect(screen.getByText(/Lucky:/)).toBeInTheDocument();
        expect(screen.getByText('You cannot be surprised.')).toBeInTheDocument();
        expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
    });

    it('renders the ability score increase with its max value after expanding', async () => {
        render(<FeatWrapper feat={createFeat()} />);
        clickHeader();
        expect(await screen.findByText(/Ability Score Increase:/)).toBeInTheDocument();
        expect(screen.getByText(/Dexterity \+1/)).toBeInTheDocument();
        expect(screen.getByText(/\(max 2\)/)).toBeInTheDocument();
    });

    it('renders tags after expanding', async () => {
        render(<FeatWrapper feat={createFeat()} />);
        clickHeader();
        expect(await screen.findByText('combat')).toBeInTheDocument();
        expect(screen.getByText('initiative')).toBeInTheDocument();
    });
});

describe('Feat2024 — card id', () => {
    // 2024 feats are keyed on the slugified name. The old code put the raw name on the card while
    // the page normalised `?index=` to hyphens, so a multi-word feat could never be deep-linked.
    // (slugify itself is covered in utils/slug.test.js; the lane's key space in
    // useSearchIndex.test.js / Feats.hiddenDeepLink.test.jsx.)
    it.each([
        ['Actor', 'actor'],
        ['Ability Score Improvement', 'ability-score-improvement'],
    ])('keys the card id on the slug of "%s", never the raw name', (name, slug) => {
        render(<Feat2024 feat={{ name, type: 'General Feat' }} expand={false} onExpand={() => {}} />);
        expect(document.getElementById(slug)).toBeInTheDocument();
        expect(document.getElementById(name)).toBeNull();
    });
});