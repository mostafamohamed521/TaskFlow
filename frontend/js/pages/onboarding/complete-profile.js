/* ========================================
   PROFILE (onboarding)
   Name, job title, country, bio and an optional photo.
   Values are saved in the onboarding state as the user
   types, so Back / refresh never loses them. The photo is
   only previewed (it is not stored in this demo).
======================================== */

import { getOnboardingState, updateOnboardingState } from "./onboarding-state.js";
import { getSession, updateSession } from "../../services/auth-service.js";
import { isApiMode, call } from "../../api/client.js";
import { navigateTo } from "../../core/paths.js";
import { applyFormErrors, isBlank } from "../../modules/form-validation.js";
import { handleAsyncSubmit } from "../../modules/form-state.js";
import { initCharacterCounters } from "../../modules/char-counter.js";


const PREFERENCES_PAGE = "../onboarding/preferences.html";
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

const form = document.querySelector("#profile-form");
const avatarInput = document.querySelector("#avatar-input");
const avatarImage = document.querySelector("#avatar-image");
const avatarCircle = document.querySelector("#avatar-preview");


function readValues() {
    const data = new FormData(form);

    return {
        fullName: String(data.get("fullName") || "").trim(),
        jobTitle: String(data.get("jobTitle") || "").trim(),
        country: String(data.get("country") || ""),
        bio: String(data.get("bio") || "").trim()
    };
}


function validate(values) {
    const errors = {};

    if (isBlank(values.fullName)) {
        errors.fullName = "Please enter your full name.";
    }

    return errors;
}


function fillForm() {
    const session = getSession();
    const saved = getOnboardingState().profile || {};

    form.elements.fullName.value = saved.fullName || session?.name || "";
    form.elements.email.value = session?.email || "";
    form.elements.jobTitle.value = saved.jobTitle || "";
    form.elements.country.value = saved.country || "Egypt";
    form.elements.bio.value = saved.bio || "";
}


function previewPhoto() {
    const file = avatarInput.files?.[0];

    if (!file) {
        return;
    }

    if (!file.type.startsWith("image/") || file.size > MAX_PHOTO_BYTES) {
        avatarInput.value = "";
        return;
    }

    avatarImage.src = URL.createObjectURL(file);
    avatarImage.hidden = false;
    avatarCircle.classList.add("has-photo");
}


function initializeProfilePage() {
    if (!form) {
        return;
    }

    fillForm();
    initCharacterCounters(form);

    form.addEventListener("input", () => {
        updateOnboardingState({ profile: readValues() });
    });

    avatarInput.addEventListener("change", previewPhoto);

    const submitProfile = handleAsyncSubmit(form, {
        loadingText: "Saving...",
        onSubmit: async () => {
            const values = readValues();
            const errors = validate(values);

            if (Object.keys(errors).length > 0) {
                applyFormErrors(form, errors);
                return;
            }

            updateOnboardingState({ profile: values });
            if (isApiMode()) {
                await call((api) => api.users.updateProfile({ fullName: values.fullName, jobTitle: values.jobTitle || null }));
                const avatarFile = avatarInput?.files?.[0];
                if (avatarFile) {
                    await call((api) => api.users.uploadAvatar(avatarFile));
                }
            }
            updateSession({ name: values.fullName });
            navigateTo(PREFERENCES_PAGE);
        }
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        submitProfile();
    });
}


initializeProfilePage();
