import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { useCopyLink } from './useCopyLink';

// Mirrors DEFAULT_SPELL_FILTER (src/components/spells/Spells.jsx) — the
// bookmarked key round-trips through filterToParams like every other axis.
const filter = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: 'fire', status: 'All', bookmarked: 'All' };
const writeText = vi.fn();
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

// Mirrors the Spells.test.jsx jsdom recipe: control navigator.clipboard via
// defineProperty and restore the ambient descriptor afterwards.
const setClipboard = (value) => {
   Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
};

describe('useCopyLink', () => {
   beforeEach(() => {
      vi.clearAllMocks();
      writeText.mockReset();
      setClipboard({ writeText });
   });

   afterEach(() => {
      vi.useRealTimers();
      // Restore the ambient jsdom clipboard value so tests stay independent
      if (clipboardDescriptor) {
         Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
      } else {
         delete navigator.clipboard;
      }
   });

   it('copies the shareable URL built from the active filter and flags success', async () => {
      writeText.mockResolvedValue(undefined);
      const { result } = renderHook(() => useCopyLink(filter));

      await act(async () => {
         await result.current.copyLink();
      });

      const [written] = writeText.mock.calls[0];
      expect(written).toBe(
         `${window.location.origin}${window.location.pathname}?name=fire&class=All&levelMin=0&levelMax=9&castingTime=All&status=All&bookmarked=All`
      );
      expect(result.current.copied).toBe(true);
      expect(result.current.copyFailedUrl).toBeNull();
   });

   it('auto-clears the copied status after 2 seconds', async () => {
      vi.useFakeTimers();
      writeText.mockResolvedValue(undefined);
      const { result } = renderHook(() => useCopyLink(filter));

      await act(async () => {
         await result.current.copyLink();
      });
      expect(result.current.copied).toBe(true);

      act(() => {
         vi.advanceTimersByTime(2000);
      });
      expect(result.current.copied).toBe(false);
      expect(result.current.copyFailedUrl).toBeNull();
   });

   it('sets copyFailedUrl and warns when the clipboard write rejects', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      writeText.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
      const { result } = renderHook(() => useCopyLink(filter));

      await act(async () => {
         await result.current.copyLink();
      });

      expect(result.current.copied).toBe(false);
      expect(result.current.copyFailedUrl).toContain('name=fire');
      // The rejection is handled — only the deliberate warn hits the console
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
   });

   // Regression: 2026-12-09 (run 2) — "Link copied" could linger over the
   // manual-copy fallback: copyLink reset copyFailedUrl but never reset
   // `copied`, so a denied retry within the 2s success window left BOTH
   // statuses set. Each attempt must clear the copied status at its start.
   it('clears the copied status at the START of an attempt, before the write settles', async () => {
      writeText.mockResolvedValueOnce(undefined);
      const { result } = renderHook(() => useCopyLink(filter));

      await act(async () => {
         await result.current.copyLink();
      });
      expect(result.current.copied).toBe(true);

      // A second attempt whose write never settles: the copied status must
      // already be cleared synchronously at the attempt's start.
      writeText.mockReturnValue(new Promise(() => {}));
      act(() => {
         result.current.copyLink();
      });
      expect(result.current.copied).toBe(false);
      expect(result.current.copyFailedUrl).toBeNull();
   });

   it('a denied retry after a success ends with the fallback only — never both statuses', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      writeText.mockResolvedValueOnce(undefined);
      writeText.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
      const { result } = renderHook(() => useCopyLink(filter));

      await act(async () => {
         await result.current.copyLink();
      });
      expect(result.current.copied).toBe(true);

      await act(async () => {
         await result.current.copyLink();
      });
      expect(result.current.copied).toBe(false);
      expect(result.current.copyFailedUrl).not.toBeNull();
      warn.mockRestore();
   });
});