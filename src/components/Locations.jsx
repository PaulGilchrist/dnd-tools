
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLocations } from '../data/dataService.js';
import { scrollIntoView } from '../data/utils';
import { useEscapeClose } from '../hooks/useEscapeClose';
import { renderHtmlContent } from '../utils/htmlUtils';
import StateMessage from './common/StateMessage';
import './Locations.css';
import './common/Cover.css';

function Locations() {
    const [image, setImage] = useState('');
    const [searchParams, setSearchParams] = useSearchParams();

    // Escape closes the map overlay (backlog 2026-12-10 close-UX item); the
    // listener only lives while an image is shown. Shared with click-to-close.
    const closeImageOverlay = () => setImage('');
    useEscapeClose(image !== '', closeImageOverlay);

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

    const showImage = (locationIndex) => {
        // Show full-screen image when clicking the Image button
        const location = locationsData.find(loc => loc.index === locationIndex);
        if (location && location.image) {
            setImage(`${import.meta.env.BASE_URL}images/${location.image}`);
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
            {image && (
                <div className="cover-overlay no-print" onClick={() => setImage('')}>
                    {image && (
                        <img src={image} alt="Location map" />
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
                        <div 
                            className={`card outer w-100 ${shownCard === location.index ? 'active' : ''}`} 
                            id={location.index}
                        >
                            <div 
                                className="card-header clickable" 
                                id={`${location.index}-header`}
                                onClick={() => expandCard(location.index)}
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
                                                        showImage(location.index);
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
