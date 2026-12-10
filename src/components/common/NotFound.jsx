import { Link } from 'react-router-dom';
import StateMessage from './StateMessage';

/**
 * Catch-all state for unmatched routes (src/App.jsx path="*"):
 * shows a "Page not found" message with a link back home.
 */
function NotFound() {
    return (
        <StateMessage type="empty" title="Page not found" message="The page you are looking for does not exist.">
            <Link to="/spells" className="btn btn-sm btn-outline-primary">
                <i className="fa-solid fa-house" aria-hidden="true"></i> Back to Spells
            </Link>
        </StateMessage>
    );
}

export default NotFound;