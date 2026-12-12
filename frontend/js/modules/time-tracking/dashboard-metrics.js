/* ========================================
   DASHBOARD METRICS (Pure functions)
   Computes all Time Tracking Dashboard KPIs, project bars,
   daily breakdown, and filtered recent entries directly from
   canonical time entries (integer seconds).
======================================== */

import { listDays, toDateKey, weekdayLabel } from "../dates/date-utils.js";
import { sumSeconds } from "./duration-utils.js";


const FALLBACK_COLORS = ["#2E7D32", "#C96F4A", "#2B6CB0", "#4CAF7B"];


/** Attaches a timezone-resolved "YYYY-MM-DD" calendar key to each entry. */
export function annotateEntryDates(entries, timeZone) {
    return entries.map((entry) => ({
        ...entry,
        date: toDateKey(entry.startedAt, timeZone)
    }));
}


/** Filters annotated entries inside an inclusive { from, to } calendar range. */
export function filterEntriesByRange(entries, range) {
    if (!range || !range.from || !range.to) {
        return entries;
    }

    return entries.filter((entry) => entry.date >= range.from && entry.date <= range.to);
}


/** Filters entries by project, billable status, and search query. */
export function filterRecentEntries(entries, filters, resolveLabels) {
    const query = String(filters.search || "").trim().toLowerCase();

    return entries.filter((entry) => {
        if (filters.projectId && entry.projectId !== filters.projectId) {
            return false;
        }

        if (filters.billable === "yes" && !entry.isBillable) {
            return false;
        }

        if (filters.billable === "no" && entry.isBillable) {
            return false;
        }

        if (!query) {
            return true;
        }

        const labels = resolveLabels(entry);
        const haystack = `${labels.projectName} ${labels.taskTitle} ${entry.note || ""}`.toLowerCase();

        return haystack.includes(query);
    });
}


/** Computes KPI summary totals from canonical entries (zero double-counting). */
export function computeDashboardSummary(allEntries, rangeEntries, today) {
    const todaySeconds = sumSeconds(allEntries.filter((entry) => entry.date === today));
    const periodSeconds = sumSeconds(rangeEntries);
    const billableSeconds = sumSeconds(rangeEntries.filter((entry) => entry.isBillable));
    const nonBillableSeconds = Math.max(0, periodSeconds - billableSeconds);

    return {
        todaySeconds,
        periodSeconds,
        billableSeconds,
        nonBillableSeconds,
        billablePercent: periodSeconds > 0 ? Math.round((billableSeconds / periodSeconds) * 100) : null,
        nonBillablePercent: periodSeconds > 0 ? Math.round((nonBillableSeconds / periodSeconds) * 100) : null
    };
}


/** Aggregates seconds per project for the active range, sorted highest first. */
export function computeProjectBreakdown(rangeEntries, projects) {
    const grouped = new Map();

    rangeEntries.forEach((entry) => {
        const current = grouped.get(entry.projectId) || 0;

        grouped.set(entry.projectId, current + Number(entry.durationSeconds || 0));
    });

    const rows = [];

    grouped.forEach((seconds, projectId) => {
        if (seconds <= 0) {
            return;
        }

        const projectIndex = projects.findIndex((item) => item.id === projectId);
        const project = projectIndex >= 0 ? projects[projectIndex] : null;
        const fallbackColor = FALLBACK_COLORS[(projectIndex >= 0 ? projectIndex : rows.length) % FALLBACK_COLORS.length];

        rows.push({
            projectId,
            name: project ? project.name : "Unknown project",
            color: project?.color || fallbackColor,
            seconds
        });
    });

    rows.sort((a, b) => b.seconds - a.seconds);

    const maxSeconds = rows.length > 0 ? Math.max(...rows.map((row) => row.seconds)) : 0;

    return rows.map((row) => ({
        ...row,
        percentOfMax: maxSeconds > 0 ? Math.max(4, Math.round((row.seconds / maxSeconds) * 100)) : 0
    }));
}


/** Computes daily totals across the selected range (for Mon-Sun breakdown bars). */
export function computeDailyBreakdown(rangeEntries, range) {
    const days = listDays(range);
    const buckets = days.map((day) => ({
        date: day,
        label: weekdayLabel(day),
        seconds: sumSeconds(rangeEntries.filter((entry) => entry.date === day))
    }));
    const maxSeconds = buckets.length > 0 ? Math.max(...buckets.map((item) => item.seconds)) : 0;

    return {
        days: buckets,
        maxSeconds,
        isTruncated: buckets.length > 7
    };
}


/** Formats seconds concisely above vertical day bars (e.g. "4h", "1h 30m", "0h"). */
export function formatCompactHours(seconds) {
    if (!seconds || seconds <= 0) {
        return "0h";
    }

    const totalMinutes = Math.floor(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (minutes === 0) {
        return `${hours}h`;
    }

    if (hours === 0) {
        return `${minutes}m`;
    }

    return `${hours}h ${minutes}m`;
}
