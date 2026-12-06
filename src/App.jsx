import React, { Suspense, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

import { RuleVersionProvider } from './context/RuleVersionContext'
import { getBaseUrl } from './data/dataService.js'
import NavTop from './components/NavTop'
import ErrorBoundary from './components/common/ErrorBoundary'
import BackToTop from './components/common/BackToTop'
import CommandPalette from './components/common/CommandPalette'
import './App.css'

// Lazy-loaded route components
const EquipmentItems = React.lazy(() => import('./components/equipment-items/EquipmentItems'));
const Locations = React.lazy(() => import('./components/Locations'));
const MagicItems = React.lazy(() => import('./components/magic-items/MagicItems'));
const Encounters = React.lazy(() => import('./components/monsters/Encounters'));
const MonsterSearch = React.lazy(() => import('./components/monsters/MonsterSearch'));
const MonsterLore = React.lazy(() => import('./components/monsters/MonsterLore'));
const Names = React.lazy(() => import('./components/names/Names'));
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
                        <Route path="/" element={<Navigate to="/spells" replace />} />
                        <Route path="/equipment-items" element={<EquipmentItems />} />
                        <Route path="/locations" element={<Locations />} />
                        <Route path="/magic-items" element={<MagicItems />} />
                        <Route path="/monsters/encounters" element={<Encounters />} />
                        <Route path="/monsters/lore" element={<MonsterLore />} />
                        <Route path="/monsters/search" element={<MonsterSearch />} />
                        <Route path="/names" element={<Names />} />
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
                        <Route path="/2024/backgrounds" element={<Navigate to="/2024/rules/backgrounds" replace />} />
                        <Route path="/2024/rules/weapon-mastery" element={<WeaponMastery2024 />} />
                        <Route path="/2024/weapon-mastery" element={<Navigate to="/2024/rules/weapon-mastery" replace />} />
                        <Route path="/2024/rules/maneuvers" element={<Maneuvers2024 />} />
                        <Route path="/2024/maneuvers" element={<Navigate to="/2024/rules/maneuvers" replace />} />

                        {/* Redirects from old /2024/ paths to unified routes */}
                        <Route path="/2024/spells" element={<Navigate to="/spells" replace />} />
                        <Route path="/2024/monsters/search" element={<Navigate to="/monsters/search" replace />} />
                        <Route path="/2024/monsters/lore" element={<Navigate to="/monsters/lore" replace />} />
                        <Route path="/2024/magic-items" element={<Navigate to="/magic-items" replace />} />
                        <Route path="/2024/rules/classes" element={<Navigate to="/rules/classes" replace />} />
                        <Route path="/2024/classes" element={<Navigate to="/rules/classes" replace />} />
                        <Route path="/2024/rules/races" element={<Navigate to="/rules/races" replace />} />
                        <Route path="/2024/races" element={<Navigate to="/rules/races" replace />} />
                        <Route path="/2024/rules/feats" element={<Navigate to="/rules/feats" replace />} />
                        <Route path="/2024/feats" element={<Navigate to="/rules/feats" replace />} />
                    </Routes>
                    </Suspense>
                    </ErrorBoundary>
                </div>
                <BackToTop />
                {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
            </BrowserRouter>
        </RuleVersionProvider>
    )
}

export default App
