/* ========================================
   NOTIFICATION SETTINGS
   Saved as preferences. Mobile Push is unavailable;
   email delivery needs the TaskFlow server.
======================================== */

import { initAppShell } from "../../core/app-shell.js";
import { getDefaultNotifications } from "../../modules/settings-state.js";
import { initSettingsForm } from "./settings-form.js";


const TYPE_KEYS = [
    "taskAssignments",
    "dueReminders",
    "statusChanges",
    "projectUpdates",
    "mentions",
    "teamInvitations",
    "clientFeedback",
    "deliverableReviews"
];

const notificationsForm = document.querySelector("#notifications-form");


function fillNotifications(values) {
    const fields = notificationsForm.elements;

    fields["channel-email"].checked = values.channels.email;
    fields["channel-inApp"].checked = values.channels.inApp;
    fields["channel-push"].checked = false;

    TYPE_KEYS.forEach((key) => {
        fields[key].checked = values.types[key];
    });

    fields.digest.value = values.schedule.digest;
    fields.quietHours.checked = values.schedule.quietHours;
}


function readNotifications() {
    const fields = notificationsForm.elements;

    return {
        channels: {
            email: fields["channel-email"].checked,
            inApp: fields["channel-inApp"].checked,
            push: false
        },
        types: Object.fromEntries(TYPE_KEYS.map((key) => [key, fields[key].checked])),
        schedule: {
            digest: fields.digest.value,
            quietHours: fields.quietHours.checked
        }
    };
}


function initializeNotificationsPage() {
    const context = initAppShell();

    if (!context || !notificationsForm) {
        return;
    }

    initSettingsForm({
        form: notificationsForm,
        section: "notifications",
        email: context.email,
        fill: fillNotifications,
        read: readNotifications,
        statusElement: document.querySelector("#notifications-status"),
        successMessage: "Notification settings saved. Delivery starts once the server is connected."
    });

    document.querySelector("#reset-notifications").addEventListener("click", () => {
        fillNotifications(getDefaultNotifications());
        /* Let the form notice the change so Save becomes available. */
        notificationsForm.dispatchEvent(new Event("change", { bubbles: true }));
    });
}


initializeNotificationsPage();
