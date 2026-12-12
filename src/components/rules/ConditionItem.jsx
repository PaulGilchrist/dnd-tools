import { renderHtmlContent } from '../../utils/htmlUtils';
import { cardToggleProps } from '../../utils/cardToggleProps';


function ConditionItem({ condition, expand = false, onExpand }) {
    const isExpanded = expand;

    const toggleDetails = () => {
        onExpand(!isExpanded);
    };

    if (!condition) {
        return null;
    }

    // Render desc as HTML string
    const renderDescription = () => {
        if (!condition.description) {
            return null;
        }
        return <div dangerouslySetInnerHTML={renderHtmlContent(condition.description)} />;
    };

    return (
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={condition.index}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header
                variant: the .card-header div owns the toggle itself. */}
            <div className="card-header clickable" {...cardToggleProps(isExpanded, toggleDetails)}>
                <div className="card-title">{condition.name}</div>
            </div>
            {isExpanded && (
                <div className="card-body">
                    {renderDescription()}
                </div>
            )}
        </div>
    );
}

export default ConditionItem;
