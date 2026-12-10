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
 */
function CommandPalette({ onClose }) {
    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const inputRef = useRef(null);
    const navigate = useNavigate();
    const { results, totalMatches } = useSearchIndex(query);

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
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => Math.min(i + 1, results.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter' && results[activeIndex]) {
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
                        setActiveIndex(0);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Search spells, monsters, items..."
                    aria-label="Search"
                />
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
                    {results.length === 0 && <li className="command-palette-empty">No matches</li>}
                </ul>
                {totalMatches > results.length && (
                    <div className="command-palette-result-count">
                        Showing {results.length} of {totalMatches} matches
                    </div>
                )}
            </div>
        </div>
    );
}

export default CommandPalette;