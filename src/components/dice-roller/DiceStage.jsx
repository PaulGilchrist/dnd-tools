import { useEffect, useRef, useState } from 'react';
import { useEscapeClose } from '../../hooks/useEscapeClose';
import { displayValueFor } from './diceUtils';
import { DiceScene } from './diceScene';

/**
 * Full-window transparent overlay that hosts the rolled die above page
 * content. The die stays until dismissed (click it, or press Enter/Space on
 * its hit-box); rolling a different die swaps it in place. The scene moves the
 * hit-box and result badge imperatively so the 60fps loop never re-renders
 * React.
 */
function DiceStage({ dieType, rollToken, soundAudio, onDismiss }) {
    const canvasRef = useRef(null);
    const hitRef = useRef(null);
    const badgeRef = useRef(null);
    const sceneRef = useRef(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    // A failed die-asset load leaves the error message on screen with no die to
    // click (the hit-box is never placed), so the error gets its own escape
    // hatch: a dismiss button in the message plus Escape, matching the
    // .cover-overlay consumers' keyboard close. Scoped to the error state — a
    // successfully rolled die is still dismissed by clicking it.
    useEscapeClose(Boolean(error), onDismiss);

    useEffect(() => {
        const scene = new DiceScene(canvasRef.current, hitRef.current, badgeRef.current, soundAudio);
        sceneRef.current = scene;
        // Fire-and-forget: the cues decode in the background while the GLB
        // models load; a cue that isn't ready when the roll starts stays quiet.
        soundAudio?.preload();
        return () => {
            scene.dispose();
            sceneRef.current = null;
        };
    }, [soundAudio]);

    useEffect(() => {
        const scene = sceneRef.current;
        if (!scene) {
            return undefined;
        }
        setResult(null);
        setError(null);
        scene.roll(dieType, {
            onResult: (value) => setResult({ type: dieType, value }),
            onError: (err) => setError(err.message || 'Could not load the die.'),
        });
        return undefined;
    }, [dieType, rollToken]);

    return (
        <div className="dice-stage no-print">
            <canvas ref={canvasRef} className="dice-canvas"></canvas>
            <button
                type="button"
                ref={hitRef}
                className="dice-hit"
                aria-label={`Dismiss the ${dieType}`}
                title="Dismiss die"
                onClick={onDismiss}
            ></button>
            <div
                ref={badgeRef}
                className={`dice-result${result && !error ? ' shown' : ''}`}
                aria-live="polite"
            >
                {result && !error
                    ? `${result.type}: ${displayValueFor(result.type, result.value)}`
                    : ''}
            </div>
            {error && (
                <div className="dice-stage-message">
                    <span>{error}</span>
                    <button
                        type="button"
                        className="dice-stage-message-close"
                        aria-label="Dismiss"
                        title="Dismiss"
                        onClick={onDismiss}
                    >
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                </div>
            )}
        </div>
    );
}

export default DiceStage;