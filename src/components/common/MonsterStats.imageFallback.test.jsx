// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MonsterStats from './MonsterStats';

// Regression (bug-monster-thumbnails-404-missing-files): 7 of the 636 monsters in
// public/data/monsters.json have no public/images/<index>.jpg (fey-spirit-trickster/
// -warrior/-guide, otherworldly-steed, kuo-oa-monitor, rhinoceros, yuan-ti-malison).
// The thumbnail used to render unconditionally with no onError, so those cards showed
// a broken-image icon and clicking it opened the fullscreen overlay around the same
// dead image. The image box (thumbnail + artist credit) must now disappear on load
// failure while the stat block keeps rendering.
//
// Covered elsewhere — NOT repeated here: thumbnail presence, click/keyboard overlay
// opener contract (MonsterStats.test.jsx); index → image-URL derivation and the
// on-disk asset sweep (src/utils/monsterImages.test.js). What is unique to this file
// is the component WIRING that URL into its <img> and the failure fallback.

describe('MonsterStats — thumbnail wiring and load-failure fallback', () => {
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
        render(<MonsterStats monster={monster} handleImageClick={vi.fn()} />);

    it('renders the thumbnail with the image URL derived from the monster index', () => {
        renderStats(createMonster());
        const thumbnail = screen.getByRole('button', { name: 'View Fey Spirit (Trickster) image' });
        expect(thumbnail.getAttribute('src')).toContain('images/fey-spirit-trickster.jpg');
    });

    it('drops the whole image box (thumbnail + artist credit) on load failure, keeping the stat block', () => {
        // rhinoceros is one of the seven missing files yet carries an artist credit
        renderStats(createMonster({ index: 'rhinoceros', name: 'Rhinoceros', artist: 'Polar Engine' }));
        expect(screen.getByText(/Artist: Polar Engine/)).toBeInTheDocument();

        fireEvent.error(screen.getByRole('button', { name: 'View Rhinoceros image' }));

        // no clickable remnant left, so the dead-image overlay cannot open
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        // the whole image box — thumbnail AND credit — is gone
        expect(screen.queryByText(/Artist: Polar Engine/)).not.toBeInTheDocument();
        expect(document.querySelector('.monster-image')).toBeNull();

        // graceful degradation: the stat block keeps rendering
        expect(screen.getByText(/Armor Class:/)).toBeInTheDocument();
        expect(screen.getByText(/Hit Points:/)).toBeInTheDocument();
        expect(screen.getByText(/Speed:/)).toBeInTheDocument();
    });
});