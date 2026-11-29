/* ==========================================================
   Manual Time Entry - page controller (ES module)

   TEMPORARY standalone version. The sections "Mock data",
   "Entry storage" and "Date and duration helpers" should be
   replaced by imports from the shared services when merging:
   workspace-projects.js, tasks.js, time-entries.js, date-utils.js
   ========================================================== */

const ENTRIES_PAGE_URL = "entries.html";
const STORAGE_KEY = "taskflow.demo.timeEntries";
const MAX_DURATION_SECONDS = 24 * 60 * 60;
const SAVE_DELAY_MS = 600;

/* ---------------- Mock data (demo only) ---------------- */

const CURRENT_USER_ID = "demo-user";
const WORKSPACE_ID = "ws-design-team";

const MOCK_PROJECTS = [
    { id: "p-website", workspaceId: WORKSPACE_ID, name: "Website Redesign" },
    { id: "p-mobile", workspaceId: WORKSPACE_ID, name: "Mobile App" }
];

const MOCK_TASKS = [
    { id: "t-ui-dev", projectId: "p-website", title: "UI Development" },
    { id: "t-wireframes", projectId: "p-website", title: "Wireframes" },
    { id: "t-onboarding", projectId: "p-mobile", title: "Onboarding Screens" }
];

function getTasksForProject(projectId) {
    return MOCK_TASKS.filter((task) => task.projectId === projectId);
}

/* ---------------- Entry storage (demo only) ---------------- */

function loadEntries() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (error) {
        return [];
    }
}

