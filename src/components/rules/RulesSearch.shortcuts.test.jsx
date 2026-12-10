import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import RulesSearch from './RulesSearch';

// Regression tests for the focus-gated shortcuts bug:
// ↑↓ / Alt+J/K / Escape were inert while the autoFocus-ed search input had
// focus (the handler early-returned for ANY focused INPUT/TEXTAREA/SELECT),
// and the nav-button tooltips advertised keys ("Alt+Up"/"Alt+Down") that were
// never implemented. See .opencode/plans/resolved/bug-rules-shortcuts-focus-gated.md

const mockRules = [
    {
        index: 'movement',
        name: 'Movement',
        description: 'Your speed determines how far you can move.',
        subsections: [
            {
                index: 'special-types-of-movement',
                name: 'Special Types of Movement',
                description: 'Burrowing, climbing, and swimming speeds.'
            },
            {
                index: 'visible-forces',
                name: 'Visible and Invisible Forces',
                description: 'You can see nothing in total darkness.'
            }
        ]
    },
    {
        index: 'flying-movement',
        name: 'Flying Movement',
        description: 'A flying creature flies through the air using its fly speed.'
    }
];

// "movement" matches 3 items: movement, special-types-of-movement, flying-movement
const QUERY = 'movement';

// Sticky-header-aware scroll math: elementTop + pageYOffset - 61 (navbar) - header.offsetHeight.
// Match nav targets the highlighted <mark> when one renders — stub its geometry
// too (defaults to the element's top, keeping the element-top landing assertion).
const stubGeometry = (elementId, { elementTop = 500, headerHeight = 128, markTop = elementTop } = {}) => {
    const element = document.getElementById(elementId);
    element.getBoundingClientRect = () => ({
        top: elementTop,
        bottom: elementTop + 100,
        left: 0,
        right: 900,
        width: 900,
        height: 100,
        x: 0,
        y: elementTop
    });
    const mark = element.querySelector('mark.search-highlight');
    if (mark) {
        mark.getBoundingClientRect = () => ({
            top: markTop,
            bottom: markTop + 16,
            left: 0,
            right: 60,
            width: 60,
            height: 16,
            x: 0,
            y: markTop
        });
    }
    const header = document.querySelector('.rules-search-container');
    Object.defineProperty(header, 'offsetHeight', { value: headerHeight, configurable: true });
};

