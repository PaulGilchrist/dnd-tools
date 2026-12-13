// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlayerClassLogic } from './usePlayerClassLogic';

// NOTE: getNameString and getPrerequisites are pure pass-through re-exports of
// ../utils/monsterUtils.js and ../utils/classUtils.js — their behavior is covered in
// src/utils/monsterUtils.test.js and src/utils/classUtils.test.js; not retested here.

describe('usePlayerClassLogic', () => {
   const createPlayerClass = (overrides = {}) => ({
      index: 'wizard',
      name: 'Wizard',
      class_levels: [
         {
            level: 1,
            features: [
               { name: 'Spellcasting', description: ['You can cast spells'], details: '' },
            ],
         },
         {
            level: 2,
            features: [
               { name: 'Arcane Recovery', description: ['Recover spell slots'], details: '' },
            ],
         },
      ],
      subclasses: [
         {
            index: 'wizard-evocation',
            name: 'Evocation',
            class_levels: [
               {
                  level: 2,
                  features: [
                     { name: 'Evocation Savant', description: ['Learn spells easier'], details: '' },
                  ],
               },
            ],
         },
      ],
      ...overrides,
   });

   describe('initial state', () => {
      it('starts collapsed at level 1 with no subclass shown', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.isExpanded).toBe(false);
         expect(result.current.shownLevel).toBe(1);
         expect(result.current.shownSubclass).toBe('');
      });

      it('seeds shownLevel and starts expanded when initialShownLevel > 0', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass(), 2));
         expect(result.current.shownLevel).toBe(2);
         expect(result.current.isExpanded).toBe(true);
      });
   });

   describe('toggleDetails', () => {
      it('toggles isExpanded', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));

         act(() => {
            result.current.toggleDetails();
         });
         expect(result.current.isExpanded).toBe(true);

         act(() => {
            result.current.toggleDetails();
         });
         expect(result.current.isExpanded).toBe(false);
      });
   });

   describe('showLevel', () => {
      it('shows the requested level and resets to 0 when the same level is clicked again', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));

         act(() => {
            result.current.showLevel(3);
         });
         expect(result.current.shownLevel).toBe(3);

         act(() => {
            result.current.showLevel(3);
         });
         expect(result.current.shownLevel).toBe(0);
      });
   });

   // Run-30 URL-sync improvement: shownSubclass is CONTROLLED — the lane owns the 5e
   // subclass selection through the ?subclass= URL param and passes the current value in
   // (the hook's old internal state + showSubclass toggle are gone). The toggle decision
   // lives with the option list (PlayerClassSubclasses) and the URL write in the lane.
   describe('controlled shownSubclass', () => {
      it('follows the controlled shownSubclass argument across re-renders', () => {
         const { result, rerender } = renderHook(
            ({ shownSubclass }) => usePlayerClassLogic(createPlayerClass(), 0, shownSubclass),
            { initialProps: { shownSubclass: 'wizard-evocation' } }
         );
         expect(result.current.shownSubclass).toBe('wizard-evocation');

         rerender({ shownSubclass: '' });
         expect(result.current.shownSubclass).toBe('');

         rerender({ shownSubclass: 'other-subclass' });
         expect(result.current.shownSubclass).toBe('other-subclass');
      });
   });

   describe('classFeatures', () => {
      it('returns features up to shownLevel', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));

         // Initially shownLevel is 1, so only the level 1 feature should show
         expect(result.current.classFeatures).toHaveLength(1);
         expect(result.current.classFeatures[0].name).toBe('Spellcasting');

         act(() => {
            result.current.showLevel(2);
         });

         expect(result.current.classFeatures).toHaveLength(2);
         const names = result.current.classFeatures.map((f) => f.name);
         expect(names).toContain('Spellcasting');
         expect(names).toContain('Arcane Recovery');
      });

      it('deduplicates features with same name (keeps higher level)', () => {
         const playerClass = createPlayerClass({
            class_levels: [
               {
                  level: 1,
                  features: [
                     { name: 'Feature A', description: ['Level 1'], details: '' },
                  ],
               },
               {
                  level: 2,
                  features: [
                     { name: 'Feature A', description: ['Level 2'], details: '' },
                  ],
               },
            ],
         });

         const { result } = renderHook(() => usePlayerClassLogic(playerClass));

         act(() => {
            result.current.showLevel(2);
         });

         expect(result.current.classFeatures).toHaveLength(1);
         expect(result.current.classFeatures[0].description).toEqual(['Level 2']);
      });

      it('returns empty array when playerClass has no class_levels', () => {
         const { result } = renderHook(() => usePlayerClassLogic({ name: 'Wizard' }));
         expect(result.current.classFeatures).toEqual([]);
      });
   });

   describe('subclassFeatures', () => {
      it('returns empty array when no subclass selected', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.subclassFeatures).toEqual([]);
      });

      it('returns features for the controlled selected subclass', () => {
         const { result } = renderHook(() =>
            usePlayerClassLogic(createPlayerClass(), 2, 'wizard-evocation')
         );

         expect(result.current.subclassFeatures).toHaveLength(1);
         expect(result.current.subclassFeatures[0].name).toBe('Evocation Savant');
      });
   });
});

