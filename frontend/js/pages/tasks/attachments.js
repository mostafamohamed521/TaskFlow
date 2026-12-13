/**
 * TaskFlow — page script (10-task-attachments).
 */

/* ==========================================================================
   MOCK DATA & LOCAL DEMO STATE (ES6 VANILLA JS)
   ========================================================================== */
import { isApiMode } from "../../api/client.js";

/* API mode: the task's files come from the backend (services/api/tasks-attachments-live.js). */
const liveApi = isApiMode() ? await import("../../services/api/tasks-attachments-live.js") : null;
const LIVE = liveApi ? ((await liveApi.loadAttachmentsState().catch((error) => ({ error }))) ?? { error: null }) : null;

if (LIVE && !LIVE.task) {
    const box = document.createElement("div");

    box.setAttribute("role", "alert");
    box.style.cssText = "margin:24px;padding:16px 20px;border:1px solid #e5d5d5;border-radius:12px;background:#fff7f7;color:#7a2e2e";
    box.textContent = LIVE.error?.message || "No task selected. Open a task from All Tasks or My Tasks.";
    (document.querySelector("main") || document.body).replaceChildren(box);
    throw new Error("attachments: nothing to show");
}

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
const ALLOWED_EXTENSIONS = ["png", "jpg", "jpeg", "pdf", "zip"];

