/* Live data for pages/app/tasks/attachments.html (js/pages/tasks/attachments.js). */

import * as data from "./api-task-data.js";
import { initials } from "./api-ahmed-data.js";
import { resolveTaskId } from "./tasks-checklists-live.js";
import { repaintStaticTask } from "./live-page-text.js";

const IMAGE = /^image\/(png|jpe?g|gif|webp)$/;
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
const size = (bytes) => (bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

function typeLabel(dto) {
    if (IMAGE.test(dto.contentType)) return "Image";
    const extension = (dto.originalName.split(".").pop() ?? "").toUpperCase();

    return extension.slice(0, 4) || "FILE";
}

/** Images get a real preview: the file is downloaded once (with the session cookie) and shown from a blob URL. */
async function previewFor(dto) {
    if (!IMAGE.test(dto.contentType) || dto.size > 8 * 1048576) {
        return null;
    }

    try {
        return URL.createObjectURL((await data.downloadAttachment(dto.id)).blob);
    } catch {
        return null;
    }
}

export async function toAttachment(dto) {
    const previewUrl = await previewFor(dto);

    return {
        id: dto.id,
        taskId: dto.taskId,
        fileName: dto.originalName,
        typeLabel: typeLabel(dto),
        mimeType: dto.contentType,
        sizeBytes: dto.size,
        sizeFormatted: size(dto.size),
        dimensions: IMAGE.test(dto.contentType) ? "Image" : "File",
        uploaderName: dto.uploadedBy.fullName,
        uploaderInitials: initials(dto.uploadedBy.fullName),
        uploaderClass: "as",
        dateAdded: day(dto.createdAt),
        timestamp: Date.parse(dto.createdAt),
        description: "—",
        previewUrl,
        isObjectUrl: Boolean(previewUrl)
    };
}

export async function loadAttachmentsState() {
    const taskId = await resolveTaskId();

    if (!taskId) {
        return null;
    }

    const [task, attachments] = await Promise.all([data.fetchTask(taskId), data.fetchAttachments(taskId)]);

    return { task, attachments: await Promise.all(attachments.map(toAttachment)) };
}

export async function reload(taskId) {
    return Promise.all((await data.fetchAttachments(taskId)).map(toAttachment));
}

export const live = {
    upload: (taskId, file) => data.uploadAttachment(taskId, file),
    remove: (attachmentId) => data.deleteAttachment(attachmentId),
    async download(item) {
        const { blob, fileName } = await data.downloadAttachment(item.id);
        const url = URL.createObjectURL(blob);
        const link = Object.assign(document.createElement("a"), { href: url, download: fileName ?? item.fileName });

        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
};

export function paintTask(task) {
    repaintStaticTask(task, [".task-context-bar", ".info-rows", ".breadcrumb", ".page-subtitle", "nav"]);
}
