// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import FilterFreshStartNotice from './FilterFreshStartNotice';
import { FILTER_FRESH_START_DISMISS_MS } from './filterFreshStartHint';

// Presentational-half contract: the notice renders the version-aware sentence
// for a decided `fromVersion`, stays absent for null, auto-dismisses on the
// exported timer, and writes NO storage. The GATING decision (which toggles
// qualify) is unit-locked in filterFreshStartHint.test.js and the lane
// wiring in Spells.test.jsx — no context mock needed here.

// The exact rendered sentence — locked verbatim so the version-aware wording
// (incoming version named as fresh, outgoing named as saved-and-returning,
// never a deletion claim) cannot drift silently.
const hintFor = (incoming, outgoing) =>
  `Spell filters start fresh for ${incoming} — your ${outgoing} filters are saved and return when you switch back.`;

describe('FilterFreshStartNotice', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the version-aware hint for a decided flip (incoming named fresh, outgoing named saved)', () => {
    render(<FilterFreshStartNotice fromVersion="5e" ruleVersion="2024" />);

    const hint = screen.getByTestId('filter-fresh-start-notice');
    expect(hint).toHaveTextContent(hintFor('2024', '5e'));
    // role=status matches the sibling lane notices (probes must discriminate
    // by text, never by status-role queries — playbook collision pitfall).
    expect(hint).toHaveAttribute('role', 'status');
  });

  it('mirrors the direction: flipping to 5e names 5e fresh and 2024 saved', () => {
    render(<FilterFreshStartNotice fromVersion="2024" ruleVersion="5e" />);

    expect(screen.getByTestId('filter-fresh-start-notice')).toHaveTextContent(hintFor('5e', '2024'));
  });

  it('renders nothing when no flip qualifies (fromVersion null)', () => {
    render(<FilterFreshStartNotice fromVersion={null} ruleVersion="2024" />);

    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
  });

  it('auto-dismisses after FILTER_FRESH_START_DISMISS_MS (fake timers) and stays gone', () => {
    vi.useFakeTimers();
    render(<FilterFreshStartNotice fromVersion="5e" ruleVersion="2024" />);
    expect(screen.getByTestId('filter-fresh-start-notice')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(FILTER_FRESH_START_DISMISS_MS - 1);
    });
    expect(screen.getByTestId('filter-fresh-start-notice')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByTestId('filter-fresh-start-notice')).not.toBeInTheDocument();
  });

  it('the dismiss window is "a few seconds" (3000–6000ms) per the backlog criterion', () => {
    expect(FILTER_FRESH_START_DISMISS_MS).toBeGreaterThanOrEqual(3000);
    expect(FILTER_FRESH_START_DISMISS_MS).toBeLessThanOrEqual(6000);
  });

  it('is pure UI state — rendering it writes NO localStorage keys', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    render(<FilterFreshStartNotice fromVersion="5e" ruleVersion="2024" />);

    expect(screen.getByTestId('filter-fresh-start-notice')).toBeInTheDocument();
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });
});