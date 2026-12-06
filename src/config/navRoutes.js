const navRoutes = [
    { type: 'link', key: 'equipment', label: 'Equipment', path: '/equipment-items', icon: 'fa-shield-halved' },
    { type: 'link', key: 'locations', label: 'Locations', path: '/locations', icon: 'fa-map-location-dot' },
    { type: 'link', key: 'magic-items', label: 'Magic Items', path: '/magic-items', icon: 'fa-wand-sparkles' },
    {
        type: 'dropdown',
        key: 'monsters',
        label: 'Monsters',
        icon: 'fa-dragon',
        items: [
            { label: 'Encounters', path: '/monsters/encounters', icon: 'fa-people-group' },
            { label: 'Lore', path: '/monsters/lore', icon: 'fa-scroll' },
            { label: 'Search', path: '/monsters/search', icon: 'fa-magnifying-glass' },
        ],
    },
    { type: 'link', key: 'names', label: 'Names', path: '/names', icon: 'fa-signature' },
    {
        type: 'dropdown',
        key: 'rules',
        label: 'Rules',
        icon: 'fa-book-open',
        items: [
            { label: 'General', path: '/rules/general', icon: 'fa-book' },
            { label: 'Abilities', path: '/rules/ability-scores', icon: 'fa-dumbbell' },
            { label: 'Backgrounds', path: '/2024/backgrounds', requiredVersion: '2024', icon: 'fa-id-badge' },
            { label: 'Classes', path: '/rules/classes', icon: 'fa-chess-knight' },
            { label: 'Conditions', path: '/rules/conditions', icon: 'fa-triangle-exclamation' },
            { label: 'Feats', path: '/rules/feats', icon: 'fa-bolt' },
            { label: 'Fighting Styles', path: '/rules/fighting-styles', icon: 'fa-shield' },
            { label: 'Maneuvers', path: '/2024/maneuvers', requiredVersion: '2024', icon: 'fa-chess-rook' },
            { label: 'Races', path: '/rules/races', icon: 'fa-users' },
            { label: 'Weapon Mastery', path: '/2024/weapon-mastery', requiredVersion: '2024', icon: 'fa-hand-fist' },
            { label: 'Wild Magic Surge', path: '/rules/wild-magic-surge', icon: 'fa-hurricane' },
        ],
    },
    { type: 'link', key: 'spells', label: 'Spells', path: '/spells', icon: 'fa-hat-wizard' },
];

export default navRoutes;