// Web Audio playback for the DiceRoller: a throw clip when the die leaves the
// tray, randomized clacks while it tumbles, a thud at the first landing and a
// soft click as it settles face-up. One instance lives for the app lifetime
// (owned by DiceRoller) so the AudioContext is created once — never per roll —
// which also keeps the first roll's click available for the autoplay policy.
// Every path degrades to silence on failure: audio must never break a roll.
import { getBaseUrl } from '../../data/dataService.js';

// Kenney "Casino Audio" pack (kenney.nl, CC0 — credit not mandatory):
// die-throw-2, chips-collide-1..3 and chip-lay-1..2. Peak-normalized to
// ~-1.5 dB, leading silence trimmed, MP3 128 kbps (Safari has no Ogg Vorbis).
const SOUND_DIR = 'audio/dice/';

// Cue → source files. Clacks carry three variants so the tumble never sounds
// machine-gunned; the other cues have one each.
const CUES = {
    throw: ['throw.mp3'],
    clack: ['clack-1.mp3', 'clack-2.mp3', 'clack-3.mp3'],
    thud: ['thud.mp3'],
    settle: ['settle.mp3'],
};

// Per-cue mix. The landing thud is the loudest cue (it marks the landing),
// the settle click the softest. Rate/gain jitter varies every playback so
// repeated rolls don't sound identical.
const MIX = {
    throw: { gain: 0.9, rateJitter: 0.08 },
    clack: { gain: 0.7, rateJitter: 0.14 },
    thud: { gain: 1.0, rateJitter: 0.06 },
    settle: { gain: 0.5, rateJitter: 0.05 },
};
const GAIN_JITTER = 0.08;

export function soundUrl(file) {
    return `${getBaseUrl()}${SOUND_DIR}${file}`;
}

export class DiceAudio {
    constructor() {
        this.enabled = true;
        this._context = null;
        this._contextBlocked = false;
        // cue → array of decoded AudioBuffers (null slot = not loaded/failed)
        this._buffers = new Map();
        this._loadPromise = null;
    }

    setEnabled(enabled) {
        this.enabled = Boolean(enabled);
    }

    // Fetch + decode every cue once. Per-file failures leave that cue silent;
    // the promise itself never rejects. Safe to call repeatedly (cached).
    preload() {
        if (!this._loadPromise) {
            const jobs = [];
            for (const [cue, files] of Object.entries(CUES)) {
                const slots = files.map(() => null);
                this._buffers.set(cue, slots);
                files.forEach((file, i) => {
                    jobs.push(this._load(file).then((buffer) => {
                        slots[i] = buffer;
                    }));
                });
            }
            this._loadPromise = Promise.all(jobs);
        }
        return this._loadPromise;
    }

    async _load(file) {
        try {
            const context = this._ensureContext();
            if (!context) {
                return null;
            }
            const response = await fetch(soundUrl(file));
            if (!response.ok) {
                throw new Error(`dice sound fetch failed (${response.status})`);
            }
            return await context.decodeAudioData(await response.arrayBuffer());
        } catch {
            // A missing or undecodable cue degrades to silence, never a broken
            // roll. (Older Safari's callback-only decodeAudioData resolves to
            // undefined here — same silent outcome.)
            return null;
        }
    }

    // Lazily create the AudioContext; returns null when the environment blocks
    // Web Audio so every caller can no-op. resume() is fire-and-forget: sound
    // scheduled while the context is still suspended simply doesn't play.
    _ensureContext() {
        if (this._contextBlocked) {
            return null;
        }
        if (!this._context) {
            const AudioCtor = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtor) {
                this._contextBlocked = true;
                return null;
            }
            try {
                this._context = new AudioCtor();
            } catch {
                this._contextBlocked = true;
                return null;
            }
        }
        if (this._context.state === 'suspended') {
            this._context.resume().catch(() => {});
        }
        return this._context;
    }

    _play(cue) {
        if (!this.enabled) {
            return;
        }
        const slots = this._buffers.get(cue);
        if (!slots || slots.length === 0) {
            return;
        }
        const buffer = slots[Math.floor(Math.random() * slots.length)];
        // Not loaded yet (or failed to decode) — stay silent rather than block
        // the animation on audio.
        if (!buffer) {
            return;
        }
        const context = this._ensureContext();
        if (!context) {
            return;
        }
        const mix = MIX[cue];
        try {
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.playbackRate.value = 1 + (Math.random() * 2 - 1) * mix.rateJitter;
            const gainNode = context.createGain();
            gainNode.gain.value = mix.gain * (1 + (Math.random() * 2 - 1) * GAIN_JITTER);
            source.connect(gainNode);
            gainNode.connect(context.destination);
            source.start();
        } catch {
            // A playback glitch must not break the roll.
        }
    }

    playThrow() { this._play('throw'); }

    playClack() { this._play('clack'); }

    playImpact() { this._play('thud'); }

    playSettle() { this._play('settle'); }
}