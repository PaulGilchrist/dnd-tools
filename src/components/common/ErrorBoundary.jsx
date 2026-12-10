import { Component } from 'react';
import { useRuleVersion } from '../../context/RuleVersionContext';
import StateMessage from './StateMessage';

const SUPPORTED_RULE_VERSIONS = ['5e', '2024'];

// React.lazy caches a rejected import payload, so the state-reset retry just
// rethrows the same rejection — chunk-load failures need a full reload to
// re-run the dynamic import. The message wording varies by browser.
const CHUNK_LOAD_FAILURE_PATTERN =
    /Failed to fetch dynamically imported module|error loading dynamically imported module|Loading chunk/i;

function isChunkLoadFailure(error) {
    return error instanceof Error && CHUNK_LOAD_FAILURE_PATTERN.test(error.message);
}

/**
 * Inner catcher: renders children, or a recoverable error state (Plan 03,
 * item 8) when a descendant throws. Internal error details are logged to
 * the console — the UI only shows friendly copy.
 */
class ErrorBoundaryCatcher extends Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('ErrorBoundary caught an error:', error, errorInfo?.componentStack);
    }

    handleRetry() {
        // A failed lazy import cannot be revived by a state reset (the
        // rejected payload is cached inside React.lazy) — reload instead.
        if (isChunkLoadFailure(this.state.error)) {
            window.location.reload();
            return;
        }
        this.setState({ error: null });
    }

    render() {
        if (!this.state.error) {
            return this.props.children;
        }

        const unsupportedVersion = !SUPPORTED_RULE_VERSIONS.includes(this.props.ruleVersion);
        return (
            <StateMessage
                type="error"
                title="Something went wrong"
                message={
                    unsupportedVersion
                        ? 'This page cannot be displayed with the currently selected rule version. Choose 5e or 2024 in the navigation above and the page will load automatically.'
                        : 'An unexpected error occurred while displaying this page. Please try again.'
                }
            >
                <button
                    type="button"
                    className="btn btn-sm btn-outline-primary no-print"
                    onClick={() => this.handleRetry()}
                >
                    Try again
                </button>
            </StateMessage>
        );
    }
}

/**
 * Error boundary for the routed content (src/App.jsx). Keying the catcher on
 * the rule version resets a caught error whenever the version changes, so
 * switching to a supported version in the nav recovers automatically — no
 * "Try again" click needed. "Try again" still retries a genuine crash.
 */
function ErrorBoundary({ children }) {
    const { ruleVersion } = useRuleVersion();
    return (
        <ErrorBoundaryCatcher key={ruleVersion} ruleVersion={ruleVersion}>
            {children}
        </ErrorBoundaryCatcher>
    );
}

export default ErrorBoundary;