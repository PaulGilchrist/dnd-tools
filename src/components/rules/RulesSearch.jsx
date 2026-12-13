import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { flattenRules, findRuleMatches } from './ruleSearchUtils';
import RuleSearchItem from './RuleSearchItem';
import { scrollBehavior } from '../../utils/scrollBehavior';
import './RulesSearch.css';

// Scroll an element into view, positioned just below the sticky search header
function scrollElementIntoView(element) {
    if (!element) return;

    // Get the sticky header height
    const header = document.querySelector('.rules-search-container');
    const headerHeight = header ? header.offsetHeight : 80;

    // Calculate the element's position relative to the document
    const elementTop = element.getBoundingClientRect().top + window.pageYOffset;

    // Calculate the target scroll position
    // We want the element to appear just below the sticky header
    // The sticky header is at 61px from top (accounting for fixed NavTop)
    // and is headerHeight tall, so the element must clear 61 + headerHeight
    const targetScroll = elementTop - 61 - headerHeight;

    // Scroll to the target position
    window.scrollTo({
        top: Math.max(0, targetScroll),
        behavior: scrollBehavior()
    });
}

// Scroll the rule with the given index into view, below the sticky search header
function scrollToRuleElement(ruleIndex) {
    // Scroll to the element with the rule index
    scrollElementIntoView(document.getElementById(ruleIndex));
}

