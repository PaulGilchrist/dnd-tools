import { Component } from 'react';
import StateMessage from './StateMessage';

/**
 * Catches render errors below it and shows a recoverable error state
 * (Plan 03, item 8) instead of a blank screen.
 */
class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    render() {
        if (this.state.error) {
            return (
                <StateMessage
                    type="error"
                    title="Something went wrong"
                    message={String(this.state.error?.message || this.state.error)}
                >
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => this.setState({ error: null })}
                    >
                        Try again
                    </button>
                </StateMessage>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;