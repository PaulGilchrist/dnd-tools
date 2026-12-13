// @maintained-by-ai 2026-12-12
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { DiceAudio, soundUrl } from './diceAudio';

// The real Web Audio stack needs a browser; jsdom has no AudioContext. These
// mocks record every node they hand out so tests can assert the playback
// wiring (start calls, rate/gain jitter bounds) and the decode pipeline.
// Follows the repo's window.X = mock convention (see scrollBehavior.test.js).
const contexts = [];

class MockAudioContext {
    constructor() {
        contexts.push(this);
        this.state = 'running';
        this.destination = {};
        this.sources = [];
        this.gains = [];
        this.resumeCount = 0;
    }

    resume() {
        this.resumeCount += 1;
        this.state = 'running';
        return Promise.resolve();
    }

    createBufferSource() {
        const source = {
            buffer: null,
            playbackRate: { value: 1 },
            connects: [],
            startCount: 0,
            connect: (node) => source.connects.push(node),
            start: () => { source.startCount += 1; },
        };
        this.sources.push(source);
        return source;
    }

    createGain() {
        const gainNode = {
            gain: { value: 1 },
            connects: [],
            connect: (node) => gainNode.connects.push(node),
        };
        this.gains.push(gainNode);
        return gainNode;
    }

    // Tags the decoded buffer with the bytes it was handed so tests can trace
    // which file produced which cue.
    decodeAudioData(data) {
        if (MockAudioContext.decodeFails) {
            return Promise.reject(new Error('decode failed'));
        }
        return Promise.resolve({ source: data });
    }
}
MockAudioContext.decodeFails = false;

const defaultFetch = (url) => Promise.resolve({
    ok: true,
    arrayBuffer: () => Promise.resolve(url),
});

let fetchSpy;

beforeEach(() => {
    contexts.length = 0;
    MockAudioContext.decodeFails = false;
    fetchSpy = vi.fn(defaultFetch);
    window.AudioContext = MockAudioContext;
    window.fetch = fetchSpy;
});

afterEach(() => {
    delete window.AudioContext;
    delete window.fetch;
});

describe('DiceAudio — preload', () => {
    it('fetches every cue file exactly once, then caches', async () => {
        const audio = new DiceAudio();
        await audio.preload();
        const urls = fetchSpy.mock.calls.map(([url]) => url);
        // Exact multiset match: every cue file fetched, no duplicates, no extras.
        const expected = ['throw.mp3', 'thud.mp3', 'settle.mp3',
            'clack-1.mp3', 'clack-2.mp3', 'clack-3.mp3'].map(soundUrl);
        expect([...urls].sort()).toEqual([...expected].sort());
        // A second preload is a no-op — the promise is cached.
        await audio.preload();
        expect(fetchSpy).toHaveBeenCalledTimes(6);
    });

    it('never rejects when a cue fails to load (offline or HTTP error)', async () => {
        fetchSpy.mockImplementation(() => Promise.reject(new Error('offline')));
        await expect(new DiceAudio().preload()).resolves.toBeDefined();

        fetchSpy.mockImplementation(() => Promise.resolve({
            ok: false,
            status: 404,
            arrayBuffer: () => Promise.resolve('not found'),
        }));
        await expect(new DiceAudio().preload()).resolves.toBeDefined();
    });
});

describe('DiceAudio — playback', () => {
    it('plays the throw cue through a jittered source → gain → destination chain', async () => {
        const audio = new DiceAudio();
        await audio.preload();
        audio.playThrow();

        const context = contexts[0];
        expect(context.sources).toHaveLength(1);
        const source = context.sources[0];
        expect(source.startCount).toBe(1);
        expect(source.buffer.source).toBe(soundUrl('throw.mp3'));
        expect(source.connects[0]).toBe(context.gains[0]);
        expect(context.gains[0].connects[0]).toBe(context.destination);
        // Throw mix: gain 0.9 ± 8%, rate 1 ± 0.08.
        expect(source.playbackRate.value).toBeGreaterThanOrEqual(1 - 0.08);
        expect(source.playbackRate.value).toBeLessThanOrEqual(1 + 0.08);
        expect(context.gains[0].gain.value).toBeGreaterThanOrEqual(0.9 * (1 - 0.08));
        expect(context.gains[0].gain.value).toBeLessThanOrEqual(0.9 * (1 + 0.08));
    });

    it('maps each cue to its file (clack picks one of the three variants)', async () => {
        const audio = new DiceAudio();
        await audio.preload();

        audio.playImpact();
        audio.playSettle();
        audio.playClack();
        audio.playClack();

        const played = contexts[0].sources.map((s) => s.buffer.source);
        expect(played[0]).toBe(soundUrl('thud.mp3'));
        expect(played[1]).toBe(soundUrl('settle.mp3'));
        for (const url of played.slice(2)) {
            expect(url).toMatch(/clack-[123]\.mp3$/);
        }
    });

    it('stays completely silent when disabled', async () => {
        const audio = new DiceAudio();
        await audio.preload();
        audio.setEnabled(false);
        audio.playThrow();
        audio.playClack();
        audio.playImpact();
        audio.playSettle();
        // No source is created while disabled, even with buffers loaded.
        expect(contexts).toHaveLength(1); // from preload's decode only
        expect(contexts[0].sources).toHaveLength(0);
    });

    it('stays silent when a cue failed to decode', async () => {
        MockAudioContext.decodeFails = true;
        const audio = new DiceAudio();
        // The decode rejection is absorbed by preload…
        await expect(audio.preload()).resolves.toBeDefined();
        // …and the undecodable cue plays nothing instead of throwing.
        expect(() => audio.playThrow()).not.toThrow();
        expect(contexts[0].sources).toHaveLength(0);
    });

    it.each([
        ['AudioContext is missing', () => { delete window.AudioContext; }],
        ['AudioContext construction throws', () => {
            window.AudioContext = function BlockedContext() {
                throw new Error('blocked by the browser');
            };
        }],
    ])('stays silent when Web Audio is unavailable because %s', (_label, block) => {
        block();
        return (async () => {
            const audio = new DiceAudio();
            // Without a context there is nothing to decode with — no fetches.
            await audio.preload();
            expect(fetchSpy).not.toHaveBeenCalled();
            expect(() => audio.playThrow()).not.toThrow();
        })();
    });

    it('resumes a suspended context before playing', async () => {
        const audio = new DiceAudio();
        await audio.preload();
        audio.playThrow();
        const context = contexts[0];
        expect(context.resumeCount).toBe(0); // created running — no resume needed

        context.state = 'suspended';
        audio.playThrow();
        expect(context.resumeCount).toBe(1);
    });
});