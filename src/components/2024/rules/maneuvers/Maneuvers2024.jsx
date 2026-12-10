import { useState } from 'react';
import { use2024Maneuvers } from '../../../../data/dataService';
import Only2024ContentNotice from '../../../common/Only2024ContentNotice';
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

function Maneuvers2024() {
    const [shownCard, setShownCard] = useState('');
    const [actionType, setActionType] = useState('All');
    const [nameFilter, setNameFilter] = useState('');

    const { data: maneuvers, loading } = use2024Maneuvers();

    if (loading) {
        return <div className="list"><div>Loading maneuvers...</div></div>;
    }

    if (!Array.isArray(maneuvers) || maneuvers.length === 0) {
        return <div className="list"><div>No maneuvers found.</div></div>;
    }

    const expandCard = (id) => setShownCard(shownCard === id ? '' : id);

    const filtered = maneuvers.filter((maneuver) => {
        if (actionType !== 'All' && maneuver.actionType !== actionType) return false;
        if (nameFilter !== '' && !maneuver.name.toLowerCase().includes(nameFilter.toLowerCase())) {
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
                    value={nameFilter}
                    onChange={(e) => setNameFilter(e.target.value)}
                    placeholder="Search maneuvers..."
                />

                <label htmlFor="maneuver-action" className="col-form-label">Action</label>
                <select
                    name="actionType"
                    className="form-control"
                    id="maneuver-action"
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value)}
                >
                    {ACTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                            {type === 'All' ? 'All' : type.replace('_', ' ')}
                        </option>
                    ))}
                </select>
            </form>

            {filtered.length === 0 && <div>No maneuvers match the current filters.</div>}

            {filtered.map((maneuver) => (
                <Maneuver2024
                    key={maneuver.name}
                    maneuver={maneuver}
                    expand={shownCard === maneuver.name}
                    onExpand={() => expandCard(maneuver.name)}
                />
            ))}
        </div>
    );
}

export default Maneuvers2024;