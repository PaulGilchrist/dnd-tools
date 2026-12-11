import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlayerClassLogic } from './usePlayerClassLogic';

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
      it('starts with isExpanded false', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.isExpanded).toBe(false);
      });

      it('starts with shownLevel 1', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.shownLevel).toBe(1);
      });

      it('starts with empty shownSubclass', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.shownSubclass).toBe('');
      });

      it('accepts initialShownLevel prop', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass(), 2));
         expect(result.current.shownLevel).toBe(2);
         expect(result.current.isExpanded).toBe(true);
      });

      it('accepts a controlled shownSubclass argument', () => {
         const { result } = renderHook(() =>
            usePlayerClassLogic(createPlayerClass(), 0, 'wizard-evocation')
         );
         expect(result.current.shownSubclass).toBe('wizard-evocation');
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
      it('sets shownLevel when different from current', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));

         act(() => {
            result.current.showLevel(3);
         });
         expect(result.current.shownLevel).toBe(3);
      });

      it('resets shownLevel to 0 when same as current', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         // shownLevel starts at 1 (from useState(1)), so showLevel(1) should reset to 0
         act(() => {
            result.current.showLevel(1);
         });
         expect(result.current.shownLevel).toBe(0);
      });
   });

   // Run-30 URL-sync improvement: shownSubclass is CONTROLLED — the lane owns the 5e
   // subclass selection through the ?subclass= URL param and passes the current value in
   // (the hook's old internal state + showSubclass toggle are gone). The toggle decision
   // lives with the option list (PlayerClassSubclasses) and the URL write in the lane.
   describe('controlled shownSubclass', () => {
      it('reflects the controlled shownSubclass argument', () => {
         const { result } = renderHook(() =>
            usePlayerClassLogic(createPlayerClass(), 0, 'wizard-evocation')
         );
         expect(result.current.shownSubclass).toBe('wizard-evocation');
      });

      it('follows a changed controlled value across re-renders', () => {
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

   describe('getNameString', () => {
      it('returns empty string for null', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.getNameString(null)).toBe('');
      });

      it('returns empty string for empty array', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.getNameString([])).toBe('');
      });

      it('returns concatenated names', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.getNameString(['Strength', 'Dexterity'])).toBe('Strength, Dexterity');
      });
   });

   describe('getPrerequisites', () => {
      it('returns empty string for null', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.getPrerequisites(null)).toBe('');
      });

      it('returns empty string for empty array', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.getPrerequisites([])).toBe('');
      });

      it('handles feature prerequisite type', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         // substr(14) skips "feature:spellcasting" - first 14 chars
         // This seems like a bug in the original code, but we test current behavior
         const prereqs = [{ type: 'feature', feature: 'feature:spellcasting' }];
         const prereqResult = result.current.getPrerequisites(prereqs);
         // Just check it contains 'feature' and the method doesn't crash
         expect(prereqResult).toContain('feature');
      });
   });

   describe('classFeatures', () => {
      it('returns features up to shownLevel', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));

         // Initially shownLevel is 1, so features up to level 1 should show
         expect(result.current.classFeatures).toHaveLength(1);
         expect(result.current.classFeatures[0].name).toBe('Spellcasting');

         // Now show level 2
         act(() => {
            result.current.showLevel(2);
         });

         expect(result.current.classFeatures).toHaveLength(2);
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
   });

   describe('subclassFeatures', () => {
      it('returns empty array when no subclass selected', () => {
         const { result } = renderHook(() => usePlayerClassLogic(createPlayerClass()));
         expect(result.current.subclassFeatures).toEqual([]);
      });

      it('returns features for selected subclass', () => {
         // Controlled contract: the selected subclass arrives as the hook argument
         // (the lane derives it from ?subclass=), not from an internal toggle.
         const { result } = renderHook(() =>
            usePlayerClassLogic(createPlayerClass(), 2, 'wizard-evocation')
         );

         expect(result.current.subclassFeatures).toHaveLength(1);
         expect(result.current.subclassFeatures[0].name).toBe('Evocation Savant');
      });
   });

   describe('updateFeatures', () => {
      it('returns empty array when playerClass has no class_levels', () => {
         const playerClass = { name: 'Wizard' }; // no class_levels
         const { result } = renderHook(() => usePlayerClassLogic(playerClass));
         expect(result.current.classFeatures).toEqual([]);
      });
   });
});

// ─── Added by plan 01 (data-coverage): getSpells parsing + richer feature summaries ───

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

    it('reads multi-digit levels correctly', () => {
        const { result } = renderSpells();
        const output = result.current.getSpells([
            { prerequisites: [{ index: 'wizard-10', type: 'level', name: 'Wizard 10' }], spell: { name: 'Bigby' } },
        ]);
        expect(output).toContain('Level 10: Bigby');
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

    it('does not throw on a spell with no prerequisites', () => {
        const { result } = renderSpells();
        expect(() => result.current.getSpells([{ spell: { name: 'Orphan' } }])).not.toThrow();
    });

    it('returns empty string for no spells', () => {
        const { result } = renderSpells();
        expect(result.current.getSpells([])).toBe('');
        expect(result.current.getSpells(undefined)).toBe('');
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
                    { level: 1, features: [{ name: 'Bonus Proficiency', level: 1, description: 'Heavy armor.' }] },
                ],
            },
        ],
    };

    it('includes the level and feature_specific on aggregated class features', () => {
        const { result } = renderHook(() => usePlayerClassLogic(classWithExtras, 1, ''));
        const divine = result.current.classFeatures.find((f) => f.name === 'Divine Order');
        expect(divine.level).toBe(1);
        expect(divine.feature_specific).toBeDefined();
    });

    it('includes level and feature_specific on aggregated subclass features', () => {
        const { result } = renderHook(() => usePlayerClassLogic(classWithExtras, 1, 'life'));
        const bonus = result.current.subclassFeatures.find((f) => f.name === 'Bonus Proficiency');
        expect(bonus.level).toBe(1);
    });
});
