import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import FeatureSpecificInfo from './FeatureSpecificInfo';

describe('FeatureSpecificInfo', () => {
    it('returns null without feature_specific', () => {
        const { container } = render(<FeatureSpecificInfo featureSpecific={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when neither key is present', () => {
        const { container } = render(<FeatureSpecificInfo featureSpecific={{ other: 1 }} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders expertise count and prerequisite', () => {
        render(
            <FeatureSpecificInfo
                featureSpecific={{ expertise: { count: 2, prerequisite: 'skill_proficiency' } }}
            />
        );
        expect(screen.getByText(/Expertise/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('2 skills');
        expect(document.body.textContent).toContain('requires skill proficiency');
    });

    it('renders expertise without a prerequisite', () => {
        render(<FeatureSpecificInfo featureSpecific={{ expertise: { count: 1 } }} />);
        expect(document.body.textContent).toContain('1 skill');
        expect(document.body.textContent).not.toContain('requires');
    });

    it('hides a zero expertise count', () => {
        const { container } = render(
            <FeatureSpecificInfo featureSpecific={{ expertise: { count: 0 } }} />
        );
        expect(container.textContent).not.toContain('Expertise');
    });

    it('renders fighting style count', () => {
        render(<FeatureSpecificInfo featureSpecific={{ fighting_style: { count: 1 } }} />);
        expect(screen.getByText(/Fighting Styles/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('1');
    });

    it('hides a zero fighting style count', () => {
        const { container } = render(
            <FeatureSpecificInfo featureSpecific={{ fighting_style: { count: 0 } }} />
        );
        expect(container.textContent).not.toContain('Fighting Styles');
    });
});
