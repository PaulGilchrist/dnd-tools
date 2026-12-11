import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { use2024Maneuvers } from '../../../../data/dataService';
import { scrollIntoView } from '../../../../data/utils';
import { slugify, normaliseIndexParam } from '../../../../utils/slug';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, setLocalStorageItem, sanitizeFilter } from '../../../../utils/localStorage';
import EmptyFilterState from '../../../common/EmptyFilterState';
import Only2024ContentNotice from '../../../common/Only2024ContentNotice';
import StateMessage from '../../../common/StateMessage';
import Maneuver2024 from './Maneuver2024';
import './Maneuvers2024.css';

/**
 * Battle Master maneuvers.
 *
 * `2024/maneuvers.json` was completely orphaned — no hook, no route, no component — even though the
 * 2024 Fighter's `superiority_dice` is rendered on its class card. This page is what makes that
 * resource legible.
 *
 * 20 maneuvers, each a name + prose description plus a mechanical summary. The only useful filter is
 * the action type, which is what distinguishes an attack rider from a reaction.
 */
const ACTION_TYPES = [
    'All',
    'attack_rider',
    'bonus_action',
    'skill_check',
    'reaction',
    'movement',
    'grant_attack',
];

// Filter defaults persisted under the UNSUFFIXED maneuversFilter key — the lane
// renders under EITHER rule version over a single shared dataset, so versioned
// suffixes don't apply (same shared-dataset semantics as monsterFilter/magicItemsFilter).
const defaultFilter = { name: '', actionType: 'All' };

function Maneuvers2024() {
    // Derive shownCard from the URL so a cold ?index= deep link expands + scrolls the card and
    // expanding writes the param back (Conditions.jsx / Races.jsx pattern). The 20 maneuvers carry no
    // `index` field — the card id is slugify(name), so both sides go through slugify/normaliseIndexParam
    // (the same keying the 2024 race/feat cards use).
    const [searchParams, setSearchParams] = useSearchParams();
    const shownCard = normaliseIndexParam(searchParams.get('index') || '');
    const filterKey = LOCAL_STORAGE_KEYS.MANEUVERS_FILTER;

    // Filter state with localStorage persistence (MagicItems effect-persist pattern):
    // load through sanitizeFilter so a corrupted/wrong-typed saved value is repaired
    // to defaults, and the change-save effect below rewrites the key on mount.
    const [filter, setFilter] = useState(() => {
        const savedFilter = getLocalStorageItem(filterKey);
        if (savedFilter) {
            try {
                return sanitizeFilter(defaultFilter, savedFilter);
            } catch (e) {
                console.error('Error parsing saved filter:', e);
            }
        }
        return { ...defaultFilter };
    });

    // Save filter on mount and whenever it changes — the unconditional mount write
    // converges storage back to clean defaults after a corrupted-key repair.
    const saveFilterToStorage = useCallback(() => {
        setLocalStorageItem(filterKey, filter);
    }, [filter, filterKey]);

    useEffect(() => {
        saveFilterToStorage();
    }, [saveFilterToStorage]);

    const { data: maneuvers, loading, error, retry } = use2024Maneuvers();

    // Scroll to the deep-linked card once data is loaded — the effect deps include the data so the
    // scroll fires after the cards render, not during the loading state (Races.jsx pattern). Only
    // scroll when the target actually exists, so a garbage ?index= is a silent no-op.
    useEffect(() => {
        if (maneuvers && maneuvers.length > 0 && shownCard) {
            const target = maneuvers.find((maneuver) => slugify(maneuver.name) === shownCard);
            if (target) {
                scrollIntoView(shownCard);
            }
        }
    }, [maneuvers, shownCard]);

    if (loading) {
        return <div className="list"><div>Loading maneuvers...</div></div>;
    }

    // A failed data fetch is NOT an empty list — distinct error state +
    // retry action (same pattern as the filter lanes). This check runs BEFORE
    // the empty-data guard below so a failed fetch shows the error state
    // instead of the misleading "No maneuvers found." (genuinely empty data
    // still keeps that message).
    if (error) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load maneuvers" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retry}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    if (!Array.isArray(maneuvers) || maneuvers.length === 0) {
        return <div className="list"><div>No maneuvers found.</div></div>;
    }

    const expandCard = (id, expanded) => {
        if (expanded) {
            setSearchParams({ index: id });
        } else {
            setSearchParams({});
        }
    };

    // Canonical-defaults reset for the filter-empty state; effect-persist lane, so
    // setFilter alone suffices — the change-save effect above persists it.
    const resetFilters = () => setFilter({ ...defaultFilter });

    const filtered = maneuvers.filter((maneuver) => {
        if (filter.actionType !== 'All' && maneuver.actionType !== filter.actionType) return false;
        if (filter.name !== '' && !maneuver.name.toLowerCase().includes(filter.name.toLowerCase())) {
            return false;
        }
        return true;
    });

    return (
        <div className="list">
            <Only2024ContentNotice />
            <div className="page-header">
                <h1 className="card-title">Maneuvers</h1>
                <div className="page-description">Battle Master fighters learn martial maneuvers — attacks and defensive options that expend a Superiority Die. You learn a number of maneuvers at certain levels, and learn more as you advance. Each die is expended to fuel a maneuver and regained when you finish a Short or Long Rest.</div>
            </div>

            {/* Same markup as the other filter forms — `filter-form` / `col-form-label` are
                existing global classes, so no new CSS is needed for the controls. */}
            <form className="filter-form">
                <label htmlFor="maneuver-name" className="col-form-label">Search</label>
                <input
                    type="text"
                    className="form-control"
                    id="maneuver-name"
                    name="name"
                    value={filter.name}
                    onChange={(e) => setFilter({ ...filter, name: e.target.value })}
                    placeholder="Search maneuvers..."
                />

                <label htmlFor="maneuver-action" className="col-form-label">Action</label>
                <select
                    name="actionType"
                    className="form-control"
                    id="maneuver-action"
                    value={filter.actionType}
                    onChange={(e) => setFilter({ ...filter, actionType: e.target.value })}
                >
                    {ACTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                            {type === 'All' ? 'All' : type.replace('_', ' ')}
                        </option>
                    ))}
                </select>
            </form>

            {/* Genuine zero-match: same empty-state UX as the spells/magic-items
                lanes (filter-empty-state parity). Renders only after the
                loading/error early returns above. */}
            {filtered.length === 0 && <EmptyFilterState subject="maneuvers" onReset={resetFilters} />}

            {filtered.map((maneuver) => {
                // The card's DOM id (and the ?index= value) is the slugified name — Maneuver2024 keys
                // its id on slugify(name), so the expand comparison and the written param must use the
                // same slug or a multi-word maneuver's deep link silently fails to resolve.
                const maneuverId = slugify(maneuver.name);
                return (
                    <Maneuver2024
                        key={maneuver.name}
                        maneuver={maneuver}
                        expand={shownCard === maneuverId}
                        onExpand={(expanded) => expandCard(maneuverId, expanded)}
                    />
                );
            })}
        </div>
    );
}

export default Maneuvers2024;