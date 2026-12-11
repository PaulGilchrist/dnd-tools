import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useWeaponMastery2024 } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';
import { slugify, normaliseIndexParam } from '../../utils/slug';
import Only2024ContentNotice from '../common/Only2024ContentNotice';
import StateMessage from '../common/StateMessage';
import './WeaponMastery2024.css';

function WeaponMastery2024() {
    const { data: weaponsData, loading: weaponsLoading, error: weaponsError, retry: retryWeapons } = useWeaponMastery2024();

    // Flat-lane deep link: the command palette writes ?index=<slug> for Weapon mastery
    // results (useSearchIndex.js), so the lane consumes the param like its card-lane
    // siblings (Maneuvers2024 pattern) — minus the expand, since a flat item has no body.
    // normaliseIndexParam (= slugify) keeps reads case/space tolerant, matching the
    // races/maneuvers/backgrounds lanes.
    const [searchParams] = useSearchParams();
    const deepLinkTarget = normaliseIndexParam(searchParams.get('index') || '');

    // Scroll to the deep-linked item once data is loaded — the effect deps include the
    // data so the scroll fires after the items render, not during the loading state
    // (Maneuvers2024/Races pattern). Only scroll when the target resolves against the
    // rendered roster, so a garbage/dead ?index= is a silent no-op.
    useEffect(() => {
        if (weaponsData && weaponsData.length > 0 && deepLinkTarget) {
            const target = weaponsData.find((weapon) => slugify(weapon.name) === deepLinkTarget);
            if (target) {
                scrollIntoView(deepLinkTarget);
            }
        }
    }, [weaponsData, deepLinkTarget]);

    if (weaponsLoading) {
        return <div className="list"><div>Loading weapon masteries...</div></div>;
    }

    // A failed data fetch is NOT an empty list — distinct error state +
    // retry action (same pattern as the filter lanes). This lane previously
    // CRASHED to the full-page ErrorBoundary on a failed fetch (unguarded
    // weaponsData.map on null); the early return replaces that crash.
    if (weaponsError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load weapon masteries" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryWeapons}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    return (
        <div className="list">
            {/* Above the page-header, matching the sibling pages' top-of-page banner placement. */}
            <Only2024ContentNotice />
            {/* Same page-header pattern as Backgrounds2024 / Maneuvers2024 — global classes, no new CSS. */}
            <div className="page-header">
                <h1 className="card-title">Weapon Mastery</h1>
                <div className="page-description">Weapon masteries are special properties granted by certain weapons. When you attack with a weapon that has a mastery, its effect applies — most trigger on a hit, while Graze triggers on a miss.</div>
            </div>
            {weaponsData.map((weapon) => (
                // id is slugify(name) (same convention as FightingStyles/Maneuvers2024): raw
                // display names can carry whitespace, which is invalid in an HTML id. All 8
                // current names are single-word, so today's slugs read identically — the
                // convention keeps a multi-word upstream addition valid. The display name
                // still renders verbatim below.
                <div key={weapon.name} className="weapon-mastery-item" id={slugify(weapon.name)}>
                    <div className="weapon-mastery-name">{weapon.name}</div>
                    <div className="weapon-mastery-description">{weapon.description}</div>
                </div>
            ))}
        </div>
    );
}

export default WeaponMastery2024;