import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import SpellDcInfo from './SpellDcInfo';

describe('SpellDcInfo', () => {
    it('returns null when there is no dc', () => {
        const { container } = render(<SpellDcInfo spell={{ name: 'Fire Bolt' }} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null for an empty dc', () => {
        const { container } = render(<SpellDcInfo spell={{ dc: {} }} />);
        expect(container.firstChild).toBeNull();
    });

    // The data stores the raw abbreviation; stat blocks print the full name.
    it('renders the saving throw ability in full', () => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'DEX' } }} />);
        expect(container.textContent).toContain('Saving Throw:');
        expect(container.textContent).toContain('Dexterity');
    });

    it('maps dc_success "half" to prose', () => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'CON', dc_success: 'half' } }} />);
        expect(container.textContent).toContain('On a successful save:');
        expect(container.textContent).toContain('half as much');
    });

    it('maps dc_success "none" to prose', () => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'WIS', dc_success: 'none' } }} />);
        expect(container.textContent).toContain('no effect');
    });

    // Q1 decision: `other` and `1d10` are opaque engine codes — print them rather than guess.
    it('prints an unknown dc_success code verbatim', () => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'CHA', dc_success: 'other' } }} />);
        expect(container.textContent).toContain('other');
    });

    it('prints a dice dc_success code verbatim', () => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'INT', dc_success: '1d10' } }} />);
        expect(container.textContent).toContain('1d10');
    });

    it('renders the dc description prose (5e only)', () => {
        const { container } = render(
            <SpellDcInfo spell={{ dc: { dc_type: 'WIS', description: 'On fail, become cursed.' } }} />
        );
        expect(container.textContent).toContain('On fail, become cursed.');
    });

    it('accepts a dc object directly', () => {
        const { container } = render(<SpellDcInfo dc={{ dc_type: 'STR', dc_success: 'half' }} />);
        expect(container.textContent).toContain('Strength');
    });
});