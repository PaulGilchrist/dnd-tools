import { useEffect, useRef, useState } from 'react';
import { displayValueFor } from './diceUtils';
import { DiceScene } from './diceScene';

/**
 * Full-window transparent overlay that hosts the rolled die above page
 * content. The die stays until dismissed (click it, or press Enter/Space on
 * its hit-box); rolling a different die swaps it in place. The scene moves the
 * hit-box and result badge imperatively so the 60fps loop never re-renders
 * React.
 */
function DiceStage({ dieType, rollToken, onDismiss }) {
    const canvasRef = useRef(null);
    const hitRef = useRef(null);
    const badgeRef = useRef(null);
    const sceneRef = useRef(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        const scene = new DiceScene(canvasRef.current, hitRef.current, badgeRef.current);
        sceneRef.current = scene;
        // Debug handle for QA of the roll animation/orientation. Keep until the
        // orientation bug is confirmed fixed, then remove.
        window.__diceScene = scene;
        return () => {
            scene.dispose();
            sceneRef.current = null;
        };
    }, []);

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
            {error && <div className="dice-stage-message">{error}</div>}
        </div>
    );
}

export default DiceStage;