import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MagicItemArtifact from './MagicItemArtifact';

describe('MagicItemArtifact', () => {
    it('renders nothing without artifact properties', () => {
        const { container } = render(<MagicItemArtifact artifactProperties={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders nothing for an empty object', () => {
        const { container } = render(<MagicItemArtifact artifactProperties={{}} />);
        expect(container.firstChild).toBeNull();
    });

    // Axe of the Dwarvish Lords
    it('renders the random property counts', () => {
        render(
            <MagicItemArtifact
                artifactProperties={{
                    random_beneficial_properties: { minor_count: 2, major_count: 1 },
                    random_detrimental_properties: { minor_count: 2, major_count: 0 },
                }}
            />
        );
        expect(screen.getByText(/Random Beneficial Properties:/)).toBeInTheDocument();
        expect(screen.getByText(/Random Detrimental Properties:/)).toBeInTheDocument();
        expect(screen.getByText('2 minor, 1 major')).toBeInTheDocument();
    });

    it('renders a zero major count rather than dropping it', () => {
        render(
            <MagicItemArtifact
                artifactProperties={{ random_detrimental_properties: { minor_count: 1, major_count: 0 } }}
            />
        );
        expect(screen.getByText('1 minor, 0 major')).toBeInTheDocument();
    });

    it('renders destroy conditions in full', () => {
        render(
            <MagicItemArtifact
                artifactProperties={{ destroy_conditions: 'Melt it down in the Earthheart Forge' }}
            />
        );
        expect(screen.getByText(/Destroy Conditions:/)).toBeInTheDocument();
        expect(screen.getByText(/Earthheart Forge/)).toBeInTheDocument();
    });

    // Blackrazor carries destroy_conditions only.
    it('renders an artifact with only destroy conditions', () => {
        render(<MagicItemArtifact artifactProperties={{ destroy_conditions: 'Crush it in Mechanus' }} />);
        expect(screen.queryByText(/Random Beneficial/)).toBeNull();
        expect(screen.getByText(/Crush it in Mechanus/)).toBeInTheDocument();
    });

    it('omits a counts block with neither count', () => {
        render(<MagicItemArtifact artifactProperties={{ random_beneficial_properties: {} }} />);
        expect(screen.queryByText(/Random Beneficial/)).toBeNull();
    });
});