// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MagicItemArtifact from './MagicItemArtifact';

describe('MagicItemArtifact', () => {
    it.each([
        ['null', null],
        ['an empty object', {}],
    ])('renders nothing for %s', (_label, artifactProperties) => {
        const { container } = render(<MagicItemArtifact artifactProperties={artifactProperties} />);
        expect(container.firstChild).toBeNull();
    });

    // Axe of the Dwarvish Lords
    it('renders the random property counts, including zero counts', () => {
        render(
            <MagicItemArtifact
                artifactProperties={{
                    random_beneficial_properties: { minor_count: 2, major_count: 1 },
                    random_detrimental_properties: { minor_count: 2, major_count: 0 },
                }}
            />
        );
        expect(screen.getByText(/Random Beneficial Properties:/)).toBeInTheDocument();
        expect(screen.getByText('2 minor, 1 major')).toBeInTheDocument();
        expect(screen.getByText(/Random Detrimental Properties:/)).toBeInTheDocument();
        expect(screen.getByText('2 minor, 0 major')).toBeInTheDocument();
    });

    // Blackrazor carries destroy_conditions only.
    it('renders destroy conditions alone when there are no random properties', () => {
        render(
            <MagicItemArtifact artifactProperties={{ destroy_conditions: 'Melt it down in the Earthheart Forge' }} />
        );
        expect(screen.getByText(/Destroy Conditions:/)).toBeInTheDocument();
        expect(screen.getByText(/Earthheart Forge/)).toBeInTheDocument();
        expect(screen.queryByText(/Random Beneficial Properties:/)).toBeNull();
        expect(screen.queryByText(/Random Detrimental Properties:/)).toBeNull();
    });

    it('omits a counts block with neither count', () => {
        render(<MagicItemArtifact artifactProperties={{ random_beneficial_properties: {} }} />);
        expect(screen.queryByText(/Random Beneficial Properties:/)).toBeNull();
    });
});