// Deep-link scrolls are covered in RulesSearch.test.jsx; here we just neutralize
// requestAnimationFrame (jsdom's real one would fire outside act())
describe('RulesSearch keyboard shortcuts (focus-gated regression)', () => {
    beforeEach(() => {
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const renderRulesSearch = () =>
        render(
            <MemoryRouter initialEntries={['/rules/general']}>
                <Routes>
                    <Route
                        path="/rules/general"
                        element={<RulesSearch rules={mockRules} ruleVersion="5e" />}
                    />
                </Routes>
            </MemoryRouter>
        );

    // Type the query and focus the input, mirroring the real primary flow
    // (the input is autoFocus-ed and the user is typing in it)
    const searchAndFocus = () => {
        renderRulesSearch();
        const input = screen.getByPlaceholderText('Search all rules...');
        fireEvent.change(input, { target: { value: QUERY } });
        input.focus();
        return input;
    };

    const counterText = () =>
        document.querySelector('.match-count-display').textContent.trim();

    describe('navigation while the search input is focused', () => {
        it('ArrowDown steps to the next match even while the input is focused', () => {
            const input = searchAndFocus();
            expect(counterText()).toBe('1 / 3');

            stubGeometry('special-types-of-movement');
            fireEvent.keyDown(input, { key: 'ArrowDown' });

            expect(counterText()).toBe('2 / 3');
            // 500 (element doc top) - 61 (navbar) - 128 (sticky header)
            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });

        it('ArrowUp steps to the previous match (wrapping to the end)', () => {
            const input = searchAndFocus();
            expect(counterText()).toBe('1 / 3');

            stubGeometry('flying-movement');
            fireEvent.keyDown(input, { key: 'ArrowUp' });

            expect(counterText()).toBe('3 / 3');
        });

        it('Alt+J steps to the next match while focused and is preventDefault-ed', () => {
            const input = searchAndFocus();

            stubGeometry('special-types-of-movement');
            const event = fireEvent.keyDown(input, { key: 'j', code: 'KeyJ', altKey: true });

            // fireEvent returns false when preventDefault was called — this is
            // what stops the keystroke from typing a stray "j" into the query
            expect(event).toBe(false);
            expect(counterText()).toBe('2 / 3');
            expect(input.value).toBe(QUERY);
        });

        it('Alt+K steps to the previous match while focused', () => {
            const input = searchAndFocus();

            stubGeometry('special-types-of-movement');
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            expect(counterText()).toBe('2 / 3');

            fireEvent.keyDown(input, { key: 'k', code: 'KeyK', altKey: true });
            expect(counterText()).toBe('1 / 3');
        });

        it('handles the macOS dead-key form of Alt+J (key "∆", code KeyJ)', () => {
            const input = searchAndFocus();

            stubGeometry('special-types-of-movement');
            // On macOS Option+J delivers key '∆' with code 'KeyJ' — matching on
            // e.code alone must still navigate (and preventDefault the stray char)
            const event = fireEvent.keyDown(input, { key: '∆', code: 'KeyJ', altKey: true });

            expect(event).toBe(false);
            expect(counterText()).toBe('2 / 3');
        });
    });

    describe('Escape while the search input is focused', () => {
        it('clears the query and blurs the input', () => {
            const input = searchAndFocus();
            expect(input.value).toBe(QUERY);

            fireEvent.keyDown(input, { key: 'Escape' });

            expect(input.value).toBe('');
            expect(document.activeElement).not.toBe(input);
        });
    });

    describe('shortcuts do not steal keys from other focused fields', () => {
        it('ArrowDown in a foreign input leaves the match counter alone', () => {
            searchAndFocus();

            // Stand-in for another lane's input (e.g. the command palette)
            const foreignInput = document.createElement('input');
            document.body.appendChild(foreignInput);
            foreignInput.focus();

            fireEvent.keyDown(foreignInput, { key: 'ArrowDown' });

            expect(counterText()).toBe('1 / 3');
        });

        it('Escape in a foreign input does not clear the rules query', () => {
            searchAndFocus();

            const foreignInput = document.createElement('input');
            document.body.appendChild(foreignInput);
            foreignInput.focus();

            fireEvent.keyDown(foreignInput, { key: 'Escape' });

            expect(screen.getByPlaceholderText('Search all rules...').value).toBe(QUERY);
        });
    });

    describe('unfocused behavior is preserved', () => {
        it('ArrowDown navigates when no field is focused', () => {
            renderRulesSearch();
            const input = screen.getByPlaceholderText('Search all rules...');
            fireEvent.change(input, { target: { value: QUERY } });
            // Nothing focused (target is window, not a field)

            stubGeometry('special-types-of-movement');
            fireEvent.keyDown(window, { key: 'ArrowDown' });

            expect(counterText()).toBe('2 / 3');
        });
    });

    describe('nav-button tooltips name the real keys', () => {
        it('▲/▼ titles advertise ArrowUp/ArrowDown + Alt+K/Alt+J, not Alt+Up/Alt+Down', () => {
            renderRulesSearch();
            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: QUERY }
            });

            const buttons = document.querySelectorAll('.rules-navigation button');
            expect(buttons[0].title).toBe('Previous match (ArrowUp / Alt+K)');
            expect(buttons[1].title).toBe('Next match (ArrowDown / Alt+J)');
            expect(buttons[0].title).not.toContain('Alt+Up');
            expect(buttons[1].title).not.toContain('Alt+Down');
        });
    });
});