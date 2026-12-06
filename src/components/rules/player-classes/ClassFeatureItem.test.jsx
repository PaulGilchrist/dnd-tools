import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ClassFeatureItem from './ClassFeatureItem';

describe('ClassFeatureItem', () => {
    it('returns null without a feature', () => {
        const { container } = render(<ClassFeatureItem feature={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders name and description', () => {
        render(<ClassFeatureItem feature={{ name: 'Rage', description: 'Fight with primal ferocity.' }} />);
        expect(screen.getByText(/Rage/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('Fight with primal ferocity.');
    });

    it('prefixes the level when showLevel is set', () => {
        render(<ClassFeatureItem feature={{ name: 'Extra Attack', level: 5, description: 'x' }} showLevel />);
        expect(document.body.textContent).toContain('Level 5: Extra Attack');
    });

    it('omits the level prefix by default', () => {
        render(<ClassFeatureItem feature={{ name: 'Rage', level: 1 }} />);
        expect(document.body.textContent).toContain('Rage:');
        expect(document.body.textContent).not.toContain('Level 1');
    });

    it('renders details after the description', () => {
        render(<ClassFeatureItem feature={{ name: 'x', description: 'd', details: 'extra detail' }} />);
        expect(document.body.textContent).toContain('extra detail');
    });

    it('renders expertise options with the category prefix stripped', () => {
        render(
            <ClassFeatureItem
                feature={{
                    name: 'Expertise',
                    feature_specific: {
                        expertise_options: { choose: 2, from: ['Skill: Acrobatics', 'Skill: Stealth'] },
                    },
                }}
            />
        );
        expect(document.body.textContent).toContain('Choose 2 from Acrobatics, Stealth');
        expect(document.body.textContent).not.toContain('Skill:');
    });

    it('renders subfeature options with the category prefix stripped', () => {
        render(
            <ClassFeatureItem
                feature={{
                    name: 'Fighting Style',
                    feature_specific: {
                        subfeature_options: { choose: 1, from: ['Fighting Style: Archery', 'Pact of the Blade'] },
                    },
                }}
            />
        );
        expect(document.body.textContent).toContain('Choose 1 from Archery, Pact of the Blade');
    });

    it('renders nothing extra when feature_specific has no options', () => {
        const { container } = render(
            <ClassFeatureItem feature={{ name: 'x', feature_specific: { fighting_style: { count: 1 } } }} />
        );
        expect(container.textContent).not.toContain('Choose');
    });
});
