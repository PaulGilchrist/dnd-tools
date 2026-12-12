import { useEffect } from 'react';
import { scrollIntoView } from '../../../../data/utils';
import { cardToggleProps } from '../../../../utils/cardToggleProps';

function PlayerClass2024Header({ playerClass, isExpanded, onToggle }) {
    useEffect(() => {
        if (isExpanded) {
            scrollIntoView(playerClass.index);
        }
    }, [isExpanded, playerClass.index]);

    return (
        /* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */
        <div className="card-header clickable" {...cardToggleProps(isExpanded, onToggle)}>
            <div className="card-title">{playerClass.name}</div>
        </div>
    );
}

export default PlayerClass2024Header;