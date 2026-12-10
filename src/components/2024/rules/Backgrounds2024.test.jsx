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

    it('shows loading state when data is loading', () => {
        use2024Backgrounds.mockReturnValue({ 
            data: null, 
            loading: true 
        });
        
        renderWithRouter(<Backgrounds2024 />);
        expect(screen.getByText('Loading backgrounds...')).toBeInTheDocument();
    });

    it('renders page header with title', () => {
        use2024Backgrounds.mockReturnValue({ 
            data: [], 
            loading: false 
        });
        
        renderWithRouter(<Backgrounds2024 />);
        expect(screen.getByText('Backgrounds')).toBeInTheDocument();
    });

    it('renders page description', () => {
        use2024Backgrounds.mockReturnValue({ 
            data: [], 
            loading: false 
        });
        
        renderWithRouter(<Backgrounds2024 />);
        expect(screen.getByText(/A background represents the character's origins/)).toBeInTheDocument();
    });

    it('renders background list when data loads', () => {
        const backgroundsData = [
            { index: 'acolyte', name: 'Acolyte', description: '<p>Description 1</p>', ability_scores: 'Wisdom', feat: 'Magic Initiate', skill_proficiencies: 'Insight, Religion', tool_proficiency: 'None', equipment: 'None' },
            { index: 'criminal', name: 'Criminal', description: '<p>Description 2</p>', ability_scores: 'Dexterity', feat: 'Skilled', skill_proficiencies: 'Deception, Stealth', tool_proficiency: 'Thieves tools', equipment: 'None' },
        ];
        
        use2024Backgrounds.mockReturnValue({ 
            data: backgroundsData, 
            loading: false 
        });
        
        renderWithRouter(<Backgrounds2024 />);
        expect(screen.getByText('Acolyte')).toBeInTheDocument();
        expect(screen.getByText('Criminal')).toBeInTheDocument();
    });

    it('expands background card on click', () => {
        const backgroundsData = [
            { index: 'acolyte', name: 'Acolyte', description: '<p>Description 1</p>', ability_scores: 'Wisdom', feat: 'Magic Initiate', skill_proficiencies: 'Insight, Religion', tool_proficiency: 'None', equipment: 'None' },
        ];
        
        use2024Backgrounds.mockReturnValue({ 
            data: backgroundsData, 
            loading: false 
        });
        
        renderWithRouter(<Backgrounds2024 />);
        const cardHeader = screen.getByText('Acolyte').closest('.card-header');
        act(() => {
            cardHeader.click();
        });
        expect(screen.getByText('Ability Scores')).toBeInTheDocument();
        expect(screen.getByText('Feat')).toBeInTheDocument();
    });

    it('shows background details when expanded', () => {
        const backgroundsData = [
            { index: 'acolyte', name: 'Acolyte', description: '<p>You performed sacred rites.</p>', ability_scores: 'Wisdom', feat: 'Magic Initiate', skill_proficiencies: 'Insight, Religion', tool_proficiency: 'None', equipment: 'None' },
        ];
        
        use2024Backgrounds.mockReturnValue({ 
            data: backgroundsData, 
            loading: false 
        });
        
        renderWithRouter(<Backgrounds2024 />);
        const cardHeader = screen.getByText('Acolyte').closest('.card-header');
        act(() => {
            cardHeader.click();
        });
        expect(screen.getByText(/You performed sacred rites/)).toBeInTheDocument();
        expect(screen.getByText(/Ability Scores/)).toBeInTheDocument();
        expect(screen.getByText(/Wisdom/)).toBeInTheDocument();
        expect(screen.getByText(/Magic Initiate/)).toBeInTheDocument();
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
