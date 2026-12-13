// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import FeatureSpecificInfo from './FeatureSpecificInfo';

describe('FeatureSpecificInfo', () => {
    it.each([
        ['undefined', undefined],
        ['without expertise or fighting_style', { other: 1 }],
    ])('renders null for featureSpecific %s', (_label, featureSpecific) => {
        const { container } = render(<FeatureSpecificInfo featureSpecific={featureSpecific} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders expertise count and prerequisite', () => {
        const { container } = render(
            <FeatureSpecificInfo
                featureSpecific={{ expertise: { count: 2, prerequisite: 'skill_proficiency' } }}
            />
        );
        expect(screen.getByText(/Expertise/)).toBeInTheDocument();
        expect(container.textContent).toContain('2 skills');
        expect(container.textContent).toContain('requires skill proficiency');
    });

    it('renders expertise without a prerequisite', () => {
        const { container } = render(
            <FeatureSpecificInfo featureSpecific={{ expertise: { count: 1 } }} />
        );
        expect(container.textContent).toContain('1 skill');
        expect(container.textContent).not.toContain('requires');
    });

    it.each([
        ['expertise', { expertise: { count: 0 } }],
        ['fighting_style', { fighting_style: { count: 0 } }],
    ])('hides a zero %s count', (_label, featureSpecific) => {
        const { container } = render(<FeatureSpecificInfo featureSpecific={featureSpecific} />);
        expect(container.textContent).toBe('');
    });

    it('renders fighting style count', () => {
        const { container } = render(
            <FeatureSpecificInfo featureSpecific={{ fighting_style: { count: 1 } }} />
        );
        expect(screen.getByText(/Fighting Styles/)).toBeInTheDocument();
        expect(container.textContent).toMatch(/Fighting Styles:\s*1/);
    });
});
