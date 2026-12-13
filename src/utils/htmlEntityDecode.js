// Shared HTML entity decode for text search. rules.json descriptions carry
// entity-encoded prose (census: &#39; ×367 — "can&#39;t" ×43, "don&#39;t"
// ×22 — &quot; ×66). The DOM decodes those entities at render time, so the
// user always SEES "can't", while the search matcher compared the raw
// encoded text and false-negatived a literal-punctuation query (the
// 2026-12-13 entity-decode backlog item).
//
// Two exports, one entity domain:
// - decodeHtmlEntities: the full backlog class (&#39;/&quot;/&amp;/&lt;/&gt;)
//   for MATCHING-side text (tag-stripped descriptions, name/description
//   gate checks) — pure string comparison, never re-inserted as HTML.
// - decodeHtmlEntitiesForRender: the display-safe subset (&#39;/&quot;/&amp;)
//   for the HIGHLIGHT path, whose output re-enters the HTML pipeline
//   (DOMPurify). Decoded &lt;/&gt; would become bare </>, which DOMPurify
//   could treat as markup; the subset cannot emit them. (&lt;/&gt; census in
//   rules.json is 0. The decoded ' " & render identically to their encoded
//   forms, so the render path is visually identical either way.)
//
// Both are single-pass (regex alternation + replacer — replacement text is
// never rescanned), so they never double-decode: "&amp;lt;" decodes to the
// literal characters "&lt;" and stops there, matching the browser's own
// one-decode rendering. &nbsp; is deliberately NOT decoded — NBSP→space
// normalization is a separate concern (backlog scope note, 2026-12-13).

/** Entity → character map for the full backlog class. */
const ENTITIES = {
    '&#39;': "'",
    '&quot;': '"',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>'
};

/** Full backlog entity class — matching side only (see header). */
const ENTITY_PATTERN = /&#39;|&quot;|&amp;|&lt;|&gt;/g;

/** Display-safe subset — can never emit bare < or > (see header). */
const RENDER_SAFE_PATTERN = /&#39;|&quot;|&amp;/g;

/**
 * Decode the full backlog entity class (&#39;/&quot;/&amp;/&lt;/&gt;) to the
 * plain characters the user sees rendered. For MATCHING-side text only —
 * never feed the output back into an HTML pipeline (use
 * decodeHtmlEntitiesForRender there). Entity-free text passes through
 * unchanged (identity), so decoding both sides of a match is always safe.
 * @param {string} text - raw query-side name or tag-stripped description text
 * @returns {string} text with the five entity classes decoded, single-pass
 */
export function decodeHtmlEntities(text) {
    return text.replace(ENTITY_PATTERN, (entity) => ENTITIES[entity]);
}

/**
 * Decode only the display-safe classes (&#39;/&quot;/&amp;) — the subset the
 * HIGHLIGHT path may use, because its output re-enters the HTML pipeline
 * (DOMPurify) and a decoded &lt;/&gt; could be treated as markup. The
 * decoded characters render identically to their encoded forms.
 * @param {string} text - raw HTML text destined for rendering
 * @returns {string} text with the display-safe classes decoded, single-pass
 */
export function decodeHtmlEntitiesForRender(text) {
    return text.replace(RENDER_SAFE_PATTERN, (entity) => ENTITIES[entity]);
}
