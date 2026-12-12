import SelectFilter from '../../../components/monsters/SelectFilter';
import NameInput from '../../../components/monsters/NameInput';
import { BOOKMARKED_FILTER_OPTIONS } from '../../../utils/bookmarkedFilter';
import { MONSTER_SIZE_OPTIONS, MONSTER_TYPE_OPTIONS } from '../../../utils/monsterFilterOptions';

// The Size/Type option vocabularies are shared with the URL boundary
// (monsterFilterUrl.js paramsToFilter clamps) via monsterFilterOptions.js —
// the form and the clamps cannot drift. The type vocabulary must cover every
// `type` value in the consolidated monsters.json (the useMonsterFilter
// predicate is a case-insensitive exact match). Swarm joined on 2026-12-11
// with the upstream normalization of "swarm of Tiny beasts" into "Swarm"
// (dnd-tools QA bug-monster-type-filter-vocabulary); drift is locked two-way
// by Monster2024FilterControls.typeVocabulary.test.jsx.

/**
 * Monster2024FilterControls component - Filter controls for 2024 monsters
 * @param {object} filter - Current filter state
 * @param {function} updateFilter - Function to update filter state
 */
function Monster2024FilterControls({ filter, updateFilter }) {
    const handleBookmarkedChange = (value) => {
        updateFilter('bookmarked', value);
    };

    const handleSizeChange = (value) => {
        updateFilter('size', value);
    };

    const handleTypeChange = (value) => {
        updateFilter('type', value);
    };

    // CR inputs use step="0.25", so fractional values (0.5, 2.5…) must survive
    // intact — parseInt would truncate them. An emptied field stores '' (not
    // NaN, which serializes to null); useMonsterFilter's showMonster treats ''
    // as the documented default (0 for mins, 30 for CR max, 155000 for XP max
    // — the consolidated dataset's max XP).
    const handleChallengeMinChange = (value) => {
        updateFilter('challengeRatingMin', value === '' ? '' : Number(value));
    };

    const handleChallengeMaxChange = (value) => {
        updateFilter('challengeRatingMax', value === '' ? '' : Number(value));
    };

    const handleXpMinChange = (value) => {
        updateFilter('xpMin', value === '' ? '' : Number(value));
    };

    const handleXpMaxChange = (value) => {
        updateFilter('xpMax', value === '' ? '' : Number(value));
    };

    return (
        <>
            {/* Name */}
            <NameInput
                filter={filter}
                updateFilter={updateFilter}
            />

            {/* Size */}
            <SelectFilter
                label="Size"
                name="size"
                value={filter.size ?? 'All'}
                options={MONSTER_SIZE_OPTIONS}
                onChange={handleSizeChange}
            />

            {/* Type */}
            <SelectFilter
                label="Type"
                name="type"
                value={filter.type ?? 'All'}
                options={MONSTER_TYPE_OPTIONS}
                onChange={handleTypeChange}
            />

            {/* Challenge Rating */}
            <label htmlFor="challengeRatingMin" className="col-form-label">Challenge Rating</label>
            <div className="row">
                <div className="col">
                    <input
                        type="number"
                        className="form-control"
                        id="challengeRatingMin"
                        name="challengeRatingMin"
                        value={filter.challengeRatingMin ?? ''}
                        onChange={(e) => handleChallengeMinChange(e.target.value)}
                        min="0"
                        max="30"
                        step="0.25"
                        placeholder="min"
                    />
                </div>
                <div className="col">
                    <input
                        type="number"
                        className="form-control"
                        id="challengeRatingMax"
                        name="challengeRatingMax"
                        value={filter.challengeRatingMax ?? ''}
                        onChange={(e) => handleChallengeMaxChange(e.target.value)}
                        min="0"
                        max="30"
                        step="0.25"
                        placeholder="max"
                    />
                </div>
            </div>

            {/* XP Range */}
            <label htmlFor="xpMin" className="col-form-label">XP Range</label>
            <div className="row">
                <div className="col">
                    <input
                        type="number"
                        className="form-control"
                        id="xpMin"
                        name="xpMin"
                        value={filter.xpMin ?? ''}
                        onChange={(e) => handleXpMinChange(e.target.value)}
                        min="0"
                        max="155000"
                        step="25"
                        placeholder="min"
                    />
                </div>
                <div className="col">
                    <input
                        type="number"
                        className="form-control"
                        id="xpMax"
                        name="xpMax"
                        value={filter.xpMax ?? ''}
                        onChange={(e) => handleXpMaxChange(e.target.value)}
                        min="0"
                        max="155000"
                        step="25"
                        placeholder="max"
                    />
                </div>
            </div>

            {/* Bookmarked — the shared 3-option vocabulary (bookmarkedFilter.js)
                the sibling lanes' forms render from, so the URL-boundary
                bookmarked clamp cannot drift from this select. */}
            <SelectFilter
                label="Bookmarked"
                name="bookmarked"
                value={filter.bookmarked ?? 'All'}
                options={BOOKMARKED_FILTER_OPTIONS}
                onChange={handleBookmarkedChange}
            />
        </>
    );
}

export default Monster2024FilterControls;

