import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MonsterStats from './MonsterStats';

// Regression (bug-monster-thumbnails-404-missing-files): 7 of the 636 monsters in
// public/data/monsters.json have no matching public/images/<index>.jpg (fey-spirit-
// trickster/-warrior/-guide, otherworldly-steed, kuo-oa-monitor, rhinoceros,
// yuan-ti-malison). The thumbnail used to render unconditionally with no onError,
// so those cards showed a broken-image icon (naturalWidth 0) and clicking it opened
// the fullscreen cover overlay around the same dead image. The image box (thumbnail
// + artist credit) must now disappear when the image fails to load, while the stat
// block keeps rendering.

describe('MonsterStats — missing thumbnail fallback', () => {
    const mockHandleImageClick = vi.fn();

    const createMonster = (overrides = {}) => ({
        index: 'fey-spirit-trickster',
        name: 'Fey Spirit (Trickster)',
        armorClass: 13,
        hitPoints: 22,
        hitDice: '5d8',
        speed: { walk: '40 ft.' },
        ...overrides,
    });

    const renderStats = (monster) =>
        render(<MonsterStats monster={monster} handleImageClick={mockHandleImageClick} />);

    it('renders the thumbnail from the index-derived image URL', () => {
        renderStats(createMonster());
        const thumbnail = screen.getByRole('button', { name: 'View Fey Spirit (Trickster) image' });
        expect(thumbnail).toHaveClass('monster-thumbnail');
        expect(thumbnail.getAttribute('src')).toContain('images/fey-spirit-trickster.jpg');
    });

    it('hides the whole image box when the thumbnail fails to load', () => {
        renderStats(createMonster());
        fireEvent.error(screen.getByRole('button', { name: 'View Fey Spirit (Trickster) image' }));
        expect(screen.queryByRole('button', { name: 'View Fey Spirit (Trickster) image' })).not.toBeInTheDocument();
        expect(document.querySelector('.monster-image')).toBeNull();
    });

    it('hides the artist credit together with a failed image', () => {
        // rhinoceros is one of the seven missing files yet carries artist "Polar Engine"
        renderStats(createMonster({ index: 'rhinoceros', name: 'Rhinoceros', artist: 'Polar Engine' }));
        expect(screen.getByText(/Artist: Polar Engine/)).toBeInTheDocument();
        fireEvent.error(screen.getByRole('button', { name: 'View Rhinoceros image' }));
        expect(screen.queryByText(/Artist: Polar Engine/)).not.toBeInTheDocument();
        expect(document.querySelector('.monster-image-credit')).toBeNull();
    });

    it('leaves no clickable thumbnail behind, so the dead-image overlay cannot open', () => {
        renderStats(createMonster());
        fireEvent.error(screen.getByRole('button', { name: 'View Fey Spirit (Trickster) image' }));
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(mockHandleImageClick).not.toHaveBeenCalled();
    });

    it('keeps rendering the stat block after an image load failure', () => {
        renderStats(createMonster());
        fireEvent.error(screen.getByRole('button', { name: 'View Fey Spirit (Trickster) image' }));
        expect(screen.getByText(/Armor Class:/)).toBeInTheDocument();
        expect(screen.getByText(/Hit Points:/)).toBeInTheDocument();
        expect(screen.getByText(/Speed:/)).toBeInTheDocument();
    });

    it('still renders the thumbnail for monsters whose image exists', () => {
        // aarakocra.jpg exists — the healthy path must be unchanged
        renderStats(createMonster({ index: 'aarakocra', name: 'Aarakocra' }));
        const thumbnail = screen.getByRole('button', { name: 'View Aarakocra image' });
        expect(thumbnail.getAttribute('src')).toContain('images/aarakocra.jpg');
        fireEvent.click(thumbnail);
        expect(mockHandleImageClick).toHaveBeenCalled();
    });
});