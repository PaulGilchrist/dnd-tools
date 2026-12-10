/**
 * Monster2024FilterForm component - Wrapper for filter controls
 * onSubmit is prevented so pressing Enter in a filter input can never
 * trigger an implicit form submission (which would reload the SPA).
 * @param {object} children - Filter control components
 */
function Monster2024FilterForm({ children }) {
    return (
        <form className="filter-form" onSubmit={(e) => e.preventDefault()}>
            {children}
        </form>
    );
}

export default Monster2024FilterForm;