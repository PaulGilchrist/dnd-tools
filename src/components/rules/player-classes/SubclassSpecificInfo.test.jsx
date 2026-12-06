import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SubclassSpecificInfo from './SubclassSpecificInfo';

describe('SubclassSpecificInfo', () => {
    it('returns null without subclass_specific', () => {
        const { container } = render(<SubclassSpecificInfo subclassSpecific={undefined} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders aura range with feet', () => {
        render(<SubclassSpecificInfo subclassSpecific={{ aura_range: 10 }} />);
        expect(screen.getByText(/Aura Range/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('10 ft.');
    });

    it('hides a zero aura range', () => {
        const { container } = render(<SubclassSpecificInfo subclassSpecific={{ aura_range: 0 }} />);
        expect(container.textContent).not.toContain('Aura Range');
    });

    it('renders additional magical secrets max level', () => {
        render(<SubclassSpecificInfo subclassSpecific={{ additional_magical_secrets_max_lvl: 3 }} />);
        expect(screen.getByText(/Additional Magical Secrets/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('max level 3');
    });

    it('hides a zero magical secrets level (Bard/Lore level 3)', () => {
        const { container } = render(
            <SubclassSpecificInfo subclassSpecific={{ additional_magical_secrets_max_lvl: 0 }} />
        );
        expect(container.textContent).not.toContain('Additional Magical Secrets');
    });

    it('renders both when both are present', () => {
        render(
            <SubclassSpecificInfo
                subclassSpecific={{ aura_range: 30, additional_magical_secrets_max_lvl: 3 }}
            />
        );
        expect(screen.getByText(/Aura Range/)).toBeInTheDocument();
        expect(screen.getByText(/Additional Magical Secrets/)).toBeInTheDocument();
    });
});
