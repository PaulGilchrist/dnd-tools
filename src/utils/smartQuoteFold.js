// Shared smart-quote fold for text search. macOS/iOS "smart punctuation"
// auto-substitutes a curly apostrophe (U+2019 — or a left single quote
// U+2018 in some locales/IME paths) where a typist means the straight ASCII
// apostrophe (U+0027), while the app's data is 100% straight (census: zero
// non-ASCII name chars across all scanned datasets). Without folding, a
// curly-apostrophe query like "Arcanist's Magic Aura" (typed on a phone)
// false-negatives the straight-apostrophe data name — a zero-result path for
// apostrophe-bearing names ("Thieves' Tools", "Melf's Acid Arrow").
//
// The fold is a 1:1 character substitution, so it never shifts offsets:
// callers may slice/snippet from folded text and still align with the
// original. It is applied to the MATCHING sides (query and/or indexed data)
// by each matcher, so a curly<->straight mismatch on EITHER side can never
// produce a false negative. Double smart quotes (U+201C/U+201D) are out of
// scope — no dataset or query path exercises them.

/** Curly single quotes (U+2018 left, U+2019 right/apostrophe) → straight U+0027. */
const SMART_SINGLE_QUOTES = /[\u2018\u2019]/g;

/**
 * Fold smart/curly single quotes to their straight ASCII apostrophe form.
 * Straight-apostrophe text passes through unchanged (identity), so folding
 * BOTH sides of a match is always safe.
 * @param {string} text - raw query, name, or description text
 * @returns {string} text with U+2018/U+2019 replaced by U+0027
 */
export function foldSmartQuotes(text) {
    return text.replace(SMART_SINGLE_QUOTES, "'");
}