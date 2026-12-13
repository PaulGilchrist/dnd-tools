// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import SubclassSpecificInfo from './SubclassSpecificInfo';

describe('SubclassSpecificInfo', () => {
    it.each([
        ['no subclass_specific', undefined],
        ['no numeric fields', {}],
    ])('renders nothing when %s', (_label, subclassSpecific) => {
        const { container } = render(<SubclassSpecificInfo subclassSpecific={subclassSpecific} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders aura range with feet', () => {
        const { container } = render(<SubclassSpecificInfo subclassSpecific={{ aura_range: 10 }} />);
        expect(container.textContent).toContain('Aura Range:');
        expect(container.textContent).toContain('10 ft.');
    });

    it('hides a zero aura range', () => {
        const { container } = render(<SubclassSpecificInfo subclassSpecific={{ aura_range: 0 }} />);
        expect(container.textContent).not.toContain('Aura Range');
    });

    it('renders additional magical secrets max level', () => {
        const { container } = render(
            <SubclassSpecificInfo subclassSpecific={{ additional_magical_secrets_max_lvl: 3 }} />
        );
        expect(container.textContent).toContain('Additional Magical Secrets:');
        expect(container.textContent).toContain('max level 3');
    });

    it('hides a zero magical secrets level (Bard/Lore level 3)', () => {
        const { container } = render(
            <SubclassSpecificInfo subclassSpecific={{ additional_magical_secrets_max_lvl: 0 }} />
        );
        expect(container.textContent).not.toContain('Additional Magical Secrets');
    });
});