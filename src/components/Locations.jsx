
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLocations } from '../data/dataService.js';
import { scrollIntoView } from '../data/utils';
import { cardToggleProps } from '../utils/cardToggleProps';
import { useEscapeClose } from '../hooks/useEscapeClose';
import { useOverlayDialog } from '../hooks/useOverlayDialog';
import { renderHtmlContent } from '../utils/htmlUtils';
import StateMessage from './common/StateMessage';
import './Locations.css';
import './common/Cover.css';

function Locations() {
    // { src, name } while open, null when closed — the name feeds the dialog's aria-label.
    const [overlayImage, setOverlayImage] = useState(null);
    // Image-load failure fallbacks (2026-12-12 QA backlog run 41, mirroring
    // MonsterStats' onError treatment): `failedMapSrc` drops the print-only
    // map whose source failed (src-keyed so sibling cards keep their own
    // maps — one card expands at a time), and `overlayFailed` swaps the
    // full-screen overlay's img for an explicit message so a failed map
    // never shows a silent broken-image icon. showImage resets the overlay
    // signal, so every open gets a fresh load attempt.
    const [failedMapSrc, setFailedMapSrc] = useState('');
    const [overlayFailed, setOverlayFailed] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();

    // Escape closes the map overlay (backlog 2026-12-10 close-UX item); the
    // listener only lives while an image is shown. Shared with click-to-close.
    const closeImageOverlay = () => setOverlayImage(null);
    // Dialog contract + focus management (run-48 backlog) wraps the close:
    // dialog semantics, focus-into on open, Tab trap, focus return on dismiss.
    const overlay = useOverlayDialog(overlayImage !== null, closeImageOverlay);
    useEscapeClose(overlayImage !== null, overlay.dismiss);

    // Derive shownCard from URL params (normalize spaces to hyphens to match card indices)
    const shownCard = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Fetch data
    const { data: locationsData, loading, error, retry } = useLocations();

    const expandCard = (index) => {
        if (shownCard === index) {
            // Close the card
            setSearchParams({});
        } else {
            // Open the card
            setSearchParams({ index });
        }
    };

    // Single src derivation for the location map — shared by the
    // full-screen overlay and the print-only img in the card body.
    const locationMapSrc = (loc) => `${import.meta.env.BASE_URL}images/${loc.image}`;

    const showImage = (locationIndex, event) => {
        // Show full-screen image when clicking the Image button
        const location = locationsData.find(loc => loc.index === locationIndex);
        if (location && location.image) {
            // Fresh overlay attempt per open (a previous failure must not
            // pre-blank a map that may load now).
            setOverlayFailed(false);
            overlay.rememberOpener(event);
            setOverlayImage({ src: locationMapSrc(location), name: location.name });
        }
    };

    if (loading) {
        return <div className="list"><div>Loading locations...</div></div>;
    }

    // A failed data fetch is NOT a silent empty list — distinct error state +
    // retry action (same pattern as the filter lanes; the deferred remainder
    // of bug-data-fetch-failure-silent-empty-state). This lane previously
    // CRASHED on a failed fetch (locationsData.map on null -> ErrorBoundary);
    // the early return replaces that.
    if (error) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load locations" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retry}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    return (
        <>
            {overlayImage && (
                <div className="cover-overlay no-print" {...overlay.dialogProps} aria-label={overlayImage.name} onClick={overlay.dismiss}>
                    {/* Close button — the overlay's only focusable: focus lands
                        here on open, Tab wraps inside around it, clicks bubble to dismiss. */}
                    <button type="button" className="cover-overlay-close" aria-label="Close">
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                    {/* Failed map loads render an explicit error instead of a
                        silent broken-image icon (backlog run 41 — the
                        MonsterStats onError pattern, message-in-overlay
                        variant); the overlay surface keeps click/Escape-close. */}
                    {overlayFailed ? (
                        <StateMessage
                            type="error"
                            title="Map unavailable"
                            message="The location map image could not be loaded."
                        />
                    ) : (
                        <img
                            src={overlayImage.src}
                            alt="Location map"
                            onError={() => setOverlayFailed(true)}
                        />
                    )}
                </div>
            )}
            
            <div className="list">
                {/* Lane page heading — the rules-lane .page-header +
                    h1.card-title pattern (Conditions.jsx): the lane's
                    print/PDF title (print.css hides the navbar) and its
                    on-screen top anchor. */}
                <div className="page-header">
                    <h1 className="card-title">Locations</h1>
                </div>
                {locationsData.map((location) => (
                    /* No id here: the inner card carries id={location.index};
                       duplicating it on the wrapper is invalid HTML
                       (d83b305 pattern). */
                    <div key={location.index}>
                        {/* Scroll anchor - must be in document flow */}
                        <div
                            id={`scroll-anchor-${location.index}`}
                            className="locations-scroll-anchor"
                        ></div>
                        {/* location-card: lane-scoped identity class — the
                            @media print break-inside exception in
                            Locations.css targets `.location-card.active`. */}
                        <div
                            className={`card outer w-100 location-card ${shownCard === location.index ? 'active' : ''}`}
                            id={location.index}
                        >
                            {/* Shared keyboard-toggle contract (cardToggleProps) —
                                whole-header variant, built per card inside the map. */}
                            <div
                                className="card-header clickable"
                                id={`${location.index}-header`}
                                {...cardToggleProps(shownCard === location.index, () => expandCard(location.index))}
                            >
                                <div>
                                    <div className="card-title">{location.name}</div>
                                    <i>{location.type}</i><br />
                                </div>
                            </div>
                            
                            {shownCard === location.index && (
                                <div className="card-body" id={`${location.index}-body`}>
                                    <div className="location-stats">
                                        <div>
                                            {/* no stats */}
                                        </div>
                                        <div>
                                            {location.image && (
                                                <button 
                                                    type="button" 
                                                    className="btn btn-primary" 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        showImage(location.index, e);
                                                    }}
                                                >
                                                    Image
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div dangerouslySetInnerHTML={renderHtmlContent(location.description)}></div>
                                    <br />
                                    {location.book && `(${location.book} page ${location.page})`}
                                    {/* Print-only map (2026-12-11 QA backlog): the
                                        full-screen overlay is no-print on both
                                        consumers, so a printed handout carried text
                                        only. This img is hidden on screen
                                        (.location-print-map in Locations.css) and
                                        revealed by print.css's body .force-print
                                        rule; the scoped caps keep the card sane
                                        under break-inside: avoid. */}
                                    {location.image && failedMapSrc !== locationMapSrc(location) && (
                                        <img
                                            className="location-print-map force-print"
                                            src={locationMapSrc(location)}
                                            alt={`${location.name} map`}
                                            onError={() => setFailedMapSrc(locationMapSrc(location))}
                                        />
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

export default Locations;