// Generate crisp SVG mockup data URIs for initial realistic restaurant UI thumbnails
function createRestaurantMockupSvg(variant) {
    const title = variant === "mobile"
        ? "Mobile Menu &amp; Table Booking"
        : "Fresh Cuisine for Every Occasion";
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
            <rect width="800" height="450" fill="#F6F2E9"/>
            <rect x="0" y="0" width="800" height="56" fill="#FFFFFF"/>
            <circle cx="48" cy="28" r="10" fill="#2E7D32"/>
            <text x="68" y="33" font-family="Inter, sans-serif" font-size="16" font-weight="700" fill="#1F2937">Restaurant</text>
            <text x="530" y="33" font-family="Inter, sans-serif" font-size="13" fill="#64748B">Home   Menu   About   Contact</text>
            <text x="48" y="150" font-family="Inter, sans-serif" font-size="34" font-weight="700" fill="#1F2937">${title}</text>
            <text x="48" y="190" font-family="Inter, sans-serif" font-size="16" fill="#64748B">A modern dining experience with seasonal ingredients.</text>
            <rect x="48" y="220" width="136" height="40" rx="20" fill="#1B5E20"/>
            <text x="76" y="245" font-family="Inter, sans-serif" font-size="14" font-weight="600" fill="#FFFFFF">View Menu</text>
            <circle cx="620" cy="255" r="135" fill="#E8DFCE"/>
            <circle cx="620" cy="255" r="110" fill="#FFFFFF"/>
            <ellipse cx="620" cy="255" rx="68" ry="38" transform="rotate(-18 620 255)" fill="#D97736"/>
            <circle cx="570" cy="220" r="14" fill="#4CAF7B"/>
            <circle cx="668" cy="285" r="16" fill="#4CAF7B"/>
        </svg>
    `;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());
}

const state = {
    attachments: [
        {
            id: "att-1",
            taskId: "TASK-128",
            fileName: "homepage-v2.png",
            typeLabel: "Image",
            mimeType: "image/png",
            sizeBytes: 3.4 * 1024 * 1024,
            sizeFormatted: "3.4 MB",
            dimensions: "1920 × 1080",
            uploaderName: "Alaa Salem",
            uploaderInitials: "AS",
            uploaderClass: "as",
            dateAdded: "Nov 22, 2026",
            timestamp: 1795305600000,
            description: "Hero section & seasonal dish layout",
            previewUrl: createRestaurantMockupSvg("desktop"),
            isObjectUrl: false
        },
        {
            id: "att-2",
            taskId: "TASK-128",
            fileName: "review-notes.pdf",
            typeLabel: "PDF",
            mimeType: "application/pdf",
            sizeBytes: 1.3 * 1024 * 1024,
            sizeFormatted: "1.3 MB",
            dimensions: "4 pages",
            uploaderName: "Maya Khan",
            uploaderInitials: "MK",
            uploaderClass: "mk",
            dateAdded: "Nov 22, 2026",
            timestamp: 1795290000000,
            description: "Stakeholder feedback checklist",
            previewUrl: null,
            isObjectUrl: false
        },
        {
            id: "att-3",
            taskId: "TASK-128",
            fileName: "hero-assets.zip",
            typeLabel: "ZIP",
            mimeType: "application/zip",
            sizeBytes: 12.4 * 1024 * 1024,
            sizeFormatted: "12.4 MB",
            dimensions: "18 files",
            uploaderName: "Rami Khoury",
            uploaderInitials: "RK",
            uploaderClass: "rk",
            dateAdded: "Nov 21, 2026",
            timestamp: 1795219200000,
            description: "Optimized WebP & SVG icons",
            previewUrl: null,
            isObjectUrl: false
        },
        {
            id: "att-4",
            taskId: "TASK-128",
            fileName: "mobile-layout.png",
            typeLabel: "Image",
            mimeType: "image/png",
            sizeBytes: 2.1 * 1024 * 1024,
            sizeFormatted: "2.1 MB",
            dimensions: "780 × 1688",
            uploaderName: "Alaa Salem",
            uploaderInitials: "AS",
            uploaderClass: "as",
            dateAdded: "Nov 21, 2026",
            timestamp: 1795200000000,
            description: "Responsive mobile breakpoint",
            previewUrl: createRestaurantMockupSvg("mobile"),
            isObjectUrl: false
        }
    ],
    selectedAttachmentId: "att-1",
    sortBy: "newest",
    searchQuery: "",
    pendingDeleteId: null
};

if (LIVE) {
    state.attachments = LIVE.attachments;
    state.selectedAttachmentId = LIVE.attachments[0]?.id ?? null;
}

/* ==========================================================================
   DOM REFERENCES
   ========================================================================== */
const tableBody = document.getElementById("attachmentsTableBody");
const countLabel = document.getElementById("attachmentCountLabel");
const emptyState = document.getElementById("emptyState");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const browseBtn = document.getElementById("browseBtn");
const fileDescriptionInput = document.getElementById("fileDescriptionInput");
const sortSelect = document.getElementById("sortSelect");
const globalSearchInput = document.getElementById("globalSearchInput");
const statusBanner = document.getElementById("statusBanner");
const statusBannerText = document.getElementById("statusBannerText");
const dismissBannerBtn = document.getElementById("dismissBannerBtn");

const previewCard = document.getElementById("previewCard");
const previewFileName = document.getElementById("previewFileName");
const previewStage = document.getElementById("previewStage");
const previewMetaText = document.getElementById("previewMetaText");
const resetPreviewBtn = document.getElementById("resetPreviewBtn");

const lightboxDialog = document.getElementById("lightboxDialog");
const lightboxTitle = document.getElementById("lightboxTitle");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxMeta = document.getElementById("lightboxMeta");
const closeLightboxBtn = document.getElementById("closeLightboxBtn");
const closeLightboxFooterBtn = document.getElementById("closeLightboxFooterBtn");

const deleteDialog = document.getElementById("deleteDialog");
const deleteDialogDesc = document.getElementById("deleteDialogDesc");
const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const appSidebar = document.getElementById("appSidebar");

/* ==========================================================================
   HELPERS & FORMATTING
   ========================================================================== */
function formatFileSize(bytes) {
    if (bytes < 1024) {
        return bytes + " B";
    }
    if (bytes < 1024 * 1024) {
        return (bytes / 1024).toFixed(1) + " KB";
    }
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function getFileExtension(fileName) {
    const parts = fileName.split(".");
    return parts.length > 1 ? parts.pop().toLowerCase() : "";
}

function showBanner(type, message) {
    statusBanner.className = "status-banner visible " + type;
    statusBannerText.textContent = message;
}

function hideBanner() {
    statusBanner.className = "status-banner";
    statusBannerText.textContent = "";
}

function getFilteredAndSortedAttachments() {
    const query = state.searchQuery.trim().toLowerCase();
    let list = state.attachments.filter((item) => {
        if (!query) {
            return true;
        }
        return (
            item.fileName.toLowerCase().includes(query) ||
            item.typeLabel.toLowerCase().includes(query) ||
            item.uploaderName.toLowerCase().includes(query) ||
            (item.description && item.description.toLowerCase().includes(query))
        );
    });

    list.sort((a, b) => {
        if (state.sortBy === "newest") {
            return b.timestamp - a.timestamp;
        }
        if (state.sortBy === "oldest") {
            return a.timestamp - b.timestamp;
        }
        if (state.sortBy === "name") {
            return a.fileName.localeCompare(b.fileName);
        }
        if (state.sortBy === "size") {
            return b.sizeBytes - a.sizeBytes;
        }
        return 0;
    });

    return list;
}

/* ==========================================================================
   RENDERING FUNCTIONS (SAFE DOM CONSTRUCTION)
   ========================================================================== */
function renderAttachmentsTable() {
    const items = getFilteredAndSortedAttachments();
    countLabel.textContent = `Attachments (${state.attachments.length})`;
    tableBody.innerHTML = "";

    if (items.length === 0) {
        emptyState.classList.add("visible");
        return;
    }

    emptyState.classList.remove("visible");

    items.forEach((item) => {
        const tr = document.createElement("tr");
        if (item.id === state.selectedAttachmentId) {
            tr.classList.add("selected-row");
        }

        // 1. Name & Thumbnail Cell
        const tdName = document.createElement("td");
        const nameWrap = document.createElement("div");
        nameWrap.className = "file-name-cell";

        const grip = document.createElement("span");
        grip.className = "drag-grip";
        grip.setAttribute("aria-hidden", "true");
        grip.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>`;
        nameWrap.appendChild(grip);

        if (item.previewUrl) {
            const img = document.createElement("img");
            img.className = "file-thumb";
            img.src = item.previewUrl;
            img.alt = "";
            nameWrap.appendChild(img);
        } else {
            const badge = document.createElement("span");
            const extClass = item.typeLabel.toLowerCase() === "pdf" ? "pdf" : "zip";
            badge.className = "file-badge-icon " + extClass;
            badge.textContent = item.typeLabel.toUpperCase();
            nameWrap.appendChild(badge);
        }

        const titleGroup = document.createElement("div");
        titleGroup.className = "file-title-group";

        const nameSpan = document.createElement("span");
        nameSpan.className = "file-name-text";
        nameSpan.textContent = item.fileName;
        titleGroup.appendChild(nameSpan);

        if (item.description) {
            const descSpan = document.createElement("span");
            descSpan.className = "file-desc-sub";
            descSpan.textContent = item.description;
            titleGroup.appendChild(descSpan);
        }

        nameWrap.appendChild(titleGroup);
        tdName.appendChild(nameWrap);

        // 2. Type Cell
        const tdType = document.createElement("td");
        const typePill = document.createElement("span");
        typePill.className = "type-pill";
        typePill.textContent = item.typeLabel;
        tdType.appendChild(typePill);

        // 3. Size Cell
        const tdSize = document.createElement("td");
        tdSize.textContent = item.sizeFormatted;

        // 4. Added By Cell
        const tdUploader = document.createElement("td");
        const uploaderWrap = document.createElement("div");
        uploaderWrap.className = "uploader-cell";

        const avatar = document.createElement("span");
        avatar.className = "mini-avatar " + item.uploaderClass;
        avatar.textContent = item.uploaderInitials;

        const uploaderName = document.createElement("span");
        uploaderName.textContent = item.uploaderName;

        uploaderWrap.appendChild(avatar);
        uploaderWrap.appendChild(uploaderName);
        tdUploader.appendChild(uploaderWrap);

        // 5. Date Added Cell
        const tdDate = document.createElement("td");
        tdDate.textContent = item.dateAdded;

        // 6. Actions Cell
        const tdActions = document.createElement("td");
        const actionsWrap = document.createElement("div");
        actionsWrap.className = "row-actions";

        const previewBtn = document.createElement("button");
        previewBtn.type = "button";
        previewBtn.className = "action-chip-btn";
        previewBtn.setAttribute("aria-label", `Preview ${item.fileName}`);
        previewBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg><span>Preview</span>`;
        previewBtn.addEventListener("click", () => {
            selectAttachment(item.id, true);
        });

        const downloadBtn = document.createElement("button");
        downloadBtn.type = "button";
        downloadBtn.className = "action-chip-btn";
        downloadBtn.setAttribute("aria-label", `Download local demo file ${item.fileName}`);
        downloadBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span>Download</span>`;
        downloadBtn.addEventListener("click", () => {
            downloadDemoFile(item);
        });

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "more-btn";
        removeBtn.title = "Remove from demo session";
        removeBtn.setAttribute("aria-label", `Remove ${item.fileName}`);
        removeBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`;
        removeBtn.addEventListener("click", () => {
            openDeleteDialog(item);
        });

        actionsWrap.appendChild(previewBtn);
        actionsWrap.appendChild(downloadBtn);
        actionsWrap.appendChild(removeBtn);
        tdActions.appendChild(actionsWrap);

        tr.appendChild(tdName);
        tr.appendChild(tdType);
        tr.appendChild(tdSize);
        tr.appendChild(tdUploader);
        tr.appendChild(tdDate);
        tr.appendChild(tdActions);

        tableBody.appendChild(tr);
    });
}

function renderPreviewPanel() {
    const selected = state.attachments.find((item) => item.id === state.selectedAttachmentId);

    if (!selected) {
        previewCard.style.display = "none";
        return;
    }

    previewCard.style.display = "block";
    previewFileName.textContent = selected.fileName;
    previewStage.innerHTML = "";

    if (selected.previewUrl) {
        const img = document.createElement("img");
        img.src = selected.previewUrl;
        img.alt = `Preview of ${selected.fileName}`;
        previewStage.appendChild(img);
        previewStage.style.cursor = "zoom-in";
        previewMetaText.textContent = `${selected.typeLabel === "Image" ? "PNG Image" : selected.typeLabel} • ${selected.sizeFormatted} • ${selected.dimensions}`;
    } else {
        const box = document.createElement("div");
        box.className = "preview-non-image";
        const badge = document.createElement("div");
        badge.className = "file-badge-icon " + (selected.typeLabel === "PDF" ? "pdf" : "zip");
        badge.style.margin = "0 auto 10px auto";
        badge.style.width = "48px";
        badge.style.height = "48px";
        badge.style.fontSize = "13px";
        badge.textContent = selected.typeLabel;

        const label = document.createElement("p");
        label.style.fontSize = "13px";
        label.style.fontWeight = "600";
        label.textContent = `${selected.typeLabel} Document Ready`;

        const sub = document.createElement("p");
        sub.style.fontSize = "12px";
        sub.style.color = "var(--color-slate)";
        sub.textContent = "Click Download to inspect locally";

        box.appendChild(badge);
        box.appendChild(label);
        box.appendChild(sub);
        previewStage.appendChild(box);
        previewStage.style.cursor = "default";
        previewMetaText.textContent = `${selected.typeLabel} File • ${selected.sizeFormatted} • ${selected.dimensions}`;
    }
}

/* ==========================================================================
   ACTIONS & FILE HANDLING
   ========================================================================== */
function selectAttachment(id, openModalIfImage = false) {
    state.selectedAttachmentId = id;
    renderAttachmentsTable();
    renderPreviewPanel();

    const item = state.attachments.find((entry) => entry.id === id);
    if (openModalIfImage && item && item.previewUrl) {
        openLightbox(item);
    }
}

function openLightbox(item) {
    if (!item || !item.previewUrl) {
        return;
    }
    lightboxTitle.textContent = item.fileName;
    lightboxImage.src = item.previewUrl;
    lightboxImage.alt = `Full preview of ${item.fileName}`;
    lightboxMeta.textContent = `${item.sizeFormatted} • ${item.dimensions} • Added by ${item.uploaderName}`;
    lightboxDialog.showModal();
}

function downloadDemoFile(item) {
    if (LIVE) {
        liveApi.live.download(item).then(
            () => showBanner("success", `Downloaded "${item.fileName}".`),
            (error) => showBanner("error", error?.message || "The download failed.")
        );
        return;
    }
    const link = document.createElement("a");
    if (item.previewUrl) {
        link.href = item.previewUrl;
    } else {
        const demoContent = `TaskFlow Local Demo File\nTask: ${item.taskId}\nFile: ${item.fileName}\nSize: ${item.sizeFormatted}\nNote: Local browser session demo asset.`;
        const blob = new Blob([demoContent], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        link.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    link.download = item.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showBanner("success", `Downloaded local demo file "${item.fileName}".`);
}

async function handleLiveFiles(fileList) {
    let added = 0;

    for (const file of Array.from(fileList)) {
        const ext = getFileExtension(file.name);

        if (!ALLOWED_EXTENSIONS.includes(ext)) {
            showBanner("error", `Unsupported file type "${file.name}". Allowed: PNG, JPG, PDF, ZIP.`);
            continue;
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            showBanner("error", `"${file.name}" exceeds the 20 MB limit.`);
            continue;
        }

        try {
            await liveApi.live.upload(LIVE.task.id, file);
            added += 1;
        } catch (error) {
            showBanner("error", error?.message || `"${file.name}" could not be uploaded.`);
        }
    }

    if (added > 0) {
        state.attachments = await liveApi.reload(LIVE.task.id);
        state.selectedAttachmentId = state.attachments[state.attachments.length - 1]?.id ?? null;
        showBanner("success", `Uploaded ${added} file(s).`);
        renderAttachmentsTable();
        renderPreviewPanel();
    }
}

function handleIncomingFiles(fileList) {
    if (!fileList || fileList.length === 0) {
        return;
    }

    if (LIVE) {
        handleLiveFiles(fileList);
        return;
    }

    const noteValue = fileDescriptionInput.value.trim();
    let addedCount = 0;

    Array.from(fileList).forEach((file) => {
        const ext = getFileExtension(file.name);

        if (!ALLOWED_EXTENSIONS.includes(ext)) {
            showBanner("error", `Unsupported file type "${file.name}". Allowed: PNG, JPG, PDF, ZIP.`);
            return;
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            showBanner("error", `"${file.name}" exceeds the 20 MB demo limit.`);
            return;
        }

        const isImage = ["png", "jpg", "jpeg"].includes(ext);
        const objectUrl = isImage ? URL.createObjectURL(file) : null;
        const newId = "att-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);

        const newAttachment = {
            id: newId,
            taskId: "TASK-128",
            fileName: file.name,
            typeLabel: isImage ? "Image" : ext.toUpperCase(),
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size,
            sizeFormatted: formatFileSize(file.size),
            dimensions: isImage ? "Local Image" : "Session File",
            uploaderName: "Alaa Salem",
            uploaderInitials: "AS",
            uploaderClass: "as",
            dateAdded: "Dec 01, 2026",
            timestamp: Date.now(),
            description: noteValue || "Added in local browser session",
            previewUrl: objectUrl,
            isObjectUrl: Boolean(objectUrl)
        };

        state.attachments.unshift(newAttachment);
        state.selectedAttachmentId = newId;
        addedCount += 1;
    });

    if (addedCount > 0) {
        fileDescriptionInput.value = "";
        showBanner("success", `Added ${addedCount} file(s) to local session preview.`);
        renderAttachmentsTable();
        renderPreviewPanel();
    }
}

function openDeleteDialog(item) {
    state.pendingDeleteId = item.id;
    deleteDialogDesc.textContent = LIVE ? `Delete "${item.fileName}" from this task?` : `Remove "${item.fileName}" from this browser session?`;
    deleteDialog.showModal();
}

function confirmRemoveAttachment() {
    if (!state.pendingDeleteId) {
        return;
    }

    if (LIVE) {
        const id = state.pendingDeleteId;
        const removed = state.attachments.find((item) => item.id === id);

        state.pendingDeleteId = null;
        deleteDialog.close();
        liveApi.live.remove(id).then(async () => {
            state.attachments = await liveApi.reload(LIVE.task.id);
            if (state.selectedAttachmentId === id) {
                state.selectedAttachmentId = state.attachments[0]?.id ?? null;
            }
            showBanner("success", `Deleted "${removed?.fileName ?? "file"}".`);
            renderAttachmentsTable();
            renderPreviewPanel();
        }, (error) => showBanner("error", error?.message || "The file could not be deleted."));
        return;
    }

    const targetIndex = state.attachments.findIndex((item) => item.id === state.pendingDeleteId);
    if (targetIndex !== -1) {
        const [removed] = state.attachments.splice(targetIndex, 1);
        if (removed.isObjectUrl && removed.previewUrl) {
            URL.revokeObjectURL(removed.previewUrl);
        }

        if (state.selectedAttachmentId === removed.id) {
            state.selectedAttachmentId = state.attachments[0] ? state.attachments[0].id : null;
        }

        showBanner("success", `Removed "${removed.fileName}" from local demo session.`);
    }

    state.pendingDeleteId = null;
    deleteDialog.close();
    renderAttachmentsTable();
    renderPreviewPanel();
}

/* ==========================================================================
   EVENT LISTENERS
   ========================================================================== */
browseBtn.addEventListener("click", () => {
    fileInput.click();
});

fileInput.addEventListener("change", (event) => {
    handleIncomingFiles(event.target.files);
    fileInput.value = "";
});

dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("drag-over");
});

dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("drag-over");
});

dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("drag-over");
    handleIncomingFiles(event.dataTransfer.files);
});

sortSelect.addEventListener("change", (event) => {
    state.sortBy = event.target.value;
    renderAttachmentsTable();
});

globalSearchInput?.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    renderAttachmentsTable();
});

dismissBannerBtn.addEventListener("click", hideBanner);

resetPreviewBtn.addEventListener("click", () => {
    state.selectedAttachmentId = null;
    renderAttachmentsTable();
    renderPreviewPanel();
});

previewStage.addEventListener("click", () => {
    const selected = state.attachments.find((item) => item.id === state.selectedAttachmentId);
    if (selected && selected.previewUrl) {
        openLightbox(selected);
    }
});

previewStage.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        previewStage.click();
    }
});

closeLightboxBtn.addEventListener("click", () => lightboxDialog.close());
closeLightboxFooterBtn.addEventListener("click", () => lightboxDialog.close());

cancelDeleteBtn.addEventListener("click", () => {
    state.pendingDeleteId = null;
    deleteDialog.close();
});

confirmDeleteBtn.addEventListener("click", confirmRemoveAttachment);

mobileMenuBtn?.addEventListener("click", () => {
    const isOpen = appSidebar.classList.toggle("open");
    mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
});

// Clean up Object URLs on page unload
window.addEventListener("beforeunload", () => {
    state.attachments.forEach((item) => {
        if (item.isObjectUrl && item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
    });
});

if (LIVE) {
    liveApi.paintTask(LIVE.task);
    document.querySelector(".dropzone-note-row")?.setAttribute("hidden", "");
    const hint = document.querySelector(".dropzone-subtext");
    if (hint) hint.textContent = "Files are uploaded to this task. PNG, JPG, PDF or ZIP, up to 20 MB.";
}

// Initial Render
renderAttachmentsTable();
renderPreviewPanel();
