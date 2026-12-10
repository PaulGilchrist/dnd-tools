import { useState } from 'react';
import { filterToParams } from '../utils/filterUrl';

// Copy the lane's shareable URL (built from the active filter) to the
// clipboard. `copied` drives the "Link copied" status (auto-cleared after
// 2s); `copyFailedUrl` is non-null while the last attempt failed (clipboard
// denied/unavailable) and holds the URL so the share row can offer it as
// selectable text instead of failing silently.
// Each attempt clears BOTH statuses up front: a denied retry inside the 2s
// success window must never render "Link copied" alongside the fallback.
export function useCopyLink(filter) {
    const [copied, setCopied] = useState(false);
    const [copyFailedUrl, setCopyFailedUrl] = useState(null);

    const copyLink = async () => {
        const url = `${window.location.origin}${window.location.pathname}?${filterToParams(filter)}`;
        setCopied(false);
        setCopyFailedUrl(null);
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.warn('Copy link: clipboard write failed, showing manual-copy fallback', err);
            setCopyFailedUrl(url);
        }
    };

    return { copied, copyFailedUrl, copyLink };
}