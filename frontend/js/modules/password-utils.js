/* ========================================
   PASSWORD UTILITIES (pure, no DOM)
   Minimum 12 characters with no composition theatre
   (breached passwords and personal info checks happen server-side).
======================================== */

export const PASSWORD_REQUIREMENTS = [
    {
        id: "length",
        label: "12+ characters",
        test: (password) => password.length >= 12
    }
];

/* Used for both registration and Security settings password change. */
export const STRONG_PASSWORD_REQUIREMENTS = PASSWORD_REQUIREMENTS;

const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong"];


export function getRequirementResults(password, requirements = PASSWORD_REQUIREMENTS) {
    return requirements.map((requirement) => ({
        id: requirement.id,
        label: requirement.label,
        met: requirement.test(password)
    }));
}


export function meetsAllRequirements(password, requirements = PASSWORD_REQUIREMENTS) {
    return getRequirementResults(password, requirements).every((result) => result.met);
}


/** Returns { level: 0-4, label }. Level 0 means nothing entered. */
export function getPasswordStrength(password) {
    if (!password) {
        return {
            level: 0,
            label: "Not entered"
        };
    }

    const hasLower = /[a-z]/.test(password);
    const hasUpper = /[A-Z]/.test(password);
    const hasDigit = /\d/.test(password);
    const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
    const variety = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

    let level = 1;

    if (password.length >= 12 && variety >= 2) {
        level = 3;
    } else if (password.length >= 8) {
        level = 2;
    }

    if (password.length >= 16 || (password.length >= 12 && variety >= 3)) {
        level = 4;
    }

    return {
        level,
        label: STRENGTH_LABELS[level]
    };
}


export function validateNewPassword(password, requirements = PASSWORD_REQUIREMENTS) {
    if (!password) {
        return "Password is required.";
    }

    if (!meetsAllRequirements(password, requirements)) {
        return "Use at least 12 characters. Avoid common words or personal details.";
    }

    return "";
}


export function validatePasswordConfirmation(password, confirmation) {
    if (!confirmation) {
        return "Please confirm your password.";
    }

    if (password !== confirmation) {
        return "Passwords do not match.";
    }

    return "";
}
