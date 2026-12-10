import { useWeaponMastery2024 } from '../../data/dataService';
import Only2024ContentNotice from '../common/Only2024ContentNotice';
import './WeaponMastery2024.css';

function WeaponMastery2024() {
    const { data: weaponsData, loading: weaponsLoading } = useWeaponMastery2024();

    if (weaponsLoading) {
        return <div className="list"><div>Loading weapon masteries...</div></div>;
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
                <div key={weapon.name} className="weapon-mastery-item" id={weapon.name}>
                    <div className="weapon-mastery-name">{weapon.name}</div>
                    <div className="weapon-mastery-description">{weapon.description}</div>
                </div>
            ))}
        </div>
    );
}

export default WeaponMastery2024;