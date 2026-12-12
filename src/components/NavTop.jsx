import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useRuleVersion } from '../context/RuleVersionContext';
import { useTheme } from '../context/ThemeContext';
import { LOCAL_STORAGE_KEYS, getLocalStorageString, setLocalStorageString, removeLocalStorageItem } from '../utils/localStorage';
import useRouteInfo from '../hooks/useRouteInfo';
import './NavTop.css';

function NavTop({ onOpenSearch }) {
    const { ruleVersion, setRuleVersion } = useRuleVersion();
    const { theme, toggleTheme } = useTheme();
    const { navRoutes, setSelected, showDropdown, handleSetSelected, isDropdownActive } = useRouteInfo(ruleVersion);

    useEffect(() => {
        const url = getLocalStorageString(LOCAL_STORAGE_KEYS.URL);
        if (url) {
            removeLocalStorageItem(LOCAL_STORAGE_KEYS.URL);
        }
    }, []);

    const setRuleVersionValue = (newVersion) => {
        setLocalStorageString(LOCAL_STORAGE_KEYS.RULE_VERSION, newVersion);
        setRuleVersion(newVersion);
    };

    return (
        <nav className="navbar navbar-dark navbar-expand-md fixed-top">
            <NavLink 
                to="/" 
                className="navbar-brand ms-2"
                end
            >
                D&D Tools
            </NavLink>
            <button 
                className="navbar-toggler" 
                type="button" 
                data-bs-toggle="collapse" 
                data-bs-target="#navbarSupportedContent"
                aria-label="Toggle navigation"
                aria-expanded={false}
            >
                <span className="navbar-toggler-icon"></span>
            </button>
            <div className="collapse navbar-collapse" id="navbarSupportedContent">
                <ul className="navbar-nav">
                    {navRoutes.map((item) => {
                        if (item.type === 'link') {
                            return (
                                <li className="nav-item" key={item.key}>
                                    <NavLink 
                                        to={item.path} 
                                        className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
                                    >
                                        {item.icon && <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i>} {item.label}
                                    </NavLink>
                                </li>
                            );
                        }

                        if (item.type === 'dropdown') {
                            const dropdownId = `navbarDropdown${item.key.charAt(0).toUpperCase() + item.key.slice(1)}`;
                            return (
                                <li className="nav-item dropdown" key={item.key}>
                                    <a 
                                        className={`nav-link dropdown-toggle ${isDropdownActive(item.key) || showDropdown(item.key) ? 'active' : ''}`}
                                        href="#"
                                        id={dropdownId}
                                        role="button"
                                        aria-expanded={showDropdown(item.key)}
                                        onClick={(e) => { 
                                            e.preventDefault(); 
                                            handleSetSelected(item.key); 
                                        }}
                                    >
                                        {item.icon && <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i>} {item.label}
                                    </a>
                                    <ul 
                                        className={`dropdown-menu ${showDropdown(item.key) ? 'show' : ''}`}
                                        aria-labelledby={dropdownId}
                                    >
                                        {item.items.map(dropdownItem => (
                                            <li key={dropdownItem.path}>
                                                <NavLink 
                                                    to={dropdownItem.path}
                                                    className={({ isActive }) => `dropdown-item ${isActive ? 'active' : ''}`}
                                                    onClick={() => setSelected('')}
                                                >
                                                    {dropdownItem.icon && <i className={`fa-solid ${dropdownItem.icon}`} aria-hidden="true"></i>} {dropdownItem.label}
                                                </NavLink>
                                            </li>
                                        ))}
                                    </ul>
                                </li>
                            );
                        }

                        return null;
                    })}
                </ul>
                <div className="navTop-dropdown-spell-version">
                    <div className="navTop-version-toggle" role="group" aria-label="Select rule version">
                        <button
                            type="button"
                            className={`navTop-version-btn${ruleVersion === '5e' ? ' active' : ''}`}
                            aria-pressed={ruleVersion === '5e'}
                            onClick={() => setRuleVersionValue('5e')}
                        >
                            5e
                        </button>
                        <button
                            type="button"
                            className={`navTop-version-btn${ruleVersion === '2024' ? ' active' : ''}`}
                            aria-pressed={ruleVersion === '2024'}
                            onClick={() => setRuleVersionValue('2024')}
                        >
                            2024
                        </button>
                    </div>
                    <button
                        type="button"
                        className="navTop-search-toggle"
                        onClick={onOpenSearch}
                        aria-label="Search"
                        title="Search (Ctrl/Cmd-K)"
                    >
                        <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                    </button>
                    {/* Dynamic name carries the CURRENT theme for assistive tech
                        (the icon swap is visual-only); title keeps the action cue. */}
                    <button
                        type="button"
                        className="navTop-theme-toggle"
                        onClick={toggleTheme}
                        aria-label={`Theme: ${theme}`}
                        title="Toggle theme"
                    >
                        <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} aria-hidden="true"></i>
                    </button>
                </div>
            </div>
        </nav>
    );
}

export default NavTop;