function persistEntry(entry) {
    const entries = loadEntries();

    entries.push(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

/* ---------------- Date and duration helpers ---------------- */

function padNumber(value) {
    return String(value).padStart(2, "0");
}

function timeToMinutes(timeText) {
    const [hours, minutes] = timeText.split(":").map(Number);

    return hours * 60 + minutes;
}

function formatDuration(totalSeconds) {
    const totalMinutes = Math.round(totalSeconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours && minutes) {
        return `${hours}h ${minutes}m`;
    }

    return hours ? `${hours}h` : `${minutes}m`;
}

/* Accepts "2h 30m", "2h", "45m", "2:30" and returns seconds or null. */
function parseDuration(text) {
    const value = text.trim().toLowerCase();
    const clockMatch = value.match(/^(\d{1,2}):([0-5]\d)$/);
    const unitMatch = value.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/);

    if (clockMatch) {
        return Number(clockMatch[1]) * 3600 + Number(clockMatch[2]) * 60;
    }

    if (value && unitMatch && (unitMatch[1] || unitMatch[2])) {
        return Number(unitMatch[1] || 0) * 3600 + Number(unitMatch[2] || 0) * 60;
    }

    return null;
}

/* Local date + time to ISO 8601 with the browser's UTC offset. */
function toIsoWithOffset(dateText, timeText) {
    const localDate = new Date(`${dateText}T${timeText}:00`);
    const offsetMinutes = -localDate.getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const absolute = Math.abs(offsetMinutes);
    const offset = `${sign}${padNumber(Math.floor(absolute / 60))}:${padNumber(absolute % 60)}`;

    return `${dateText}T${timeText}:00${offset}`;
}

/* ---------------- DOM references ---------------- */

const elements = {
    form: document.getElementById("timeEntryForm"),
    project: document.getElementById("projectSelect"),
    task: document.getElementById("taskSelect"),
    date: document.getElementById("workDate"),
    start: document.getElementById("startTime"),
    end: document.getElementById("endTime"),
    duration: document.getElementById("durationInput"),
    billable: document.getElementById("billableToggle"),
    note: document.getElementById("noteInput"),
    noteCounter: document.getElementById("noteCounter"),
    preview: document.getElementById("durationPreview"),
    modeHint: document.getElementById("modeHint"),
    status: document.getElementById("statusRegion"),
    toast: document.getElementById("toast"),
    save: document.getElementById("saveButton"),
    cancel: document.getElementById("cancelButton"),
    dialog: document.getElementById("discardDialog"),
    keepEditing: document.getElementById("keepEditingButton"),
    discard: document.getElementById("discardButton"),
    errors: {
        project: document.getElementById("projectError"),
        task: document.getElementById("taskError"),
        date: document.getElementById("dateError"),
        time: document.getElementById("timeError"),
        duration: document.getElementById("durationError")
    }
};

const state = {
    mode: "range",
    isDirty: false,
    isSaving: false
};

/* ---------------- Form values and validation ---------------- */

function readFormValues() {
    return {
        projectId: elements.project.value,
        taskId: elements.task.value,
        workDate: elements.date.value,
        startTime: elements.start.value,
        endTime: elements.end.value,
        durationText: elements.duration.value,
        isBillable: elements.billable.checked,
        note: elements.note.value.trim()
    };
}

function calculateDurationSeconds(values) {
    if (state.mode === "duration") {
        return parseDuration(values.durationText);
    }

    if (!values.startTime || !values.endTime) {
        return null;
    }

    const minutes = timeToMinutes(values.endTime) - timeToMinutes(values.startTime);

    return minutes > 0 ? minutes * 60 : null;
}

function validateTimeFields(values, errors) {
    if (state.mode === "duration") {
        const seconds = parseDuration(values.durationText);

        if (seconds === null || seconds <= 0) {
            errors.duration = "Enter a duration such as 2h 30m or 45m.";
        } else if (seconds > MAX_DURATION_SECONDS) {
            errors.duration = "Duration cannot be longer than 24 hours.";
        }

        return;
    }

    if (!values.startTime || !values.endTime) {
        errors.time = "Enter both a start and end time, or type a duration.";
    } else if (timeToMinutes(values.endTime) <= timeToMinutes(values.startTime)) {
        errors.time = "End time must be after start time on the same day. Overnight entries are not supported; log them as two entries.";
    }
}

function validateValues(values) {
    const errors = {};
    const task = MOCK_TASKS.find((item) => item.id === values.taskId);

    if (!values.projectId) {
        errors.project = "Choose a project.";
    }

    if (!values.taskId) {
        errors.task = "Choose a task.";
    } else if (task && task.projectId !== values.projectId) {
        errors.task = "Choose a task that belongs to the selected project.";
    }

    if (!values.workDate) {
        errors.date = "Choose the date you did the work.";
    }

    validateTimeFields(values, errors);

    return errors;
}

/* ---------------- Rendering ---------------- */

function fillSelect(select, items, placeholder, getLabel) {
    select.innerHTML = "";
    select.append(new Option(placeholder, ""));

    items.forEach((item) => {
        select.append(new Option(getLabel(item), item.id));
    });
}

function renderProjects() {
    fillSelect(elements.project, MOCK_PROJECTS, "Select a project", (project) => project.name);
}

function renderTasks(projectId) {
    const tasks = getTasksForProject(projectId);
    const placeholder = projectId ? "Select a task" : "Select a project first";

    fillSelect(elements.task, tasks, placeholder, (task) => task.title);
    elements.task.disabled = !projectId;
}

function renderPreview() {
    const seconds = calculateDurationSeconds(readFormValues());
    const isValid = seconds !== null && seconds > 0 && seconds <= MAX_DURATION_SECONDS;

    elements.preview.textContent = isValid ? formatDuration(seconds) : "--";

    if (state.mode === "range") {
        elements.duration.value = isValid ? formatDuration(seconds) : "";
    }
}

function renderNoteCounter() {
    elements.noteCounter.textContent = `${elements.note.value.length} / 500`;
}

function renderModeHint() {
    elements.modeHint.textContent = state.mode === "duration"
        ? "Using the duration you typed. Edit start or end time to use a time range instead."
        : "Using start and end time. Type a duration to use it instead.";
}

function clearErrors() {
    Object.entries(elements.errors).forEach(([, element]) => {
        element.hidden = true;
        element.textContent = "";
    });

    [elements.project, elements.task, elements.date, elements.start, elements.end, elements.duration].forEach((field) => {
        field.removeAttribute("aria-invalid");
    });
}

function showFieldError(key, message, fields) {
    elements.errors[key].textContent = message;
    elements.errors[key].hidden = false;
    fields.forEach((field) => field.setAttribute("aria-invalid", "true"));
}

function renderErrors(errors) {
    clearErrors();

    const fieldMap = {
        project: [elements.project],
        task: [elements.task],
        date: [elements.date],
        time: [elements.start, elements.end],
        duration: [elements.duration]
    };

    Object.entries(errors).forEach(([key, message]) => {
        showFieldError(key, message, fieldMap[key]);
    });
}

function showStatus(message, type, linkText) {
    elements.status.className = `tf-time-status tf-time-status-${type}`;
    elements.status.textContent = message;
    elements.status.hidden = false;

    if (linkText) {
        const link = document.createElement("a");

        link.href = ENTRIES_PAGE_URL;
        link.textContent = linkText;
        elements.status.append(" ", link);
    }
}

function hideStatus() {
    elements.status.hidden = true;
}

function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.hidden = false;

    window.setTimeout(() => {
        elements.toast.hidden = true;
    }, 3500);
}

