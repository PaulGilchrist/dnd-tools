// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StrictMode } from 'react';
import { render, renderHook, act } from '@testing-library/react';
import { RuleVersionProvider, useRuleVersion } from './RuleVersionContext';
import { LOCAL_STORAGE_KEYS } from '../utils/localStorage';

// No vi.mock here: the real utils/localStorage module works under jsdom (see
// docs/test-setup-playbook.md), and the provider only uses the RAW-string
// get/set helpers — asserting against real localStorage is stronger than a
// mock and keeps the key strings honest.

// Dispatch a storage event the way another tab's localStorage write would.
const dispatchStorageEvent = (key, newValue) => {
    act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
    });
};

// Narrow a console.warn spy to the unsupported-version read-guard warns —
// the only warns the provider's boot path emits.
const ruleVersionWarns = (warnSpy) =>
    warnSpy.mock.calls.filter(
        ([msg]) => typeof msg === 'string' && msg.includes(LOCAL_STORAGE_KEYS.RULE_VERSION)
    );

describe('RuleVersionContext', () => {
    beforeEach(() => {
        // jsdom's in-memory localStorage persists across tests in a file;
        // reset only the key this suite touches.
        localStorage.removeItem(LOCAL_STORAGE_KEYS.RULE_VERSION);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('RuleVersionProvider', () => {
        it('provides default rule version of 5e', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            expect(result.current.ruleVersion).toBe('5e');
        });

        it('loads rule version from localStorage', () => {
            localStorage.setItem(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');

            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            expect(result.current.ruleVersion).toBe('2024');
        });

        it('falls back to the default when localStorage holds an unsupported version', () => {
            // run1#103: the lazy initializer must gate the stored value through
            // the same SUPPORTED_RULE_VERSIONS check as the storage listener —
            // garbage in localStorage (manual edit, an older app build) would
            // otherwise become the initial ruleVersion and make useVersionedData
            // throw it into the ErrorBoundary.
            // 2026-12-13 QA backlog: the fallback also WARNS now (read-guard
            // family — names the key and the rejected value) and still never
            // rewrites the key on boot. The warn suite below pins the message
            // shape, the firing count, and the silent paths.
            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
            localStorage.setItem(LOCAL_STORAGE_KEYS.RULE_VERSION, 'banana');
            // Spy installed AFTER the seed write — it records boot-time writes
            // only (the no-write contract below).
            const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            // Strongest observable form: the invalid value never surfaces —
            // the provider adopts the same safe default a missing key gets.
            expect(result.current.ruleVersion).toBe('5e');
            // One warn per initializer read (this harness has no StrictMode),
            // naming BOTH the key and the rejected value.
            const warns = ruleVersionWarns(warnSpy);
            expect(warns).toHaveLength(1);
            expect(warns[0][0]).toContain('banana');
            // No-write contract: the corrupt key persists until the next real
            // toggle writes through (run-68-verified) — boot never repairs it.
            expect(setItemSpy).not.toHaveBeenCalled();
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBe('banana');
        });

        it('updates rule version and saves to localStorage', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            // act()-wrapped: React 19 does not flush updates outside act
            // synchronously (the pre-existing HEAD version of this test was
            // red for exactly this reason — see the repo's act() convention
            // in the hooks tests).
            act(() => {
                result.current.setRuleVersion('2024');
            });

            expect(result.current.ruleVersion).toBe('2024');
            // RAW string, never JSON (playbook pitfall: JSON.parse('5e') throws)
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBe('2024');
        });
    });

    // Unsupported stored ruleVersion — read-guard warn (2026-12-13 QA
    // backlog). The lazy initializer used to fall back SILENTLY: a user
    // expecting 2024 got 5e on every reload with no signal. The warn mirrors
    // utils/localStorage.js's guarded paths (names the key AND the rejected
    // value). FIRING MODEL: per initializer read — NOT a once-per-document
    // module guard — so a StrictMode double-render doubles it in dev, the
    // documented convention for the read-guard family (playbook: "ONCE PER
    // READ ... expected"). The storage listener is deliberately UNTOUCHED:
    // its garbage-newValue ignore stays silent (run-68 contract).
    describe('unsupported stored version warn', () => {
        it.each(['bogus-version', '42', '2024 '])(
            'warns naming the key and the rejected value for the run-68 corpus value %j, falls back to 5e, and never rewrites the key',
            (stored) => {
                const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
                localStorage.setItem(LOCAL_STORAGE_KEYS.RULE_VERSION, stored);
                // Spy installed AFTER the seed write — it records boot-time
                // writes only (the no-write contract below).
                const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

                const { result } = renderHook(() => useRuleVersion(), {
                    wrapper: RuleVersionProvider,
                });

                expect(result.current.ruleVersion).toBe('5e');
                const warns = ruleVersionWarns(warnSpy);
                expect(warns).toHaveLength(1);
                expect(warns[0][0]).toContain(stored);
                // No-write contract: the corrupt key persists untouched until
                // the next real toggle writes through — boot never repairs it.
                expect(setItemSpy).not.toHaveBeenCalled();
                expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBe(stored);
            }
        );

        it('fires per initializer read: a StrictMode double-render warns twice (not a module guard)', () => {
            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
            localStorage.setItem(LOCAL_STORAGE_KEYS.RULE_VERSION, 'bogus-version');

            render(
                <StrictMode>
                    <RuleVersionProvider>
                        <div />
                    </RuleVersionProvider>
                </StrictMode>
            );

            // The locked-in firing model: React's StrictMode double-invokes
            // the useState initializer in dev, so the warn doubles — a
            // once-per-document module guard would record exactly 1 here.
            expect(ruleVersionWarns(warnSpy)).toHaveLength(2);
        });

        it.each(['5e', '2024'])('stays silent for the healthy stored value %s', (stored) => {
            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
            localStorage.setItem(LOCAL_STORAGE_KEYS.RULE_VERSION, stored);

            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            expect(result.current.ruleVersion).toBe(stored);
            expect(warnSpy).not.toHaveBeenCalled();
        });

        it('stays silent when the key is absent (the default, not a corruption)', () => {
            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            expect(result.current.ruleVersion).toBe('5e');
            expect(warnSpy).not.toHaveBeenCalled();
        });

        it('stays silent on the synthetic storage-event garbage path (listener untouched)', () => {
            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, 'banana');

            // The adoption listener keeps its run-68 silent-ignore contract —
            // the new warn belongs to the boot initializer only.
            expect(result.current.ruleVersion).toBe('5e');
            expect(warnSpy).not.toHaveBeenCalled();
        });
    });

    describe('useRuleVersion', () => {
        it('throws error when used outside provider', () => {
            // Suppress console.error for this test
            const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

            expect(() => {
                renderHook(() => useRuleVersion());
            }).toThrow();

            consoleSpy.mockRestore();
        });
    });

    describe('cross-tab storage sync (ruleVersion only)', () => {
        it('adopts a valid ruleVersion written by another tab, live, without re-writing it', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            expect(result.current.ruleVersion).toBe('5e');

            // The receiving tab must ADOPT, never persist: storage events fire
            // only in OTHER tabs, so writing here would amplify every change
            // and risk a feedback loop.
            const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');

            expect(result.current.ruleVersion).toBe('2024');
            expect(setItemSpy).not.toHaveBeenCalled();
            // Nothing was persisted back — storage still holds whatever the
            // writing tab put there (nothing, in this synthetic event).
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBeNull();
        });

        it('ignores out-of-scope storage events (other keys, invalid values, removal)', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            // Bookmarks / filters / known lists stay last-writer-wins: the
            // listener must be a no-op for them (owner-approved scope).
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.SPELL_FILTER, JSON.stringify({ name: 'fire' }));
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.SPELLS_BOOKMARKED, JSON.stringify(['fire-bolt']));
            // A garbage value would throw useVersionedData; removeItem()/clear()
            // deliver newValue === null. Both stay no-ops.
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, 'banana');
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, null);

            expect(result.current.ruleVersion).toBe('5e');
        });

        it('removes the storage listener on unmount (no listener leak)', () => {
            const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

            const { unmount } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            unmount();

            expect(removeEventListenerSpy).toHaveBeenCalledWith('storage', expect.any(Function));
        });
    });

    // Transient version-switch signal (2026-12-13 QA backlog — the spells
    // fresh-filter hint's trigger). The provider sits ABOVE the keyed
    // ErrorBoundaryCatcher, so the contract the remounted lane depends on is:
    // the render carrying the NEW version also carries { from, to, via } (the
    // lane reads it during its render), a same-version click records NOTHING,
    // and the signal itself never touches storage (in-memory only — a reload
    // never re-fires the hint). `via` tags the initiation path — 'nav' for
    // this tab's own setter, 'storage' for the cross-tab adoption listener —
    // and the hint's gating keys on it (filterFreshStartHint.js).
    describe('version-switch signal', () => {
        function VersionSwitchProbe({ observed }) {
            const { ruleVersion, versionSwitch, setRuleVersion } = useRuleVersion();
            observed.push({ ruleVersion, versionSwitch, setRuleVersion });
            return null;
        }

        const renderProbe = () => {
            const observed = [];
            render(
                <RuleVersionProvider>
                    <VersionSwitchProbe observed={observed} />
                </RuleVersionProvider>
            );
            return observed;
        };
        const lastOf = (observed) => observed[observed.length - 1];

        it('starts null and records { from, to, via: "nav" } in the same render as the new version', () => {
            const observed = renderProbe();
            expect(lastOf(observed).ruleVersion).toBe('5e');
            expect(lastOf(observed).versionSwitch).toBeNull();

            act(() => {
                lastOf(observed).setRuleVersion('2024');
            });

            // The remounted-lane contract: exactly the render that shows the
            // new version carries the signal the lane reads at mount.
            const switched = observed.find(
                (entry) => entry.ruleVersion === '2024' && entry.versionSwitch !== null
            );
            expect(switched).toBeDefined();
            expect(switched.versionSwitch).toEqual({ from: '5e', to: '2024', via: 'nav' });
            // The signal is transient UI state: the ONLY persisted key is the
            // setter's raw ruleVersion string — no signal key ever appears.
            expect(Object.keys(localStorage)).toEqual([LOCAL_STORAGE_KEYS.RULE_VERSION]);
        });

        it('records no signal for a same-version click (no remount, nothing dropped)', () => {
            const observed = renderProbe();

            act(() => {
                lastOf(observed).setRuleVersion('5e');
            });

            expect(observed.every((entry) => entry.versionSwitch === null)).toBe(true);
        });

        it('records the signal on the cross-tab storage-event adoption path too, tagged via: "storage"', () => {
            const observed = renderProbe();

            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');

            const switched = observed.find(
                (entry) => entry.ruleVersion === '2024' && entry.versionSwitch !== null
            );
            expect(switched).toBeDefined();
            // The tag is the hint's adoption discriminator: the spells lane's
            // decision skips the key-presence re-fire gate for 'storage'
            // (filterFreshStartHint.js) — a nav switch keeps it.
            expect(switched.versionSwitch).toEqual({ from: '5e', to: '2024', via: 'storage' });
        });
    });

    describe('version-toggle scroll restoration (run-34 QA)', () => {
        // The keyed ErrorBoundaryCatcher remount shrinks the document and the
        // browser clamps scrollY toward 0 (run-34 QA — the reading position
        // was lost on every toggle). The provider captures window.scrollY at
        // toggle time and restores it after the new document settles
        // (src/utils/scrollRestore.js). jsdom has no layout: stub scrollY /
        // scrollHeight / scrollTo the same way scrollRestore.test.js does.
        // Default poll timing: restore at ~450ms, done at ~1350ms.
        const SETTLE_WAIT_MS = 2000;

        let originalScrollTo;
        let scrollY;

        beforeEach(() => {
            originalScrollTo = window.scrollTo;
            vi.useFakeTimers();
            scrollY = 0;
            Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
            Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 });
            Object.defineProperty(document.documentElement, 'scrollHeight', {
                configurable: true,
                get: () => 30000,
            });
            window.scrollTo = vi.fn(({ top }) => {
                const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
                scrollY = Math.min(top, maxScroll);
            });
            // The jsdom URL persists across tests in a file (playbook pitfall)
            // — the deep-link skip reads window.location.search, so reset it.
            history.replaceState(null, '', '/spells');
        });

        afterEach(() => {
            window.scrollTo = originalScrollTo;
            scrollY = 0;
            vi.useRealTimers();
            history.replaceState(null, '', '/spells');
        });

        it('restores the captured scroll position after a nav toggle', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            scrollY = 5000;

            act(() => {
                result.current.setRuleVersion('2024');
            });
            vi.advanceTimersByTime(SETTLE_WAIT_MS);

            // The toggle contract itself is unchanged (existing suite above).
            expect(result.current.ruleVersion).toBe('2024');
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBe('2024');
            expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 5000, behavior: 'instant' });
            expect(scrollY).toBe(5000);
        });

        it('restores on the cross-tab storage-event path too, without re-persisting', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            scrollY = 3200;

            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');
            vi.advanceTimersByTime(SETTLE_WAIT_MS);

            expect(result.current.ruleVersion).toBe('2024');
            expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 3200, behavior: 'instant' });
            // (Non-persistence on adoption is pinned by the cross-tab suite above.)
        });

        it('does not restore when the toggle happened at the top of the page', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            scrollY = 0;

            act(() => {
                result.current.setRuleVersion('2024');
            });
            vi.advanceTimersByTime(SETTLE_WAIT_MS);

            expect(window.scrollTo).not.toHaveBeenCalled();
        });

        it('leaves the landing to the lane deep-link effect when ?index= is present', () => {
            history.replaceState(null, '', '/spells?index=fire-bolt');
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            scrollY = 5000;

            act(() => {
                result.current.setRuleVersion('2024');
            });
            vi.advanceTimersByTime(SETTLE_WAIT_MS);

            // Deep-link precedence: the lane's scroll effect owns the landing.
            expect(result.current.ruleVersion).toBe('2024');
            expect(window.scrollTo).not.toHaveBeenCalled();
        });

        it('does not restore on the initial mount with a stored version', () => {
            localStorage.setItem(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');
            scrollY = 5000;

            renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            vi.advanceTimersByTime(SETTLE_WAIT_MS);

            expect(window.scrollTo).not.toHaveBeenCalled();
        });
    });
});