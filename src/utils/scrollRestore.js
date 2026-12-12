// Restore a scroll position after a document-swap event momentarily shrinks
// the page: the keyed ErrorBoundaryCatcher remount (rule-version toggle)
// replaces the tall roster with a small fallback/loading document, and the
// browser clamps scrollY toward 0 before the new roster re-mounts (run-34 QA
// — the reading position was lost on every toggle). The poll mirrors the
// deep-link scroll pattern's poll-to-stability (docs/test-setup-playbook.md):
// wait until the document height stops changing, restore, then require a
// further grace window of stability before declaring the landing final — a
// roster that mounts LATE (false stability during the loading phase) resets
// the counters and re-triggers the settle-and-restore cycle. When the new
// roster is genuinely shorter, the browser clamps the restored position to
// the new document's maxScrollY (scrollHeight - innerHeight). The restore
// itself is an instant jump (`behavior: 'instant'`): by the time it fires the
// document has already swapped, and Bootstrap's root `scroll-behavior: smooth`
// would otherwise animate a ~1.5–2s glide through unrelated content (run-35
// QA) — reading as navigation rather than restoration. The deep-link landing
// path (src/data/utils.js `scrollIntoView`) keeps smooth behavior: that one
// IS a navigation.

const DEFAULTS = {
    pollMs: 150,     // interval between document-height reads
    stableReads: 3,  // consecutive equal-height reads before restoring
    confirmReads: 6, // further equal-height reads after restoring before done
    maxPolls: 60,    // hard cap (~9s) — best-effort restore at the deadline
};

/**
 * Restore `targetY` once the document height settles.
 *
 * @param {number} targetY - the scroll position to restore (browser-clamped)
 * @param {Object} [overrides] - timing overrides (see DEFAULTS); tests tune these
 * @returns {() => void} cancel - stops polling (idempotent, safe after completion)
 */
export function restoreScrollAfterSettle(targetY, overrides = {}) {
    const {
        pollMs,
        stableReads: stableRequired,
        confirmReads: confirmRequired,
        maxPolls,
    } = { ...DEFAULTS, ...overrides };

    let cancelled = false;
    let timerId = null;
    let polls = 0;
    let lastHeight = -1;
    let stableReads = 0;
    let restored = false;

    const finish = () => {
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
    };

    const tick = () => {
        if (cancelled) {
            return;
        }
        polls += 1;

        const height = document.documentElement.scrollHeight;
        if (height !== lastHeight) {
            // The document moved: re-settle, and re-restore — the height may
            // have grown AFTER a restore landed on a false-stable doc.
            stableReads = 0;
            restored = false;
        }
        lastHeight = height;
        stableReads += 1;

        if (polls >= maxPolls) {
            if (!restored) {
                window.scrollTo({ top: targetY, behavior: 'instant' });
            }
            finish();
            return;
        }
        if (!restored) {
            if (stableReads >= stableRequired) {
                window.scrollTo({ top: targetY, behavior: 'instant' });
                restored = true;
            }
        } else if (stableReads >= stableRequired + confirmRequired) {
            finish();
            return;
        }

        timerId = setTimeout(tick, pollMs);
    };

    timerId = setTimeout(tick, pollMs);

    return () => {
        cancelled = true;
        finish();
    };
}