/* ---------------- Mode handling ---------------- */

function switchToRangeMode() {
    state.mode = "range";
    renderModeHint();
}

function switchToDurationMode() {
    state.mode = "duration";
    elements.start.value = "";
    elements.end.value = "";
    renderModeHint();
}

/* ---------------- Saving ---------------- */

function buildEntry(values) {
    const isRange = state.mode === "range";
    const durationSeconds = calculateDurationSeconds(values);

    return {
        id: `te-${Date.now()}`,
        workspaceId: WORKSPACE_ID,
        projectId: values.projectId,
        taskId: values.taskId,
        workDate: values.workDate,
        startAt: isRange ? toIsoWithOffset(values.workDate, values.startTime) : null,
        endAt: isRange ? toIsoWithOffset(values.workDate, values.endTime) : null,
        durationSeconds,
        isBillable: values.isBillable,
        note: values.note,
        createdBy: CURRENT_USER_ID
    };
}

function setSaving(isSaving) {
    state.isSaving = isSaving;
    elements.save.disabled = isSaving;
    elements.cancel.disabled = isSaving;
    elements.save.textContent = isSaving ? "Saving..." : "Save Entry";
    elements.form.setAttribute("aria-busy", String(isSaving));
}

function resetForm() {
    elements.form.reset();
    renderTasks("");
    elements.billable.checked = true;
    switchToRangeMode();
    renderNoteCounter();
    renderPreview();
    state.isDirty = false;
}

function completeSave(entry) {
    persistEntry(entry);
    setSaving(false);
    resetForm();
    showStatus("Entry saved.", "success", "View time entries");
    showToast(`Saved ${formatDuration(entry.durationSeconds)} (demo data)`);
}

function handleSubmit(event) {
    event.preventDefault();

    if (state.isSaving) {
        return;
    }

    const values = readFormValues();
    const errors = validateValues(values);

    renderErrors(errors);

    if (Object.keys(errors).length > 0) {
        const count = Object.keys(errors).length;

        showStatus(`Fix ${count} ${count === 1 ? "field" : "fields"} before saving. Your other entries are kept.`, "error");
        elements.form.querySelector("[aria-invalid='true']").focus();

        return;
    }

    hideStatus();
    setSaving(true);

    const entry = buildEntry(values);

    window.setTimeout(() => completeSave(entry), SAVE_DELAY_MS);
}

/* ---------------- Cancel ---------------- */

function handleCancel() {
    if (state.isDirty) {
        elements.dialog.showModal();

        return;
    }

    window.location.href = ENTRIES_PAGE_URL;
}

function handleDiscard() {
    elements.dialog.close();
    window.location.href = ENTRIES_PAGE_URL;
}

/* ---------------- Events and prefill ---------------- */

function markDirty() {
    state.isDirty = true;
}

function handleProjectChange() {
    renderTasks(elements.project.value);
}

function applyPrefill() {
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get("projectId");
    const taskId = params.get("taskId");
    const task = getTasksForProject(projectId).find((item) => item.id === taskId);

    if (MOCK_PROJECTS.some((project) => project.id === projectId)) {
        elements.project.value = projectId;
        renderTasks(projectId);
    }

    if (task) {
        elements.task.value = task.id;
    }

    elements.date.value = params.get("date") || "";
    elements.start.value = params.get("start") || "";
    elements.end.value = params.get("end") || "";
}

function bindEvents() {
    elements.form.addEventListener("submit", handleSubmit);
    elements.form.addEventListener("input", markDirty);
    elements.form.addEventListener("change", markDirty);
    elements.project.addEventListener("change", handleProjectChange);

    [elements.start, elements.end].forEach((field) => {
        field.addEventListener("input", () => {
            switchToRangeMode();
            renderPreview();
        });
    });

    elements.duration.addEventListener("input", () => {
        switchToDurationMode();
        renderPreview();
    });

    elements.note.addEventListener("input", renderNoteCounter);
    elements.cancel.addEventListener("click", handleCancel);
    elements.keepEditing.addEventListener("click", () => elements.dialog.close());
    elements.discard.addEventListener("click", handleDiscard);
}

function init() {
    renderProjects();
    renderTasks("");
    applyPrefill();
    renderModeHint();
    renderNoteCounter();
    renderPreview();
    bindEvents();
}

init();