// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import DruidStats from './DruidStats';

describe('DruidStats', () => {
    it.each([
        { label: 'class_specific is not provided', class_specific: undefined },
        { label: 'class_specific is null', class_specific: null },
        { label: 'wild_shape_max_cr is 0', class_specific: { wild_shape_max_cr: 0 } },
        { label: 'wild_shape_max_cr is negative', class_specific: { wild_shape_max_cr: -1 } },
    ])('renders nothing when $label', ({ class_specific }) => {
        const { container } = render(<DruidStats class_specific={class_specific} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('displays the wild shape max CR', () => {
        const { container } = render(<DruidStats class_specific={{ wild_shape_max_cr: 2 }} />);
        expect(container.textContent).toMatch(/Wild Shape Max CR:\s*2/);
    });

    it.each([
        {
            label: 'both flying and swimming are enabled',
            wildShape: { wild_shape_swim: true, wild_shape_fly: true },
            text: 'Wild Shape Max CR: 2',
        },
        {
            label: 'flying is disabled',
            wildShape: { wild_shape_swim: true, wild_shape_fly: false },
            text: 'Wild Shape Max CR: 2 (no flying speed)',
        },
        {
            // Regression: a swim-only denial must never mention flying — the
            // old swim branch keyed solely on wild_shape_swim and wrongly
            // denied flying when swim=false/fly=true.
            label: 'swimming is disabled',
            wildShape: { wild_shape_swim: false, wild_shape_fly: true },
            text: 'Wild Shape Max CR: 2 (no swimming speed)',
        },
        {
            // Production data pairs swim=false with fly=false (wild shape
            // CR 0–0.25), so the joined message covers both speeds.
            label: 'both flying and swimming are disabled',
            wildShape: { wild_shape_swim: false, wild_shape_fly: false },
            text: 'Wild Shape Max CR: 2 (no flying or swimming speed)',
        },
    ])('renders exactly "$text" when $label', ({ wildShape, text }) => {
        const { container } = render(
            <DruidStats class_specific={{ wild_shape_max_cr: 2, ...wildShape }} />
        );
        // Whole-string equality subsumes the old render-sanity guard (no
        // negative assertion can pass vacuously) and pins that a denied
        // capability is neither omitted nor over-claimed.
        expect(container.textContent.replace(/\u00A0/g, ' ')).toBe(text);
    });
});