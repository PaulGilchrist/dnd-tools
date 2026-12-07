import { useState, useEffect, useCallback } from 'react';
import { useNames, useBuildingNames } from '../../data/dataService';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, setLocalStorageItem, sanitizeFilter } from '../../utils/localStorage';
import { useBookmarks } from '../../hooks/useBookmarks';
import './Names.css';
import NameFilterForm from './NameFilterForm';
import NameListTable from './NameListTable';

// The name banks are keyed by display name ("Half-Elf"), but a filter saved while the data was
// still an array of { index, name } entries stores a slug ("half-elf"). Compare on the letters
// alone so a saved selection survives the change instead of silently resetting to Select.
const normalizeKey = (value) => String(value ?? '').toLowerCase().replace(/[^a-z]/g, '');

const resolveIndex = (keys, saved) => {
    if (!saved || saved === 'Select') return saved;
    if (keys.includes(saved)) return saved;
    const target = normalizeKey(saved);
    return keys.find((key) => normalizeKey(key) === target) ?? '';
};

function Names() {
    const [names, setNames] = useState({});
    const [buildings, setBuildings] = useState({});
    const [namesUsed, setNamesUsed] = useState([]);
    const { isBookmarked, toggle: toggleBookmark } = useBookmarks(LOCAL_STORAGE_KEYS.NAMES_BOOKMARKED);
    const [shownNames, setShownNames] = useState({
        familyType: null,
        firstNames: [],
        lastNames: []
    });
    const [filter, setFilter] = useState({
        index: '',
        type: 'Select', // race or building
        sex: 'Select',
        used: 'All'
    });

    // Fetch data
    const { data: namesData, loading } = useNames();
    const { data: buildingsData, loading: buildingsLoading } = useBuildingNames();

    const getNames = useCallback((currentFilter) => {
        const filterToUse = currentFilter || filter;

        // Only proceed if we have a valid index selection
        if (!filterToUse.index || filterToUse.index === '' || filterToUse.index === 'Select') {
            return;
        }

        const isBuilding = filterToUse.type === 'building';
        const availableNames = (isBuilding ? buildings : names)[filterToUse.index];
        if (!availableNames) {
            return;
        }

        // Reset only once there is something to show. Clearing up front let a call that early-
        // returns blank a table another call had already rendered — the mount effect defers a
        // no-arg getNames behind setTimeout(0) whose closure still holds the pre-load `names`, so
        // it fired after the filter-change effect and wiped a restored selection.
        setShownNames({
            familyType: null,
            firstNames: [],
            lastNames: []
        });

        let firstNames = [];
        let lastNames = [];

        switch (filterToUse.type) {
            case 'building':
                // building-names.json: two columns rather than male/female.
                firstNames = availableNames.first || [];
                lastNames = availableNames.second || [];
                break;
            case 'race':
                firstNames = filterToUse.sex === 'female' ? availableNames.female : availableNames.male;
                if (availableNames.familyType) {
                    lastNames = availableNames.family || [];
                    setShownNames(prev => ({ ...prev, familyType: availableNames.familyType }));
                }
                break;
            default:
                firstNames = [];
                lastNames = [];
        }

        switch (filterToUse.used) {
            case 'available':
                setShownNames(prev => ({
                    ...prev,
                    firstNames: (firstNames || []).filter(n => !namesUsed.includes(n)),
                    lastNames: (lastNames || []).filter(n => !namesUsed.includes(n))
                }));
                break;
            case 'used':
                setShownNames(prev => ({
                    ...prev,
                    firstNames: (firstNames || []).filter(n => namesUsed.includes(n)),
                    lastNames: (lastNames || []).filter(n => namesUsed.includes(n))
                }));
                break;
            default:
                setShownNames(prev => ({
                    ...prev,
                    firstNames: firstNames || [],
                    lastNames: lastNames || []
                }));
        }
    }, [filter, names, buildings, namesUsed]);

    const filterChanged = (newFilter) => {
        // if the index no longer matches the type, change it
        setFilter(newFilter);
        setLocalStorageItem(LOCAL_STORAGE_KEYS.NAMES_FILTER, newFilter);
        getNames(newFilter);
    };

    const isNameUsed = (name) => {
        return namesUsed.includes(name);
    };

    const toggleUsed = (name) => {
        // If the name is in the list, remove it otherwise add it
        setNamesUsed(prev => {
            const index = prev.indexOf(name);
            let newUsed;
            if (index === -1) {
                newUsed = [...prev, name];
            } else {
                newUsed = prev.filter(n => n !== name);
            }
            setLocalStorageItem(LOCAL_STORAGE_KEYS.NAMES_USED, newUsed);
            return newUsed;
        });
    };

    useEffect(() => {
        // Initialization guard: only run when namesData is first loaded and names haven't been set yet
        if (!namesData || Object.keys(namesData).length === 0 || Object.keys(names).length > 0) {
            return;
        }

        // eslint-disable-next-line react-hooks/set-state-in-effect
        setNames(namesData);

        // Set search filters from localStorage
        const filterJson = getLocalStorageItem(LOCAL_STORAGE_KEYS.NAMES_FILTER);
        if (filterJson) {
            const savedFilter = filterJson;

            // Set used names from localStorage first
            const namesUsedJson = getLocalStorageItem(LOCAL_STORAGE_KEYS.NAMES_USED);
            if (namesUsedJson != null) {
                setNamesUsed(namesUsedJson);
            }

            // Set the filter and then call getNames if we have valid selections
            const namesDefaultFilter = { index: '', type: 'Select', sex: 'Select', used: 'All' };
            const restored = sanitizeFilter(namesDefaultFilter, savedFilter);
            // A slug saved while the data was still an array ("half-elf") no longer matches a
            // display-name key ("Half-Elf"); resolve it once so the selection is not silently lost.
            const restoredKeys = restored.type === 'building'
                ? Object.keys(buildingsData || {})
                : Object.keys(namesData);
            const resolvedFilter = { ...restored, index: resolveIndex(restoredKeys, restored.index) };
            setFilter(resolvedFilter);

            // One deferred call either way — it closes over the pre-setFilter value and early-
            // returns on an empty index, so a restored selection is driven by the effect below.
            setTimeout(() => getNames(), 0);
        } else {
            setLocalStorageItem(LOCAL_STORAGE_KEYS.NAMES_FILTER, filter);
            setTimeout(() => getNames(), 0);
        }
    }, [namesData, buildingsData, getNames]);

    // building-names.json is fetched independently of npc-names.json; land it the moment it arrives
    // so a slow or failed second file cannot block the race list.
    useEffect(() => {
        if (buildingsData) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setBuildings(buildingsData);
        }
    }, [buildingsData]);

    useEffect(() => {
        // Call getNames when filter changes after initial load
        if (Object.keys(names).length > 0 && filter.index !== '') {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            getNames();
        }
    }, [filter, names, getNames]);

    if (loading || buildingsLoading) {
        return <div className="list"><div>Loading names...</div></div>;
    }

    return (
        <div className="names-table">
            <NameFilterForm
                filter={filter}
                setFilter={setFilter}
                filterChanged={filterChanged}
                names={names}
                buildings={buildings}
            />
            <br/>
            {shownNames.firstNames && shownNames.firstNames.length > 0 && (
                <NameListTable
                    filter={filter}
                    shownNames={shownNames}
                    isNameUsed={isNameUsed}
                    toggleUsed={toggleUsed}
                    isBookmarked={isBookmarked}
                    toggleBookmark={toggleBookmark}
                />
            )}
        </div>
    );
}

export default Names;

