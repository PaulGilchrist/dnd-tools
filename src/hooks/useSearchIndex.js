import { useMemo } from 'react';
import { useVersionedData } from './useVersionedData';
import { useMonsters, useMagicItems, useEquipment } from '../data/dataServiceHooks';

/**
 * Flat, searchable index for the global command palette (Plan 03, item 3).
 * Built lazily — the palette component only mounts while open, so these data
 * hooks run on demand rather than at app start. Spells are version-aware;
 * monsters / magic items / equipment are shared across rule versions.
 * @returns {Array<{type: string, name: string, path: string}>}
 */
export function useSearchIndex() {
    const { data: spells } = useVersionedData('spells');
    const { data: monsters } = useMonsters();
    const { data: magicItems } = useMagicItems();
    const { data: equipment } = useEquipment();

    return useMemo(() => {
        const entries = [];
        (spells || []).forEach((spell) => {
            entries.push({ type: 'Spell', name: spell.name, path: `/spells?index=${spell.index}` });
        });
        (monsters || []).forEach((monster) => {
            entries.push({ type: 'Monster', name: monster.name, path: `/monsters/search?index=${monster.index}` });
        });
        (magicItems || []).forEach((item) => {
            entries.push({ type: 'Magic item', name: item.name, path: `/magic-items?index=${item.index}` });
        });
        (equipment || []).forEach((item) => {
            entries.push({ type: 'Equipment', name: item.name, path: `/equipment-items?index=${item.index}` });
        });
        return entries;
    }, [spells, monsters, magicItems, equipment]);
}