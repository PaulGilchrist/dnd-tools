function DruidStats({ class_specific }) {
    if (!class_specific || class_specific.wild_shape_max_cr <= 0) return null;

    // Each speed is denied only when its own flag is false, so swim=false
    // with fly=true denies swimming alone, never flying.
    const deniedSpeeds = [];
    if (!class_specific.wild_shape_fly) deniedSpeeds.push('flying');
    if (!class_specific.wild_shape_swim) deniedSpeeds.push('swimming');

    return (
        <div>
            <b>Wild Shape Max CR:</b>&nbsp;{class_specific.wild_shape_max_cr}
            {deniedSpeeds.length > 0 && (
                <span>&nbsp;(no {deniedSpeeds.join(' or ')} speed)</span>
            )}
            <br />
        </div>
    );
}

export default DruidStats;
