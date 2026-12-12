// Centralized localStorage keys to avoid typos and collisions
// These are BASE keys. Use getVersionedStorageKey() to get the versioned variant.
export const LOCAL_STORAGE_KEYS = {
  // Monsters
  MONSTERS_BOOKMARKED: 'monstersBookmarked',
  MONSTER_FILTER: 'monsterFilter',

  // Spells
  SPELL_FILTER: 'spellFilter',
  SPELLS_KNOWN: 'spellsKnown',
  SPELLS_PREPARED: 'spellsPrepared',
  SPELLS_BOOKMARKED: 'spellsBookmarked',

  // Magic Items
  MAGIC_ITEMS_FILTER: 'magicItemsFilter',
  MAGIC_ITEMS_BOOKMARKED: 'magicItemsBookmarked',

  // Equipment Items
  EQUIPMENT_ITEMS_FILTER: 'equipmentItemsFilter',
  EQUIPMENT_ITEMS_BOOKMARKED: 'equipmentItemsBookmarked',

  // Feats
  FEAT_FILTER: 'featFilter',

  // Maneuvers — UNSUFFIXED by design: the lane renders under EITHER rule version
  // over a single shared dataset, so versioned suffixes don't apply (same
  // shared-dataset semantics as MONSTER_FILTER / MAGIC_ITEMS_FILTER).
  MANEUVERS_FILTER: 'maneuversFilter',

  // Navigation / App
  URL: 'url',
  RULE_VERSION: 'ruleVersion',
  // Theme — same key as dnd-campaign-suite so the two apps agree on the value.
  THEME: 'theme',

  // Dice roller — sound effects on/off. UNSUFFIXED by design: the tray is a
  // single shared UI lane, so versioned suffixes don't apply (same
  // shared-lane semantics as MANEUVERS_FILTER). Absent key = sound on.
  DICE_SOUND_ENABLED: 'diceSoundEnabled'
};

// Generate a versioned storage key from a base key and rule version
// - '5e' or undefined/null returns the base key as-is
// - '2024' appends '2024' to the base key
// Example: getVersionedStorageKey('spellFilter', '2024') -> 'spellFilter2024'
// Example: getVersionedStorageKey('spellsKnown', '5e') -> 'spellsKnown'
export const getVersionedStorageKey = (baseKey, ruleVersion) => {
  if (ruleVersion === '2024') {
    return `${baseKey}2024`;
  }
  return baseKey;
};

// Map over an object of base keys, applying versioning to each value
// Example: getVersionedStorageKeys({ known: 'spellsKnown', prepared: 'spellsPrepared' }, '2024')
//   -> { known: 'spellsKnown2024', prepared: 'spellsPrepared2024' }
export const getVersionedStorageKeys = (baseKeys, ruleVersion) => {
  const keys = {};
  for (const [name, baseKey] of Object.entries(baseKeys)) {
    keys[name] = getVersionedStorageKey(baseKey, ruleVersion);
  }
  return keys;
};

/**
 * Sanitize a saved filter object by filling missing/null values with defaults
 * AND repairing wrong-typed values. This prevents React warnings about null
 * `value` props on `<input>` elements when localStorage contains incomplete
 * or corrupted filter data, and prevents lane predicates from receiving a
 * value whose type breaks their string/number methods (e.g. a hand-edited or
 * foreign-app `name: 123` crashing `filter.name.toLowerCase()` into the
 * ErrorBoundary). Object-shaped counterpart to getLocalStorageList.
 *
 * Type contract per default key:
 * - string default: a saved string is kept; anything else -> default
 * - number default: a finite saved number is kept; the empty string '' is
 *   kept too (the monster CR/XP inputs persist '' when the field is cleared
 *   — the 2026-12-09 parseInt fix — and consumers map '' to their default);
 *   NaN/Infinity and any other type -> default
 *
 * Repaired keys are console.warn'd once so hand-edits stay discoverable
 * (same philosophy as getLocalStorageList's wrong-type warning).
 *
 * @param {Object} defaults - The default filter values (all keys must be present)
 * @param {Object|null} saved - The saved filter loaded from localStorage
 * @returns {Object} A cleaned filter object: default keys only, no null/undefined
 *   or wrong-typed values
 */
