// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import SpellDcInfo from './SpellDcInfo';

describe('SpellDcInfo', () => {
    it.each([
        ['no dc at all', { spell: { name: 'Fire Bolt' } }],
        ['an empty dc object', { spell: { dc: {} } }],
    ])('renders null for %s', (_label, props) => {
        const { container } = render(<SpellDcInfo {...props} />);
        expect(container.firstChild).toBeNull();
    });

    // The data stores the raw abbreviation; stat blocks print the full name.
    it('renders the saving throw ability in full', () => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'DEX' } }} />);
        expect(container.textContent).toContain('Saving Throw:');
        expect(container.textContent).toContain('Dexterity');
    });

    it.each([
        ['half', 'half as much'],
        ['none', 'no effect'],
    ])('maps dc_success "%s" to prose', (code, prose) => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'CON', dc_success: code } }} />);
        expect(container.textContent).toContain('On a successful save:');
        expect(container.textContent).toContain(prose);
    });

    // Q1 decision: `other` and `1d10` are opaque engine codes — print them rather than guess.
    it.each([
        ['an unknown code', 'other'],
        ['a dice code', '1d10'],
    ])('prints %s verbatim', (_label, code) => {
        const { container } = render(<SpellDcInfo spell={{ dc: { dc_type: 'INT', dc_success: code } }} />);
        expect(container.textContent).toContain(code);
    });

    it('renders the dc description prose', () => {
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
