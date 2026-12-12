import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSearchIndex } from '../../hooks/useSearchIndex';
import './CommandPalette.css';

/**
 * Global search / command palette (Plan 03, item 3). Opened with Cmd/Ctrl-K or
 * the navbar search button; searches across spells, monsters, magic items and
 * equipment and navigates to the selection. Mounted only while open so the
 * search index is built lazily. The hook caps the displayed slice at
 * MAX_RESULTS; when the true match count exceeds the slice, a footer surfaces
 * the truncation ("Showing 50 of 55 matches") instead of hiding it.
 *
 * On a COLD first open the lazy datasets stream in: while the hook reports
 * `isLoading` the list region shows a "Loading index..." affordance
 * (.command-palette-loading) instead of the partial index as final, and the
 * selection keys stay inert until the index resolves. Warm reopens resolve
 * from cache and never show it.
 *
 * When a lazy dataset's fetch FAILS, its entries drop out of the index and
 * the result set silently shrinks — a subtler "Some results are unavailable"
 * hint (.command-palette-error-hint) then joins the footer so the missing
 * data is never mistaken for absent content. The hint renders only once
 * loading settles (a failed dataset settles its loading flag — the
 * "never pin" contract), alongside the list, never instead of it. With a
 * zero-result query the hint STANDS ALONE: the "No matches" empty state is
 * suppressed under `hasError` (run-57 backlog), so the fetch failure — not
 * "the search found nothing" — is the only explanation on screen.
 *
 * Selection invariant: a highlighted (`.active`) item means Enter navigates to
 * it. No item is highlighted until the user interacts — arrow keys, hover, or
 * a non-whitespace character in the query — so Enter on an untouched palette
 * (empty or whitespace-only query) is inert, never an accidental navigation.
 */
function CommandPalette({ onClose }) {
    const [query, setQuery] = useState('');
    // null = no selection yet (nothing highlighted, Enter inert); arrows clamp
    // INTO the list from there (down: first result, up: clamped to first).
    const [activeIndex, setActiveIndex] = useState(null);
    const inputRef = useRef(null);
    const navigate = useNavigate();
    const { results, totalMatches, isLoading, hasError } = useSearchIndex(query);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const select = (entry) => {
        onClose();
        navigate(entry.path);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            onClose();
        } else if (isLoading && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
            // The lazy index is still streaming — the list is not final, so
            // selection keys stay inert: arrows can never latch onto a partial
            // result set and Enter can never navigate to one.
            e.preventDefault();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => Math.min((i ?? -1) + 1, results.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => Math.max((i ?? 0) - 1, 0));
        } else if (e.key === 'Enter' && activeIndex !== null && results[activeIndex]) {
            select(results[activeIndex]);
        }
    };

    return (
        <div className="command-palette-overlay" onClick={onClose}>
            <div
                className="command-palette"
                role="dialog"
                aria-modal="true"
                aria-label="Search"
                onClick={(e) => e.stopPropagation()}
            >
                <input
                    ref={inputRef}
                    className="command-palette-input form-control"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        // A real (non-whitespace) query keyboard-selects the
                        // top-ranked result; empty/whitespace-only clears the
                        // selection so Enter stays inert on the default list.
                        setActiveIndex(e.target.value.trim() === '' ? null : 0);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Search spells, monsters, items..."
                    aria-label="Search"
                />
                {isLoading ? (
                    <div className="command-palette-loading" role="status">
                        Loading index...
                    </div>
                ) : (
                    <>
                        <ul className="command-palette-list">
                            {results.map((entry, idx) => (
                                <li key={`${entry.type}-${entry.name}-${entry.path}`}>
                                    <button
                                        type="button"
                                        className={`command-palette-item${idx === activeIndex ? ' active' : ''}`}
                                        onClick={() => select(entry)}
                                        onMouseEnter={() => setActiveIndex(idx)}
                                    >
                                        <span className="command-palette-type">{entry.type}</span>
                                        <span className="command-palette-name">{entry.name}</span>
                                    </button>
                                </li>
                            ))}
                            {results.length === 0 && !hasError && (
                                <li className="command-palette-empty">No matches</li>
                            )}
                        </ul>
                        {totalMatches > results.length && (
                            <div className="command-palette-result-count">
                                Showing {results.length} of {totalMatches} matches
                            </div>
                        )}
                        {hasError && (
                            <div className="command-palette-error-hint" role="status">
                                Some results are unavailable
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

export default CommandPalette;