export function sanitizeFilter(defaults, saved) {
  if (!saved) return { ...defaults };
  const result = { ...defaults };
  const repairedKeys = [];
  for (const key of Object.keys(defaults)) {
    if (!Object.prototype.hasOwnProperty.call(saved, key)) continue;
    const value = saved[key];
    if (value == null) continue;
    const defaultType = typeof defaults[key];
    if (typeof value !== defaultType) {
      if (defaultType === 'number' && value === '') {
        // Cleared-numeric-input sentinel — type-correct for a number default.
        result[key] = value;
      } else {
        repairedKeys.push(key);
      }
      continue;
    }
    if (defaultType === 'number' && !Number.isFinite(value)) {
      // NaN is reachable without JSON (paramsToFilter's Number('abc'));
      // JSON itself stores NaN/Infinity as null, caught above.
      repairedKeys.push(key);
      continue;
    }
    result[key] = value;
  }
  if (repairedKeys.length > 0) {
    console.warn(
      `sanitizeFilter: ignoring wrong-typed saved value(s) [${repairedKeys.join(', ')}] — using defaults.`
    );
  }
  return result;
}

/**
 * True when a saved filter value must be rewritten from the cleaned in-memory
 * filter: nothing saved yet, or the saved object differs from it — wrong-typed
 * values repaired by sanitizeFilter, null-filled fields, the legacy bookmarked
 * normalization, missing keys, or stale keys sanitizeFilter dropped. Filter
 * values are flat primitives, so a shallow scan is exact; the key-count check
 * catches extra stale keys the value scan cannot see. Non-object saved values
 * (hand-edited JSON like `5` or `"abc"`) yield mismatched keys -> true.
 *
 * The write-through lanes (equipment, 2024 feats) use this to converge storage
 * with the UI on mount — the same convergence the effect-persist lanes
 * (spells/monsters/magic-items) get from their unconditional mount write.
 * Compare-before-write keeps the rewrite idempotent (no write loops).
 *
 * @param {Object|null} savedFilter - The filter object loaded from localStorage
 * @param {Object} filter - The cleaned in-memory filter (sanitizeFilter output)
 * @returns {boolean} true when the saved value should be rewritten
 */
export function savedFilterNeedsRewrite(savedFilter, filter) {
  if (!savedFilter) return true;
  const filterKeys = Object.keys(filter);
  if (Object.keys(savedFilter).length !== filterKeys.length) return true;
  return filterKeys.some((key) => filter[key] !== savedFilter[key]);
}

// Helper functions for localStorage operations
export const getLocalStorageItem = (key) => {
  try {
    const item = localStorage.getItem(key);
    if (item) {
      return JSON.parse(item);
    }
    return null;
  } catch (error) {
    // WARN not ERROR: a corrupt (non-JSON) value is expected and self-healing —
    // this guard returns null, the lane renders defaults, and the mount rewrite
    // converges the key. Matches the sibling guarded paths (getLocalStorageList /
    // sanitizeFilter warn); ERROR would trip console monitors on a recoverable state.
    console.warn(`Error reading localStorage key "${key}":`, error);
    return null;
  }
};

/**
 * Read a localStorage key that must hold an array of strings (e.g. known/
 * prepared spell lists, bookmarked index lists). Wrong-type values — hand-
 * edited, or written by another app on the shared origin — fall back to []
 * instead of being spread character-by-character into the list on the first
 * mutation. Array-shaped counterpart to sanitizeFilter (for filter objects).
 *
 * @param {string} key
 * @returns {Array} the stored array, or [] when missing, malformed, or wrong-type
 */
export const getLocalStorageList = (key) => {
  const value = getLocalStorageItem(key);
  if (value == null) return [];
  if (!Array.isArray(value)) {
    console.warn(`localStorage key "${key}" does not hold an array; ignoring stored value.`);
    return [];
  }
  return value;
};

export const setLocalStorageItem = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Error writing to localStorage key "${key}":`, error);
  }
};

export const removeLocalStorageItem = (key) => {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error(`Error removing localStorage key "${key}":`, error);
  }
};

// Convenience wrapper for string values (non-JSON)
export const setLocalStorageString = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.error(`Error writing string to localStorage key "${key}":`, error);
  }
};

export const getLocalStorageString = (key) => {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    console.error(`Error reading string from localStorage key "${key}":`, error);
    return null;
  }
};