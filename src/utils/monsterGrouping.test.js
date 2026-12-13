// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import {
  getMonstersForSubtype,
  normalizeType,
  findTypeData,
  groupSubtypesByType,
} from './monsterGrouping';

/* ------------------------------------------------------------------ */
/*  Fixture data                                                      */
/* ------------------------------------------------------------------ */

const fixtureMonsters = [
  { index: 'goblin', name: 'Goblin', type: 'Humanoid' },
  { index: 'bugbear', name: 'Bugbear', type: 'Humanoid' },
  { index: 'hobgoblin', name: 'Hobgoblin', type: 'Humanoid' },
  { index: 'kobold', name: 'Kobold', type: 'Humanoid' },
  { index: 'mind-flayer', name: 'Mind Flayer', type: 'Aberration' },
  {
    index: 'intellect-devourer',
    name: 'Intellect Devourer',
    type: 'Aberration',
  },
  { index: 'wisp', name: 'Wisp', type: 'Fey' },
  { index: 'will-o-wisp', name: 'Will-o-Wisp', type: 'Fey' },
  { index: 'gargoyle', name: 'Gargoyle', type: 'Elemental' },
  { index: 'mephitis', name: 'Mephitis', type: 'Elemental' },
];

const fixtureSubtypes = [
  {
    index: 'goblinoid',
    name: 'Goblinoid',
    type: 'Humanoid',
    monsters: ['goblin', 'kobold'],
  },
  {
    index: 'bugbear-like',
    name: 'Bugbear-like',
    type: 'Humanoid',
    monsters: ['bugbear'],
  },
  {
    // Its own type is Humanoid, but its monsters live under Aberration in
    // fixtureTypesData — exercises the authoritative parent-type mapping.
    index: 'mind-flayer-kind',
    name: 'Mind Flayer Kind',
    type: 'Humanoid',
    monsters: ['mind-flayer', 'intellect-devourer'],
  },
  {
    index: 'wisplike',
    name: 'Wisplike',
    type: 'Fey',
    monsters: ['wisp', 'will-o-wisp'],
  },
  {
    index: 'gargoyle-type',
    name: 'Gargoyle Type',
    type: 'Elemental',
    monsters: ['gargoyle', 'mephitis'],
  },
  {
    index: 'orphan-subtype',
    name: 'Orphan Subtype',
    type: 'Humanoid',
    monsters: ['nonexistent-monster'],
  },
  {
    index: 'empty-subtype',
    name: 'Empty Subtype',
    type: 'Humanoid',
    monsters: [],
  },
];

const fixtureTypesData = [
  {
    index: 'humanoid',
    name: 'Humanoid',
    description: 'Humanoid creatures',
    monsters: ['goblin', 'bugbear', 'hobgoblin', 'kobold'],
  },
  {
    index: 'aberration',
    name: 'Aberration',
    description: 'Alien creatures',
    monsters: ['mind-flayer', 'intellect-devourer'],
  },
  {
    index: 'fey',
    name: 'Fey',
    description: 'Magical creatures',
    monsters: ['wisp', 'will-o-wisp'],
  },
  {
    index: 'elemental',
    name: 'Elemental',
    description: 'Elemental beings',
    monsters: ['gargoyle', 'mephitis'],
  },
  {
    index: 'construct',
    name: 'Construct',
    description: 'Artificial beings',
    monsters: [],
  },
];

/* ------------------------------------------------------------------ */
/*  normalizeType                                                     */
/* ------------------------------------------------------------------ */

describe('normalizeType', () => {
  it.each([
    ['Humanoid', 'humanoid'],
    ['Monstrous Humanoid', 'monstrous-humanoid'],
    ['', ''],
    [undefined, ''],
  ])('normalizes %s to "%s"', (input, expected) => {
    expect(normalizeType(input)).toBe(expected);
  });
});

/* ------------------------------------------------------------------ */
/*  getMonstersForSubtype                                             */
/* ------------------------------------------------------------------ */

