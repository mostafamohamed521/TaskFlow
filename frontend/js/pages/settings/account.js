/* ========================================
   ACCOUNT MANAGEMENT
   Export dialog, ownership explanation and the
   delete-account confirmation (demo: local data only).
======================================== */

import { initAppShell } from "../../core/app-shell.js";
import { initModals, openModal } from "../../modules/modal-manager.js";
import { setButtonLoading } from "../../modules/form-state.js";
import { setFieldError } from "../../modules/form-validation.js";
import { showToast } from "../../modules/toast-manager.js";
import { getQueryParam } from "../../core/paths.js";
import { isApiMode } from "../../api/client.js";

import {
    deleteLocalAccount,
    exportAccountData
} from "../../services/preferences-service.js";


const CONFIRMATION_WORD = "DELETE";

const exportForm = document.querySelector("#export-form");
const deleteForm = document.querySelector("#delete-form");
const deleteInput = document.querySelector("#delete-confirm");
const deleteButton = document.querySelector("#delete-submit");

let context = null;


async function handleExportSubmit(event) {
    event.preventDefault();

    try {
        const currentPassword = exportForm.elements.currentPassword?.value || null;
        await exportAccountData(context.email, exportForm.elements.format.value, { currentPassword });
        showToast(
            isApiMode()
                ? "Download started. It contains your account data from the server."
                : "Download started. It contains data from this browser only.",
            { type: "success" }
        );
    } catch (error) {
        showToast(error.message || "We couldn't prepare your download.", { type: "error" });
    }
}


function updateDeleteButton() {
    deleteButton.disabled = deleteInput.value.trim() !== CONFIRMATION_WORD;
    setFieldError(deleteInput, "");
}


async function handleDeleteSubmit(event) {
    event.preventDefault();

    if (deleteInput.value.trim() !== CONFIRMATION_WORD) {
        setFieldError(deleteInput, `Type ${CONFIRMATION_WORD} in capital letters to confirm.`);
        deleteInput.focus();

        return;
    }

    setButtonLoading(deleteButton, true, "Deleting...");

    try {
        const currentPassword = deleteForm.elements.currentPassword?.value || null;
        await deleteLocalAccount(context.email, { currentPassword });
    } catch (error) {
        setButtonLoading(deleteButton, false);
        setFieldError(deleteInput, error.message);

        return;
    }

    window.location.assign("../../../index.html");
}


function initDeleteDialog() {
    const modal = document.querySelector("#delete-modal");

    document.querySelectorAll("[data-live-only]").forEach((node) => {
        node.hidden = !isApiMode();
    });

    deleteInput.addEventListener("input", updateDeleteButton);
    deleteForm.addEventListener("submit", handleDeleteSubmit);

    modal.addEventListener("tf:modal-open", () => {
        deleteForm.reset();
        updateDeleteButton();
    });
}


function initializeAccountPage() {
    context = initAppShell();

    if (!context) {
        return;
    }

    initModals();
    initDeleteDialog();
    exportForm.addEventListener("submit", handleExportSubmit);

    /* Security's "Delete Account" links here so the logic lives in one place. */
    if (getQueryParam("action") === "delete") {
        openModal("delete-modal", document.querySelector('[data-modal-open="delete-modal"]'));
    }
}


initializeAccountPage();