function RulesSearch({ rules, ruleVersion }) {
    const navigate = useNavigate();
    const [searchText, setSearchText] = useState('');
    // Single trimmed source of truth for the query: findRuleMatches trims
    // internally, so a whitespace-only query expresses no query — both
    // zero-match feedback gates key on the trimmed value, never the raw text.
    const trimmedSearch = searchText.trim();
    const containerRef = useRef(null);
    const inputRef = useRef(null);

    // Derive the linked rule from URL params (normalize spaces to hyphens to match rule indices)
    const [searchParams] = useSearchParams();
    const shownRule = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    // Get flattened rules - memoized to prevent infinite loop
    const flatRules = useMemo(() => flattenRules(rules || [], ruleVersion), [rules, ruleVersion]);

    // Matches derived SYNCHRONOUSLY during render: RuleSearchItem's highlights
    // come from the searchText prop, so effect-updated state lagged the fresh
    // marks by one render — the first keystroke from a zero-match query painted
    // ONE frame where "No matches" coexisted with them (2026-12-13 backlog,
    // rAF-sampler proof t=555→576). findRuleMatches dedupes: an item matching
    // by both name and description counts once, so the counter and ▲▼ nav
    // never double-stop on one element.
    const matches = useMemo(() => findRuleMatches(flatRules, searchText), [flatRules, searchText]);
    const [highlightIndex, setHighlightIndex] = useState(-1);
    // Render-phase reset (React's "adjusting state when state changes" pattern,
    // as in Spells.jsx): a new matches identity re-seeds the counter DURING the
    // render that changed it, so no committed frame shows a stale "0 / N".
    const [prevMatches, setPrevMatches] = useState(matches);
    if (matches !== prevMatches) {
        setPrevMatches(matches);
        setHighlightIndex(matches.length > 0 ? 0 : -1);
    }

    // Scroll to match
    const scrollToMatch = useCallback((index) => {
        if (index < 0 || index >= matches.length) return;

        const match = matches[index];
        if (!match) return;

        // Target the highlighted match text, not the section's top: sections can
        // be very tall and the mark can sit hundreds of pixels below the fold,
        // so scrolling to the section top would leave the actual match off-screen.
        // Falls back to the element top when no mark rendered (findRuleMatches
        // searches tag-stripped text while the highlighter works on raw HTML).
        const element = document.getElementById(match.ruleIndex);
        scrollElementIntoView(element?.querySelector('mark.search-highlight') || element);
    }, [matches]);

    // Deep link / click-to-anchor: scroll to the rule named by ?index=
    // Runs on cold load and whenever handleRuleClick changes the param
    useEffect(() => {
        if (shownRule) {
            requestAnimationFrame(() => scrollToRuleElement(shownRule));
        }
    }, [shownRule]);

    // Removed auto-scroll on every keystroke - only scroll when user explicitly navigates

    // Navigate to next/previous match
    const navigateToMatch = useCallback((direction) => {
        if (matches.length === 0) return;
        
        let newIndex = highlightIndex + direction;
        if (newIndex < 0) newIndex = matches.length - 1;
        if (newIndex >= matches.length) newIndex = 0;
        
        setHighlightIndex(newIndex);
        scrollToMatch(newIndex);
    }, [highlightIndex, matches.length, scrollToMatch]);

    // Handle keyboard navigation.
    // The shortcuts work while the search input is focused (it is autoFocus-ed
    // and single-line, so ArrowUp/Down have no native meaning worth preserving)
    // and while no field is focused at all. Keystrokes aimed at OTHER fields
    // (e.g. the command palette input) are left untouched. preventDefault also
    // stops Alt+J/Alt+K from typing a stray character into the query — on macOS
    // Option+J produces the dead-key '∆', so match on e.code as well as e.key.
    useEffect(() => {
        const handleKeyDown = (e) => {
            const target = e.target;
            const isOtherField = target && (target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT');
            if (isOtherField && target !== inputRef.current) {
                return;
            }

            if (e.key === 'ArrowDown' || (e.altKey && (e.key === 'j' || e.code === 'KeyJ'))) {
                e.preventDefault();
                navigateToMatch(1);
            } else if (e.key === 'ArrowUp' || (e.altKey && (e.key === 'k' || e.code === 'KeyK'))) {
                e.preventDefault();
                navigateToMatch(-1);
            } else if (e.key === 'Escape') {
                // Clear search
                setSearchText('');
                if (target === inputRef.current && inputRef.current) {
                    inputRef.current.blur();
                }
            }
        }; 
        
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [navigateToMatch]);

    // Handle rule click to navigate
    const handleRuleClick = (ruleIndex) => {
        navigate(`/rules/general?index=${ruleIndex}`);
    };

    if (!rules || rules.length === 0) {
        return <div className="list"><div>No rules found.</div></div>;
    }

    return (
        <div className="rules-search-wrapper">
            <div className="rules-search-container no-print">
                <div className="search-input-wrapper">
                    <input
                        type="text"
                        ref={inputRef}
                        className="form-control rules-search-input"
                        placeholder="Search all rules..."
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        autoFocus
                    />
                </div>
                
                {/* Navigation Buttons - inside sticky container */}
                {matches.length > 0 && (
                    <div className="rules-navigation">
                        <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => navigateToMatch(-1)}
                            title="Previous match (ArrowUp / Alt+K)"
                        >
                            ▲
                        </button>
                        <span className="match-count-display">
                            {highlightIndex + 1} / {matches.length}
                        </span>
                        <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => navigateToMatch(1)}
                            title="Next match (ArrowDown / Alt+J)"
                        >
                            ▼
                        </button>
                    </div>
                )}

                {/* Zero-match feedback in the sticky bar — the command palette's
                    "No matches" empty-state copy, so a non-empty query that
                    matches nothing is visibly distinguished from "search not
                    working". Gated on the TRIMMED query: empty and whitespace-
                    only queries stay silent (findRuleMatches trims too). */}
                {trimmedSearch !== '' && matches.length === 0 && (
                    <div className="rules-search-no-matches" role="status">No matches</div>
                )}
            </div>
            
            {/* Rules List - Flat Flow */}
            <div className="rules-flow-container" ref={containerRef}>
                {flatRules.map((item, idx) => {
                    const isHighlighted = matches.some(m => m.index === idx);
                    return (
                        <RuleSearchItem
                            key={`${item.type}-${item.index}`}
                            item={item}
                            isHighlighted={isHighlighted}
                            searchText={searchText}
                            onRuleClick={handleRuleClick}
                        />
                    );
                })}
            </div>
            
            {/* Bottom empty state for a genuine zero-match query — gated on the
                TRIMMED query like the sticky-bar indicator, so whitespace-only
                queries (which express no query) stay silent lane-wide. */}
            {matches.length === 0 && trimmedSearch !== '' && (
                <div className="empty-search-results">
                    <p>No rules found matching &quot;{searchText}&quot;</p>
                </div>
            )}
        </div>
    );
}

export default RulesSearch;