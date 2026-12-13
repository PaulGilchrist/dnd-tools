// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClassSubclasses from './PlayerClassSubclasses';

// No data/utils scrollIntoView mock needed here (F6 audit 2026-12-13): the component's only
// call site is gated on a USER-initiated shownSubclass change (prevShownSubclass ref compare —
// it never fires on first mount), and these render-only tests never change the prop, so the
// helper is never called on the tested path. No child component imports data/utils either.

// Minimal regression pin for the subclass-feature Prerequisites gate (twin of the gate pinned
// in PlayerClassFeatures.test.jsx): the label must key off the JOINED text from getPrerequisites,
// not the array length — level-type prereqs join to '' (classUtils), so a length-only gate
// would dangle the bold "Prerequisites:" label. This component had no test file before this pin.
describe('PlayerClassSubclasses prerequisites gate', () => {
    const renderWithFeatures = (features) =>
        render(
            <PlayerClassSubclasses
                playerClass={{
                    subclasses: [{
                        index: 'evocation',
                        name: 'School of Evocation',
                        subclass_flavor: 'Wizard',
                        description: 'A wizard shaped around evocation magic.',
                        features,
                    }],
                }}
                shownLevel={2}
                shownSubclass="evocation"
                onShowSubclass={vi.fn()}
                getSpells={vi.fn()}
            />
        );

    it('omits the Prerequisites label when every prereq joins to an empty string', () => {
        renderWithFeatures([{ name: 'Sculpt Spells', prerequisites: [{ type: 'level' }] }]);
        // Sanity: the feature block itself renders, so the null label is the gate, not a dead render.
        expect(screen.getByText(/Sculpt Spells/)).toBeInTheDocument();
        expect(screen.queryByText(/Prerequisites/)).not.toBeInTheDocument();
    });

    it('shows the Prerequisites label when the joined prereq text is non-empty', () => {
        renderWithFeatures([{ name: 'Sculpt Spells', prerequisites: [{ type: 'feature', name: 'Airborne Element' }] }]);
        expect(screen.getByText(/Prerequisites/)).toBeInTheDocument();
        expect(screen.getByText(/feature Airborne Element/)).toBeInTheDocument();
    });
});