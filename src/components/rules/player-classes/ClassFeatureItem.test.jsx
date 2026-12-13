// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ClassFeatureItem from './ClassFeatureItem';

describe('ClassFeatureItem', () => {
    it('returns null without a feature', () => {
        const { container } = render(<ClassFeatureItem feature={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders name, description and details in order', () => {
        render(
            <ClassFeatureItem
                feature={{ name: 'Rage', description: 'Fight with primal ferocity.', details: 'Reckless Attack' }}
            />
        );
        const text = document.body.textContent;
        expect(screen.getByText(/Rage:/)).toBeInTheDocument();
        const descIndex = text.indexOf('Fight with primal ferocity.');
        const detailsIndex = text.indexOf('Reckless Attack');
        expect(descIndex).toBeGreaterThan(-1);
        expect(detailsIndex).toBeGreaterThan(descIndex);
    });

    it.each([
        {
            label: 'prefixes the level when showLevel is set',
            feature: { name: 'Extra Attack', level: 5 },
            showLevel: true,
            expected: 'Level 5: Extra Attack',
            unexpected: 'undefined',
        },
        {
            label: 'omits the level prefix by default',
            feature: { name: 'Rage', level: 1 },
            showLevel: false,
            expected: 'Rage:',
            unexpected: 'Level',
        },
        {
            label: 'omits the prefix when showLevel is set but the feature has no level',
            feature: { name: 'Rage' },
            showLevel: true,
            expected: 'Rage:',
            unexpected: 'undefined',
        },
    ])('heading: $label', ({ feature, showLevel, expected, unexpected }) => {
        render(<ClassFeatureItem feature={feature} showLevel={showLevel} />);
        const text = document.body.textContent;
        expect(text).toContain(expected);
        expect(text).not.toContain(unexpected);
    });

    it.each([
        {
            field: 'expertise_options',
            options: { choose: 2, from: ['Skill: Acrobatics', 'Skill: Stealth'] },
            expected: 'Choose 2 from Acrobatics, Stealth',
        },
        {
            field: 'subfeature_options',
            options: { choose: 1, from: ['Fighting Style: Archery', 'Pact of the Blade'] },
            expected: 'Choose 1 from Archery, Pact of the Blade',
        },
    ])('renders $field options with the category prefix stripped', ({ field, options, expected }) => {
        render(<ClassFeatureItem feature={{ name: 'Feature', feature_specific: { [field]: options } }} />);
        const text = document.body.textContent;
        expect(text).toContain(expected);
        expect(text).not.toContain('Skill:');
        expect(text).not.toContain('Fighting Style:');
    });

    it('renders nothing extra when feature_specific has no options', () => {
        const { container } = render(
            <ClassFeatureItem feature={{ name: 'x', feature_specific: { fighting_style: { count: 1 } } }} />
        );
        expect(container.textContent).not.toContain('Choose');
    });
});