describe('getMonstersForSubtype', () => {
  it.each([
    {
      name: 'resolves monster indices to full monster objects',
      subtype: { monsters: ['goblin', 'kobold'] },
      expected: ['Goblin', 'Kobold'],
    },
    {
      name: 'drops indices that match no known monster',
      subtype: { monsters: ['goblin', 'nonexistent-monster'] },
      expected: ['Goblin'],
    },
    {
      name: 'returns [] for an empty monsters list',
      subtype: { monsters: [] },
      expected: [],
    },
    {
      name: 'returns [] when the monsters property is missing',
      subtype: {},
      expected: [],
    },
  ])('$name', ({ subtype, expected }) => {
    const result = getMonstersForSubtype(subtype, fixtureMonsters);
    expect(result.map(m => m.name)).toEqual(expected);
  });
});

/* ------------------------------------------------------------------ */
/*  findTypeData                                                      */
/* ------------------------------------------------------------------ */

describe('findTypeData', () => {
  it.each([
    {
      name: 'finds a type by its index',
      data: fixtureTypesData,
      query: 'humanoid',
      expectedName: 'Humanoid',
    },
    {
      name: 'finds a type by its normalized name when the index differs',
      data: [{ index: 'MH', name: 'Monstrous Humanoid' }],
      query: 'monstrous-humanoid',
      expectedName: 'Monstrous Humanoid',
    },
    {
      name: 'returns undefined when no type matches',
      data: fixtureTypesData,
      query: 'dragon',
      expectedName: undefined,
    },
  ])('$name', ({ data, query, expectedName }) => {
    expect(findTypeData(data, query)?.name).toBe(expectedName);
  });
});

/* ------------------------------------------------------------------ */
/*  groupSubtypesByType                                               */
/* ------------------------------------------------------------------ */

describe('groupSubtypesByType', () => {
  const grouped = groupSubtypesByType(
    fixtureSubtypes,
    fixtureMonsters,
    fixtureTypesData
  );
  const groupByName = name => grouped.find(g => g.name === name);

  it('places subtypes under the authoritative parent type and copies type metadata', () => {
    // mind-flayer-kind's own type field is Humanoid, but its monsters are
    // listed under Aberration in typeData — the authoritative mapping wins.
    const aberration = groupByName('Aberration');
    expect(aberration.subtypes.map(s => s.index)).toEqual([
      'mind-flayer-kind',
    ]);
    expect(aberration.type).toBe('Aberration');
    expect(aberration.name).toBe('Aberration');
    expect(aberration.description).toBe('Alien creatures');
  });

  it('returns groups sorted by name, including empty groups for types with no subtypes', () => {
    expect(grouped.map(g => g.name)).toEqual([
      'Aberration',
      'Construct',
      'Elemental',
      'Fey',
      'Humanoid',
    ]);

    // Construct has no subtypes and no monsters — it still appears.
    const construct = groupByName('Construct');
    expect(construct.subtypes).toEqual([]);
    expect(construct.monstersWithoutSubtype).toEqual([]);
  });

  it('lists type monsters not covered by any subtype and sets firstMonster', () => {
    // Humanoid has goblin, bugbear, hobgoblin, kobold.
    // goblinoid covers goblin + kobold; bugbear-like covers bugbear;
    // hobgoblin is left without a subtype.
    const humanoid = groupByName('Humanoid');
    expect(humanoid.monstersWithoutSubtype.map(m => m.name)).toEqual([
      'Hobgoblin',
    ]);

    const goblinoid = humanoid.subtypes.find(s => s.index === 'goblinoid');
    expect(goblinoid.firstMonster.name).toBe('Goblin');
  });

  it('skips subtypes with no matching monsters', () => {
    // orphan-subtype references 'nonexistent-monster'; empty-subtype has
    // no monsters. Neither should appear in any group.
    const indices = grouped.flatMap(g => g.subtypes.map(s => s.index));
    expect(indices).not.toContain('orphan-subtype');
    expect(indices).not.toContain('empty-subtype');
  });

  it('returns [] when all inputs are empty', () => {
    expect(groupSubtypesByType([], [], [])).toEqual([]);
  });
});