// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { foldSmartQuotes } from './smartQuoteFold';

// Direct unit checks of the shared smart-quote fold. The matcher-side
// behavior (curly query vs straight data) is locked per surface in
// useSearchIndex.test.js (palette) and ruleSearchUtils.test.js (rules
// search) — no duplication here.

describe('foldSmartQuotes', () => {
    it('folds the curly apostrophe (U+2019) to the straight ASCII apostrophe', () => {
        // The macOS/iOS smart-punctuation form of the real data name.
        expect(foldSmartQuotes('Arcanist\u2019s Magic Aura')).toBe("Arcanist's Magic Aura");
    });

    it('folds the left single quote (U+2018) too — some locales/IME paths emit it', () => {
        expect(foldSmartQuotes('\u2018Twas the night')).toBe("'Twas the night");
    });

    it('folds every occurrence, not just the first', () => {
        expect(foldSmartQuotes('\u2019twice \u2019more')).toBe("'twice 'more");
    });

    it('passes straight-apostrophe and quote-free text through unchanged (identity)', () => {
        // The data census is 100% straight — folding the data side is a
        // no-op, which is why folding BOTH sides is always safe.
        expect(foldSmartQuotes("Thieves' Tools")).toBe("Thieves' Tools");
        expect(foldSmartQuotes('Fireball')).toBe('Fireball');
        expect(foldSmartQuotes('')).toBe('');
    });

    it('leaves double smart quotes untouched (out of scope — no dataset or query path exercises them)', () => {
        expect(foldSmartQuotes('\u201chello\u201d')).toBe('\u201chello\u201d');
    });

    it('is a 1:1 character substitution — length and offsets are preserved', () => {
        const curly = 'Melf\u2019s Acid Arrow';
        const folded = foldSmartQuotes(curly);
        expect(folded).toHaveLength(curly.length);
        // The folded apostrophe sits at the same offset as the curly one.
        expect(folded.indexOf("'")).toBe(curly.indexOf('\u2019'));
    });
});