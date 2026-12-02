/**
 * TaskFlow — Mock Task Service (demo data only, no backend).
 * Seed dataset matching the approved Archived Tasks design (Page 1, rows 1-4)
 * plus realistic records for Pages 2 and 3 (12 archived tasks total).
 */

export const INITIAL_ARCHIVED_TASKS = [
    {
        id: "TSK-0487",
        title: "Update landing page copy",
        project: "Restaurant Website",
        columnName: "Done",
        previousStatus: "Done",
        archivedBy: "Alaa Salem",
        archivedByInitials: "AS",
        archivedByAvatarClass: "avatar-as",
        archivedDateShort: "Nov 18, 2026",
        archivedDateFull: "Nov 18, 2026, 2:24 PM",
        archivedTimestamp: 1795011840000,
        dateBucket: "nov-13-20",
        priority: "High",
        assignee: "Alaa Salem",
        estimatedMinutes: 180,
        loggedMinutes: 165,
        labels: ["Copywriting", "Marketing", "Hero Section"],
        description: "Update the landing page copy with the latest product positioning and key benefits.",
        checklist: [
            { label: "Audit hero headline & subheadline clarity", done: true },
            { label: "Align seasonal menu callouts with brand voice", done: true },
            { label: "Final stakeholder sign-off", done: true }
        ]
    },
    {
        id: "TSK-0482",
        title: "Review old navigation concept",
        project: "Restaurant Website",
        columnName: "In Review",
        previousStatus: "In Review",
        archivedBy: "Maya Khan",
        archivedByInitials: "MK",
        archivedByAvatarClass: "avatar-mk",
        archivedDateShort: "Nov 16, 2026",
        archivedDateFull: "Nov 16, 2026, 11:10 AM",
        archivedTimestamp: 1794827400000,
        dateBucket: "nov-13-20",
        priority: "Medium",
        assignee: "Maya Khan",
        estimatedMinutes: 120,
        loggedMinutes: 95,
        labels: ["UX Wireframe", "Navigation"],
        description: "Evaluate early header navigation wireframes before finalizing the responsive mega-menu.",
        checklist: [
            { label: "Compare two-tier vs single-bar desktop nav", done: true },
            { label: "Document mobile drawer spacing findings", done: true }
        ]
    },
    {
        id: "TSK-0475",
        title: "Prepare launch checklist v1",
        project: "TaskFlow Web App",
        columnName: "To Do",
        previousStatus: "To Do",
        archivedBy: "Mostafa R.",
        archivedByInitials: "MR",
        archivedByAvatarClass: "avatar-mr",
        archivedDateShort: "Nov 12, 2026",
        archivedDateFull: "Nov 12, 2026, 4:45 PM",
        archivedTimestamp: 1794501900000,
        dateBucket: "nov-1-12",
        priority: "High",
        assignee: "Mostafa R.",
        estimatedMinutes: 240,
        loggedMinutes: 60,
        labels: ["Release", "QA", "Checklist"],
        description: "Draft initial QA, DNS, and release readiness checklist for version 1.0 deployment.",
        checklist: [
            { label: "Verify SSL certificate & staging redirects", done: true },
            { label: "Superseded by v2 release runbook", done: false }
        ]
    },
    {
        id: "TSK-0469",
        title: "Resolve legacy mobile menu",
        project: "TaskFlow Web App",
        columnName: "In Progress",
        previousStatus: "In Progress",
        archivedBy: "Alaa Salem",
        archivedByInitials: "AS",
        archivedByAvatarClass: "avatar-as",
        archivedDateShort: "Nov 10, 2026",
        archivedDateFull: "Nov 10, 2026, 9:30 AM",
        archivedTimestamp: 1794303000000,
        dateBucket: "nov-1-12",
        priority: "Medium",
        assignee: "Alaa Salem",
        estimatedMinutes: 150,
        loggedMinutes: 110,
        labels: ["Accessibility", "Mobile UI"],
        description: "Fix touch-target overlap and focus trap behavior in the deprecated drawer navigation.",
        checklist: [
            { label: "Reproduce focus leak on 390px viewport", done: true },
            { label: "Replaced by unified App Shell sidebar", done: true }
        ]
    },
    {
        id: "TSK-0461",
        title: "Draft autumn catering brochure",
        project: "Restaurant Website",
        columnName: "Done",
        previousStatus: "Done",
        archivedBy: "Maya Khan",
        archivedByInitials: "MK",
        archivedByAvatarClass: "avatar-mk",
        archivedDateShort: "Nov 08, 2026",
        archivedDateFull: "Nov 08, 2026, 3:15 PM",
        archivedTimestamp: 1794150900000,
        dateBucket: "nov-1-12",
        priority: "Low",
        assignee: "Maya Khan",
        estimatedMinutes: 180,
        loggedMinutes: 180,
        labels: ["Print", "Seasonal"],
        description: "Prepare downloadable PDF catering package overview for private event inquiries.",
        checklist: [
            { label: "Export print-ready CMYK PDF", done: true }
        ]
    },
    {
        id: "TSK-0454",
        title: "Audit legacy CSS color variables",
        project: "TaskFlow Web App",
        columnName: "Done",
        previousStatus: "Done",
        archivedBy: "Mostafa R.",
        archivedByInitials: "MR",
        archivedByAvatarClass: "avatar-mr",
        archivedDateShort: "Nov 05, 2026",
        archivedDateFull: "Nov 05, 2026, 1:05 PM",
        archivedTimestamp: 1793883900000,
        dateBucket: "nov-1-12",
        priority: "Medium",
        assignee: "Mostafa R.",
        estimatedMinutes: 120,
        loggedMinutes: 120,
        labels: ["Design Tokens", "Refactor"],
        description: "Consolidate pre-brand hex values into the Forest & Warm Beige foundation token sheet.",
        checklist: [
            { label: "Map all button & surface variables", done: true }
        ]
    },
    {
        id: "TSK-0448",
        title: "Explore monochrome logo lockups",
        project: "Brand Refresh",
        columnName: "In Review",
        previousStatus: "In Review",
        archivedBy: "Alaa Salem",
        archivedByInitials: "AS",
        archivedByAvatarClass: "avatar-as",
        archivedDateShort: "Nov 03, 2026",
        archivedDateFull: "Nov 03, 2026, 5:40 PM",
        archivedTimestamp: 1793727600000,
        dateBucket: "nov-1-12",
        priority: "Low",
        assignee: "Alaa Salem",
        estimatedMinutes: 90,
        loggedMinutes: 85,
        labels: ["Branding", "Identity"],
        description: "Test single-color stamp variations of the TF ribbon mark for dark packaging.",
        checklist: [
            { label: "Verify legibility at 24px favicon size", done: true }
        ]
    },
    {
        id: "TSK-0440",
        title: "Prototype reservation widget v1",
        project: "Restaurant Website",
        columnName: "To Do",
        previousStatus: "To Do",
        archivedBy: "Maya Khan",
        archivedByInitials: "MK",
        archivedByAvatarClass: "avatar-mk",
        archivedDateShort: "Nov 01, 2026",
        archivedDateFull: "Nov 01, 2026, 10:20 AM",
        archivedTimestamp: 1793528400000,
        dateBucket: "nov-1-12",
        priority: "Medium",
        assignee: "Maya Khan",
        estimatedMinutes: 210,
        loggedMinutes: 45,
        labels: ["Booking", "Prototype"],
        description: "Initial table booking date/time picker concept replaced by native calendar slot.",
        checklist: [
            { label: "Collect party size input constraints", done: true }
        ]
    },
    {
        id: "TSK-0432",
        title: "Benchmark Kanban card density",
        project: "TaskFlow Web App",
        columnName: "Done",
        previousStatus: "Done",
        archivedBy: "Alaa Salem",
        archivedByInitials: "AS",
        archivedByAvatarClass: "avatar-as",
        archivedDateShort: "Oct 28, 2026",
        archivedDateFull: "Oct 28, 2026, 4:00 PM",
        archivedTimestamp: 1793203200000,
        dateBucket: "oct-2026",
        priority: "Medium",
        assignee: "Alaa Salem",
        estimatedMinutes: 120,
        loggedMinutes: 115,
        labels: ["Kanban", "Research"],
        description: "Measure card height and metadata scanning speed across 1440px and 1920px monitors.",
        checklist: [
            { label: "Test 3-column vs 4-column board readability", done: true }
        ]
    },
    {
        id: "TSK-0425",
        title: "Archive summer menu photography",
        project: "Restaurant Website",
        columnName: "Done",
        previousStatus: "Done",
        archivedBy: "Mostafa R.",
        archivedByInitials: "MR",
        archivedByAvatarClass: "avatar-mr",
        archivedDateShort: "Oct 24, 2026",
        archivedDateFull: "Oct 24, 2026, 12:15 PM",
        archivedTimestamp: 1792844100000,
        dateBucket: "oct-2026",
        priority: "Low",
        assignee: "Mostafa R.",
        estimatedMinutes: 60,
        loggedMinutes: 60,
        labels: ["Assets", "Media"],
        description: "Retire seasonal summer dish banners after autumn menu rollout.",
        checklist: [
            { label: "Tag high-res assets in media archive", done: true }
        ]
    },
    {
        id: "TSK-0419",
        title: "Draft typography scale comparison",
        project: "Brand Refresh",
        columnName: "In Progress",
        previousStatus: "In Progress",
        archivedBy: "Maya Khan",
        archivedByInitials: "MK",
        archivedByAvatarClass: "avatar-mk",
        archivedDateShort: "Oct 19, 2026",
        archivedDateFull: "Oct 19, 2026, 3:50 PM",
        archivedTimestamp: 1792425000000,
        dateBucket: "oct-2026",
        priority: "Medium",
        assignee: "Maya Khan",
        estimatedMinutes: 90,
        loggedMinutes: 75,
        labels: ["Typography", "Inter"],
        description: "Compare Inter 14px/15px body sizing across dense tables and read-only side drawers.",
        checklist: [
            { label: "Confirm Inter 600/700 contrast ratios", done: true }
        ]
    },
    {
        id: "TSK-0411",
        title: "Initial client portal permission notes",
        project: "TaskFlow Web App",
        columnName: "Done",
        previousStatus: "Done",
        archivedBy: "Mostafa R.",
        archivedByInitials: "MR",
        archivedByAvatarClass: "avatar-mr",
        archivedDateShort: "Oct 14, 2026",
        archivedDateFull: "Oct 14, 2026, 11:05 AM",
        archivedTimestamp: 1791975900000,
        dateBucket: "oct-2026",
        priority: "High",
        assignee: "Mostafa R.",
        estimatedMinutes: 150,
        loggedMinutes: 150,
        labels: ["Security", "Client Portal"],
        description: "Document privacy boundaries ensuring internal comments never leak to client views.",
        checklist: [
            { label: "Review sharing flags with Eman", done: true }
        ]
    }
];

export function createSeedTasks() {
    return structuredClone(INITIAL_ARCHIVED_TASKS);
}