describe('usePlayerClassLogic getSpells', () => {
    const spellsClass = {
        index: 'cleric',
        class_levels: [{ level: 1, features: [] }],
        subclasses: [],
    };

    const renderSpells = () => renderHook(() => usePlayerClassLogic(spellsClass, 1, ''));

    it('groups spells by level', () => {
        const { result } = renderSpells();
        const output = result.current.getSpells([
            { prerequisites: [{ index: 'cleric-1', type: 'level', name: 'Cleric 1' }], spell: { name: 'Bless' } },
            { prerequisites: [{ index: 'cleric-1', type: 'level', name: 'Cleric 1' }], spell: { name: 'Bane' } },
        ]);
        expect(output).toContain('Level 1: Bless, Bane');
    });

    it('reads the level from the prerequisite index, falling back to the name, including multi-digit levels', () => {
        const { result } = renderSpells();
        const output = result.current.getSpells([
            { prerequisites: [{ index: 'wizard-10', type: 'level', name: 'Wizard 10' }], spell: { name: 'Bigby' } },
            // No index — level must be recovered from the name ("Wizard 5")
            { prerequisites: [{ type: 'level', name: 'Wizard 5' }], spell: { name: 'Arcane Eye' } },
        ]);
        expect(output).toContain('Level 10: Bigby');
        expect(output).toContain('Level 5: Arcane Eye');
    });

    it('groups by feature when a second prerequisite is present', () => {
        const { result } = renderSpells();
        const output = result.current.getSpells([
            {
                prerequisites: [
                    { index: 'cleric-1', type: 'level', name: 'Cleric 1' },
                    { index: 'divine-order', type: 'feature', name: 'Divine Order' },
                ],
                spell: { name: 'Emboldening Bond' },
            },
            {
                prerequisites: [
                    { index: 'cleric-1', type: 'level', name: 'Cleric 1' },
                    { index: 'divine-order', type: 'feature', name: 'Divine Order' },
                ],
                spell: { name: 'Healing Word' },
            },
        ]);
        expect(output).toContain('<b>Divine Order</b>');
        expect(output).toContain('Emboldening Bond, Healing Word');
    });

    it('handles empty input and spells with no prerequisites gracefully', () => {
        const { result } = renderSpells();
        expect(result.current.getSpells([])).toBe('');
        expect(result.current.getSpells(undefined)).toBe('');
        // Exact-string pins (flipped from `.not.toThrow()` per 2026-12-13 adjudication):
        // a prereq-less spell must emit a bare name — not ", Orphan" / "Level : Orphan".
        expect(result.current.getSpells([{ spell: { name: 'Orphan' } }])).toBe('Orphan');
        expect(result.current.getSpells([
            { spell: { name: 'Orphan' } },
            { spell: { name: 'Other' } },
        ])).toBe('Orphan, Other');
        const mixed = result.current.getSpells([
            { prerequisites: [{ index: 'cleric-1', type: 'level', name: 'Cleric 1' }], spell: { name: 'Bless' } },
            { spell: { name: 'Orphan' } },
        ]);
        expect(mixed).not.toContain('Level :');
        // Orphan forms its own un-leveled group — the `<br/>` level-grouping separator
        // stands in for the comma because the level changed from '1' to ''.
        expect(mixed).toBe('Level 1: Bless<br/>Orphan');
    });
});

describe('usePlayerClassLogic feature summaries', () => {
    const classWithExtras = {
        index: 'cleric',
        class_levels: [
            {
                level: 1,
                features: [
                    {
                        name: 'Divine Order',
                        level: 1,
                        description: 'Choose an order.',
                        feature_specific: { subfeature_options: { choose: 1, from: ['Fighting Style: Protection'] } },
                    },
                ],
            },
        ],
        subclasses: [
            {
                index: 'life',
                class_levels: [
                    {
                        level: 1,
                        features: [
                            {
                                name: 'Bonus Proficiency',
                                level: 1,
                                description: 'Heavy armor.',
                                feature_specific: { choose: 1, from: ['Martial Weapons'] },
                            },
                        ],
                    },
                ],
            },
        ],
    };

    it('includes the level and feature_specific on aggregated class features', () => {
        const { result } = renderHook(() => usePlayerClassLogic(classWithExtras, 1, ''));
        const divine = result.current.classFeatures.find((f) => f.name === 'Divine Order');
        expect(divine.level).toBe(1);
        expect(divine.feature_specific).toEqual({ subfeature_options: { choose: 1, from: ['Fighting Style: Protection'] } });
    });

    it('includes level and feature_specific on aggregated subclass features', () => {
        const { result } = renderHook(() => usePlayerClassLogic(classWithExtras, 1, 'life'));
        const bonus = result.current.subclassFeatures.find((f) => f.name === 'Bonus Proficiency');
        expect(bonus.level).toBe(1);
        expect(bonus.feature_specific).toEqual({ choose: 1, from: ['Martial Weapons'] });
    });
});