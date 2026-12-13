// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Backgrounds2024 from './Backgrounds2024';
import { scrollIntoView } from '../../../data/utils';

vi.mock('../../../data/dataService', () => ({
    use2024Backgrounds: vi.fn(),
}));

vi.mock('../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// The page renders Only2024ContentNotice, which reads the rule version from context.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

import { use2024Backgrounds } from '../../../data/dataService';

// Records every location.search the router lands on so URL round-trip assertions read the actual
// param the page wrote (Races.deepLink.test.jsx pattern).
const recordedSearches = [];
function SearchProbe() {
    const { search } = useLocation();
    useEffect(() => { recordedSearches.push(search); }, [search]);
    return null;
}

describe('Backgrounds2024', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockRuleVersionState.ruleVersion = '5e';
        recordedSearches.length = 0;
    });

    const renderWithRouter = (component, path = '/') =>
        render(<MemoryRouter initialEntries={[path]}>{component}<SearchProbe /></MemoryRouter>);

    it('renders the page header, description, and one card per background', () => {
        use2024Backgrounds.mockReturnValue({
            data: [
                { index: 'acolyte', name: 'Acolyte' },
                { index: 'criminal', name: 'Criminal' },
            ],
            loading: false
        });

        renderWithRouter(<Backgrounds2024 />);

        expect(screen.getByRole('heading', { name: 'Backgrounds' })).toBeInTheDocument();
        expect(screen.getByText(/A background represents the character's origins/)).toBeInTheDocument();
        expect(screen.getByText('Acolyte')).toBeInTheDocument();
        expect(screen.getByText('Criminal')).toBeInTheDocument();
    });

    it('expands a card on click to reveal description and ability/feat details', () => {
        use2024Backgrounds.mockReturnValue({
            data: [{
                index: 'acolyte',
                name: 'Acolyte',
                description: 'You performed sacred rites.',
                ability_scores: 'Wisdom',
                feat: 'Magic Initiate',
            }],
            loading: false
        });

        renderWithRouter(<Backgrounds2024 />);

        // Collapsed by default — the details belong to the expanded state only.
        expect(screen.queryByText(/Ability Scores/)).not.toBeInTheDocument();

        act(() => {
            screen.getByText('Acolyte').closest('.card-header').click();
        });

        expect(screen.getByText(/You performed sacred rites/)).toBeInTheDocument();
        expect(screen.getByText(/Ability Scores/)).toBeInTheDocument();
        expect(screen.getByText(/Wisdom/)).toBeInTheDocument();
        expect(screen.getByText(/Feat/)).toBeInTheDocument();
        expect(screen.getByText(/Magic Initiate/)).toBeInTheDocument();
    });

    it('renders feature and source lines when present and omits labels for absent fields', () => {
        use2024Backgrounds.mockReturnValue({
            data: [{
                index: 'acolyte',
                name: 'Acolyte',
                description: 'You performed sacred rites.',
                ability_scores: 'Wisdom',
                features: [{ name: 'Downtime', description: 'You can research lore.' }],
                book: "Player's Handbook",
                page: 13,
            }],
            loading: false
        });

        renderWithRouter(<Backgrounds2024 />);

        act(() => {
            screen.getByText('Acolyte').closest('.card-header').click();
        });

        // Present optional fields render, with the source line's book + page composition.
        expect(screen.getByText('Feature')).toBeInTheDocument();
        expect(screen.getByText(/Downtime/)).toBeInTheDocument();
        expect(screen.getByText(/Player's Handbook \(page 13\)/)).toBeInTheDocument();

        // Absent optional fields render NO label at all (BackgroundLine regression: the old
        // markup printed empty "<b>Tool Proficiency</b>: {undefined}" lines on every card).
        expect(screen.queryByText('Feat')).not.toBeInTheDocument();
        expect(screen.queryByText('Tool Proficiencies')).not.toBeInTheDocument();
        expect(screen.queryByText('Equipment')).not.toBeInTheDocument();
    });

    // --- Deep-link parity (?index= read + expand→URL write), mirroring Races.deepLink.test.jsx ---

    it('expands and scrolls to the card for a ?index= deep link on cold load', () => {
        use2024Backgrounds.mockReturnValue({
            data: [{ index: 'acolyte', name: 'Acolyte', description: '<p>Sacred rites.</p>', ability_scores: 'Wisdom' }],
            loading: false
        });

        renderWithRouter(<Backgrounds2024 />, '/2024/rules/backgrounds?index=acolyte');

        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe('acolyte');
        expect(scrollIntoView).toHaveBeenCalledWith('acolyte');
    });

    it('writes ?index= to the URL when a card is expanded', () => {
        use2024Backgrounds.mockReturnValue({
            data: [{ index: 'acolyte', name: 'Acolyte', description: '<p>Sacred rites.</p>', ability_scores: 'Wisdom' }],
            loading: false
        });

        renderWithRouter(<Backgrounds2024 />, '/2024/rules/backgrounds');
        const cardHeader = screen.getByText('Acolyte').closest('.card-header');
        act(() => {
            cardHeader.click();
        });
        expect(recordedSearches[recordedSearches.length - 1]).toBe('?index=acolyte');
        expect(scrollIntoView).toHaveBeenCalledWith('acolyte');
    });

    it('clears ?index= when the expanded card is collapsed', () => {
        use2024Backgrounds.mockReturnValue({
            data: [{ index: 'acolyte', name: 'Acolyte', description: '<p>Sacred rites.</p>', ability_scores: 'Wisdom' }],
            loading: false
        });

        renderWithRouter(<Backgrounds2024 />, '/2024/rules/backgrounds?index=acolyte');
        expect(document.querySelector('.card.active').id).toBe('acolyte');
        const cardHeader = screen.getByText('Acolyte').closest('.card-header');
        act(() => {
            cardHeader.click();
        });
        expect(recordedSearches[recordedSearches.length - 1]).toBe('');
        expect(document.querySelector('.card.active')).toBeNull();
    });

    it('does not expand or scroll for a ?index= that matches no background', () => {
        use2024Backgrounds.mockReturnValue({
            data: [{ index: 'acolyte', name: 'Acolyte', description: '<p>Sacred rites.</p>', ability_scores: 'Wisdom' }],
            loading: false
        });

        renderWithRouter(<Backgrounds2024 />, '/2024/rules/backgrounds?index=nonexistent');

        expect(document.querySelector('.card.active')).toBeNull();
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});