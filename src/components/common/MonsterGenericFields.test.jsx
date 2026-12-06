import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterGenericFields from './MonsterGenericFields';

describe('MonsterGenericFields', () => {
    it('returns null for no fields', () => {
        const { container } = render(<MonsterGenericFields fields={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null when every value is empty', () => {
        const { container } = render(
            <MonsterGenericFields fields={[{ key: 'a', value: null }, { key: 'b', value: '' }, { key: 'c', value: [] }]} />
        );
        expect(container.firstChild).toBeNull();
    });

    // A bare value with no key is unreadable — every entry must print its key as a label.
    it('renders an object as labelled key/value pairs', () => {
        const { container } = render(
            <MonsterGenericFields
                fields={{ ability: 'Strength', dc: 10, ends: 'buried' }}
            />
        );
        expect(container.textContent).toContain('Ability:');
        expect(container.textContent).toContain('Strength');
        expect(container.textContent).toContain('Dc:');
        expect(container.textContent).toContain('Ends:');
        expect(container.textContent).toContain('buried');
    });

    it('joins an array of primitives under its key', () => {
        const { container } = render(
            <MonsterGenericFields fields={[{ key: 'conditions', value: ['charmed', 'grappled'] }]} />
        );
        expect(container.textContent).toContain('Conditions:');
        expect(container.textContent).toContain('Charmed, Grappled');
    });

    it('renders a heading when given a label', () => {
        render(<MonsterGenericFields label="Zone" fields={{ radius_ft: 20 }} />);
        expect(screen.getByText('Zone:')).toBeInTheDocument();
    });

    it('renders one block per entry in list mode', () => {
        const { container } = render(
            <MonsterGenericFields
                label="Variants"
                list
                fields={[
                    { label: 'Beguiling Gaze', description: 'The target is Stunned.' },
                    { label: 'Death Burst', description: 'The target takes 10 damage.' },
                ]}
            />
        );
        // A record leads with its own label rather than a synthetic key.
        expect(container.textContent).toContain('Beguiling Gaze');
        expect(container.textContent).toContain('Death Burst');
        expect(container.textContent).not.toContain('entry-0');
    });

    it('recurses into a nested object, labelling each child', () => {
        const { container } = render(
            <MonsterGenericFields fields={[{ key: 'repeat_save', value: { condition: 'frightened', dc: 18 } }]} />
        );
        expect(container.textContent).toContain('Repeat save:');
        // asLabel title-cases only the first letter, so a nested `dc` key reads "Dc".
        expect(container.textContent).toContain('Dc:');
        expect(container.textContent).toContain('Condition:');
        expect(container.textContent).toContain('frightened');
        expect(container.textContent).toContain('Dc:');
        expect(container.textContent).toContain('18');
    });

    it('does not render keys whose value is an empty object', () => {
        const { container } = render(
            <MonsterGenericFields fields={[{ key: 'empty', value: {} }]} />
        );
        expect(container.firstChild).toBeNull();
    });
});