import { lazy, Suspense, useEffect, useState } from 'react';
import { DIE_TYPES } from './diceUtils';
import { DiceAudio } from './diceAudio';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';
import './DiceRoller.css';

// three.js + the GLB models only load on the first roll, so the bar itself
// stays cheap on every page.
const DiceStage = lazy(() => import('./DiceStage'));

// Line-art silhouettes (Font Awesome only ships d6/d20 dice shapes).
const DIE_SVG = {
    d4: <polygon points="12,3.5 21,19.5 3,19.5" />,
    d6: <rect x="4.5" y="4.5" width="15" height="15" rx="2" />,
    d8: <polygon points="12,3 21,12 12,21 3,12" />,
    d10: <polygon points="12,2.5 20,9 17,20.5 7,20.5 4,9" />,
    d12: <polygon points="12,2.5 21,9.2 17.6,20 6.4,20 3,9.2" />,
    d20: (
        <>
            <polygon points="12,2.5 20.5,7.4 20.5,16.6 12,21.5 3.5,16.6 3.5,7.4" />
            <polygon points="12,7 17,16 7,16" />
        </>
    ),
};

/**
 * Always-visible die tray (bottom-left, like dndbeyond's tray). Clicking a
 * die type rolls it over whatever page content is loaded; the rolled die
 * stays until dismissed.
 */
function DiceRoller() {
    const [activeDie, setActiveDie] = useState(null);
    // One audio instance for the app lifetime: the AudioContext is created
    // once (the first roll's click satisfies the autoplay policy) and the
    // sound toggle just flips its enabled flag.
    const [audio] = useState(() => new DiceAudio());
    const [soundOn, setSoundOn] = useState(() =>
        getLocalStorageItem(LOCAL_STORAGE_KEYS.DICE_SOUND_ENABLED) !== false
    );

    useEffect(() => {
        audio.setEnabled(soundOn);
    }, [audio, soundOn]);

    const toggleSound = () => {
        const next = !soundOn;
        setSoundOn(next);
        setLocalStorageItem(LOCAL_STORAGE_KEYS.DICE_SOUND_ENABLED, next);
    };

    return (
        <>
            <div className="dice-roller no-print" role="group" aria-label="Roll dice">
                {DIE_TYPES.map(({ type }) => {
                    const active = activeDie?.type === type;
                    return (
                        <button
                            key={type}
                            type="button"
                            className={`dice-roll-btn${active ? ' active' : ''}`}
                            aria-pressed={active}
                            aria-label={`Roll a ${type}`}
                            title={`Roll a ${type}`}
                            onClick={() => setActiveDie({ type, token: Date.now() })}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                                {DIE_SVG[type]}
                            </svg>
                            <span aria-hidden="true">{type}</span>
                        </button>
                    );
                })}
                <button
                    type="button"
                    className="dice-sound-btn"
                    aria-pressed={soundOn}
                    aria-label="Dice sounds"
                    title="Dice sounds"
                    onClick={toggleSound}
                >
                    <i className={`fa-solid ${soundOn ? 'fa-volume-high' : 'fa-volume-xmark'}`} aria-hidden="true"></i>
                </button>
            </div>
            {activeDie && (
                <Suspense fallback={null}>
                    <DiceStage
                        dieType={activeDie.type}
                        rollToken={activeDie.token}
                        soundAudio={audio}
                        onDismiss={() => setActiveDie(null)}
                    />
                </Suspense>
            )}
        </>
    );
}

export default DiceRoller;