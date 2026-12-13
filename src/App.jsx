import React, { Suspense, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import { RuleVersionProvider } from './context/RuleVersionContext'
import { getBaseUrl } from './data/dataService.js'
import NavTop from './components/NavTop'
import ErrorBoundary from './components/common/ErrorBoundary'
import BackToTop from './components/common/BackToTop'
import DiceRoller from './components/dice-roller/DiceRoller'
import CommandPalette from './components/common/CommandPalette'
import NotFound from './components/common/NotFound'
import LegacyRedirect from './components/common/LegacyRedirect'
import './App.css'

// Lazy-loaded route components
const EquipmentItems = React.lazy(() => import('./components/equipment-items/EquipmentItems'));
const Locations = React.lazy(() => import('./components/Locations'));
const MagicItems = React.lazy(() => import('./components/magic-items/MagicItems'));
const MonsterSearch = React.lazy(() => import('./components/monsters/MonsterSearch'));
const MonsterLore = React.lazy(() => import('./components/monsters/MonsterLore'));
const Rules = React.lazy(() => import('./components/rules/Rules'));
const AbilityScores = React.lazy(() => import('./components/rules/AbilityScores'));
const PlayerClasses = React.lazy(() => import('./components/rules/player-classes/PlayerClasses'));
const Conditions = React.lazy(() => import('./components/rules/Conditions'));
const Feats = React.lazy(() => import('./components/rules/Feats'));
const Races = React.lazy(() => import('./components/rules/Races'));
const Spells = React.lazy(() => import('./components/spells/Spells'));
const Backgrounds2024 = React.lazy(() => import('./components/2024/rules/Backgrounds2024'));
const WeaponMastery2024 = React.lazy(() => import('./components/2024/WeaponMastery2024'));
const Maneuvers2024 = React.lazy(() => import('./components/2024/rules/maneuvers/Maneuvers2024'));
const FightingStyles = React.lazy(() => import('./components/rules/FightingStyles'));
const WildMagicSurge = React.lazy(() => import('./components/rules/WildMagicSurge'));

function App() {
    // Get the base path - Vite sets BASE_URL based on vite.config.js
    // Using lazy evaluation to avoid issues in test environments
    const base = getBaseUrl() || '/';

    const [paletteOpen, setPaletteOpen] = useState(false);

    // Cmd/Ctrl-K toggles the global search palette (Plan 03, item 3).
    useEffect(() => {
        const onKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setPaletteOpen((open) => !open);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <RuleVersionProvider>
            <BrowserRouter basename={base}>
                <NavTop onOpenSearch={() => setPaletteOpen(true)} />
                <div className="main-content">
                    {/* Redirect root to spells, matching Angular routing */}
                    <ErrorBoundary>
                    <Suspense fallback={<div className="text-center p-4">Loading...</div>}>
                        <Routes>
                        <Route path="/" element={<LegacyRedirect to="/spells" />} />
                        {/* Bare nav keys / dropdown parents that are not lanes:
                            redirect to the canonical route (run-63 QA backlog).
                            Version-agnostic like the root redirect — LegacyRedirect
                            only auto-switches for /2024/* sources, so these never
                            touch ruleVersion. */}
                        <Route path="/monsters" element={<LegacyRedirect to="/monsters/search" />} />
                        <Route path="/equipment" element={<LegacyRedirect to="/equipment-items" />} />
                        <Route path="/equipment-items" element={<EquipmentItems />} />
                        <Route path="/locations" element={<Locations />} />
                        <Route path="/magic-items" element={<MagicItems />} />
                        <Route path="/monsters/lore" element={<MonsterLore />} />
                        <Route path="/monsters/search" element={<MonsterSearch />} />
                        <Route path="/rules/general" element={<Rules />} />
                        <Route path="/rules/ability-scores" element={<AbilityScores />} />
                        <Route path="/rules/classes" element={<PlayerClasses />} />
                        <Route path="/rules/conditions" element={<Conditions />} />
                        <Route path="/rules/feats" element={<Feats />} />
                        <Route path="/rules/races" element={<Races />} />
                        <Route path="/rules/fighting-styles" element={<FightingStyles />} />
                        <Route path="/rules/wild-magic-surge" element={<WildMagicSurge />} />
                        <Route path="/spells" element={<Spells />} />
                        {/* 2024-only features (no 5e equivalent) */}
                        <Route path="/2024/rules/backgrounds" element={<Backgrounds2024 />} />
                        <Route path="/2024/backgrounds" element={<LegacyRedirect to="/2024/rules/backgrounds" />} />
                        <Route path="/2024/rules/weapon-mastery" element={<WeaponMastery2024 />} />
                        <Route path="/2024/weapon-mastery" element={<LegacyRedirect to="/2024/rules/weapon-mastery" />} />
                        <Route path="/2024/rules/maneuvers" element={<Maneuvers2024 />} />
                        <Route path="/2024/maneuvers" element={<LegacyRedirect to="/2024/rules/maneuvers" />} />

                        {/* Redirects from old /2024/ paths to unified routes */}
                        <Route path="/2024/spells" element={<LegacyRedirect to="/spells" />} />
                        <Route path="/2024/monsters/search" element={<LegacyRedirect to="/monsters/search" />} />
                        <Route path="/2024/monsters/lore" element={<LegacyRedirect to="/monsters/lore" />} />
                        <Route path="/2024/magic-items" element={<LegacyRedirect to="/magic-items" />} />
                        <Route path="/2024/rules/classes" element={<LegacyRedirect to="/rules/classes" />} />
                        <Route path="/2024/classes" element={<LegacyRedirect to="/rules/classes" />} />
                        <Route path="/2024/rules/races" element={<LegacyRedirect to="/rules/races" />} />
                        <Route path="/2024/races" element={<LegacyRedirect to="/rules/races" />} />
                        <Route path="/2024/rules/feats" element={<LegacyRedirect to="/rules/feats" />} />
                        <Route path="/2024/feats" element={<LegacyRedirect to="/rules/feats" />} />

                        {/* Catch-all: unknown routes get a "Page not found" state */}
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                    </Suspense>
                    </ErrorBoundary>
                </div>
                <BackToTop />
                <DiceRoller />
                {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
            </BrowserRouter>
        </RuleVersionProvider>
    )
}

export default App
