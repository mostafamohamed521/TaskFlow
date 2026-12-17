<div align="center">

<img src="frontend/public/assets/branding/taskflow-gradient-lockup.png" alt="TaskFlow — Plan · Organize · Achieve" width="390" />

# TaskFlow

### Plan · Organize · Achieve

**A unified workspace for projects, teams, tasks, time tracking, and client collaboration — powered by ASP.NET Core and enhanced with AI.**

[![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![ASP.NET Core](https://img.shields.io/badge/ASP.NET-Core-0D2C26?style=for-the-badge)](https://learn.microsoft.com/aspnet/core/)
[![SQL Server](https://img.shields.io/badge/SQL-Server-C96F4A?style=for-the-badge&logo=microsoftsqlserver&logoColor=white)](https://www.microsoft.com/sql-server)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Gemini](https://img.shields.io/badge/AI-Gemini%20%2B%20n8n-4CAF7B?style=for-the-badge)](#ai-powered-features)

**DEPI Graduation Project • Full Stack .NET • 2026**

[Features](#key-features) · [AI Features](#ai-powered-features) · [Architecture](#system-architecture) · [Run Locally](#getting-started) · [Team](#project-team)

</div>

---

## ✨ Overview

TaskFlow is a full-stack project management platform designed to bring **people, projects, tasks, deadlines, time logs, and client deliverables** into one organized experience.

Built as a **modular monolith**, it combines a responsive HTML/CSS/JavaScript frontend with a secure **ASP.NET Core (.NET 10) Web API**, **Entity Framework Core**, **ASP.NET Core Identity**, and **SQL Server**. Two integrated AI workflows use **n8n Cloud and Google Gemini** to help teams plan tasks and understand project risks.

> **Project status:** The backend builds and starts locally, and the team manually verified sign-in, project creation, task creation, Kanban updates, AI task generation and saving, and AI project analysis. This is **not** a claim that every module, automated test, or production deployment has been fully validated.

## 🖥️ Product Preview

<div align="center">

<img src="UI/Dashboard/project/TaskFlow%20Website%20Redesign%20Dashboard.png" alt="TaskFlow project dashboard design preview" width="91%" />

<sub>Project dashboard — UI preview from the repository.</sub>

<br/><br/>

<table>
<tr>
<td width="50%"><img src="UI/Dashboard/project/TaskFlow%20All%20Projects%20Dashboard.png" alt="TaskFlow projects overview UI preview" /></td>
<td width="50%"><img src="UI/Dashboard/project/TaskFlow%20Workspace%20Dashboard%20Overview.png" alt="TaskFlow workspace overview UI preview" /></td>
</tr>
<tr><td align="center"><sub>Projects overview</sub></td><td align="center"><sub>Workspace overview</sub></td></tr>
</table>

</div>

> These images are UI previews included in the repository. Screen content and sample metrics are illustrative; actual data comes from the running application.

## 🚀 Key Features

| Area | Capabilities |
| --- | --- |
| 🔐 **Authentication & Security** | Registration, sign-in, account management, ASP.NET Core Identity, cookie authentication, CSRF protection, resource authorization |
| 🏢 **Workspaces** | Team workspaces, memberships, invitations, roles, access boundaries |
| 📁 **Projects** | Project creation and management, member access, status and progress tracking |
| ✅ **Tasks & Kanban** | Create and update tasks, priorities, assignments, checklists, comments, drag-and-drop workflow |
| ⏱️ **Time & Planning** | Timers, manual time entries, calendar, Gantt, milestones, reporting |
| 🤝 **Clients & Delivery** | Client management, controlled client portal, deliverables and reviews |
| 🧠 **AI Assistance** | Task generation from descriptions; project summaries, risks and recommended next actions |

## 🧠 AI-Powered Features

Two AI features are integrated into **Project Overview**. The browser **never calls the Gemini API or n8n webhooks directly**.

### 01 — AI Task Generator

Turn a short project description into structured task suggestions:

- **Input:** project description and authorized project context.
- **Output:** task title, description, priority, and estimated hours.
- **Human review:** suggested tasks are displayed before saving.
- **Persistence:** selected tasks are validated and created through the existing backend task service and SQL Server transaction.

### 02 — AI Project Summary & Risk Analysis

Analyze a project's authorized task snapshot to generate:

- **Project health:** `On Track`, `Attention Needed`, or `At Risk`.
- **Progress summary** informed by task statuses and counts.
- **Risks** grounded in the supplied project data.
- **Next actions** the team can review and prioritize.

The analysis is informational, **does not automatically modify project data**, and may require human verification.

### AI Request Flow

```mermaid
flowchart TD
    U[User in TaskFlow] --> F[Frontend / Fetch API]
    F --> B[ASP.NET Core API]
    B --> A{Authenticated and authorized?}
    A -->|No| X[Reject request]
    A -->|Yes| N[n8n Cloud Webhook]
    N --> V[Validate input and prepare prompt]
    V --> G[Google Gemini API]
    G --> R[Validate structured JSON]
    R --> B
    B --> F
    F --> D{Task suggestions?}
    D -->|Yes| H[User reviews and selects tasks]
    H --> S[Backend saves selected tasks in SQL Server]
    D -->|No - project analysis| I[Show summary, risks and next actions]
```

**Technical implementation:** `backend/src/TaskFlow.Api/Features/Ai/`

| File | Responsibility |
| --- | --- |
| `AiController.cs` | Authenticated API endpoints |
| `AiProjectService.cs` | Authorization, project snapshot preparation, task application |
| `AiN8nClient.cs` | Server-side n8n HTTP calls and response validation |
| `AiDtos.cs` | Request/response data contracts |

**AI endpoints** (require authentication and CSRF for POST requests):

```http
POST /api/v1/ai/projects/{projectId}/generate-tasks
POST /api/v1/ai/projects/{projectId}/apply-tasks
POST /api/v1/ai/projects/{projectId}/summary
```

> All AI workflow design, integration, and implementation were handled by **Mostafa Mohamed Mahmoud**.

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI[HTML / CSS / Vanilla JS] -->|Fetch + Cookie + CSRF| API[ASP.NET Core Web API / .NET 10]
    API --> ID[ASP.NET Core Identity]
    API --> MOD[Feature Modules and Services]
    MOD --> EF[EF Core / Code First]
    EF --> DB[(SQL Server)]
    MOD -->|Server-side request| N8N[n8n Cloud]
    N8N --> GEM[Google Gemini]
```

**Architecture:** One deployable **modular monolith**, separated into feature areas rather than independent microservices. EF Core **Code First** entities and migrations manage the relational schema.

### Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript, Fetch API |
| Backend | C#, ASP.NET Core Web API, .NET 10 |
| Authentication | ASP.NET Core Identity, HttpOnly cookies, antiforgery / CSRF |
| Data | Entity Framework Core, SQL Server, Code First migrations |
| AI orchestration | n8n Cloud webhooks |
| AI model | Google Gemini API |
| Tooling | Visual Studio, Git, GitHub, PowerShell |

## 📂 Project Structure

```text
TaskFlow/
├── frontend/
│   ├── index.html               # Landing page
│   ├── pages/                   # Public, auth and application pages
│   ├── css/                     # Tokens, shared styles and page styles
│   ├── js/                      # UI, API client and feature logic
│   └── public/assets/           # Branding and illustrations
├── backend/
│   ├── TaskFlow.slnx            # Visual Studio solution
│   ├── src/TaskFlow.Api/
│   │   ├── Program.cs           # Application configuration
│   │   ├── Common/              # Middleware, shared concerns, extensions
│   │   ├── Data/                # DbContext, migrations and seed
│   │   ├── Infrastructure/      # Infrastructure services
│   │   └── Features/            # Domain feature modules, including Ai/
│   └── tests/
│       ├── TaskFlow.UnitTests/
│       └── TaskFlow.IntegrationTests/
├── UI/                           # Design/reference screenshots
├── docs/                         # Technical and setup documentation
└── README.md
```

## ⚙️ Getting Started

### Prerequisites

- **.NET 10 SDK** and Visual Studio with ASP.NET and web development workload.
- **SQL Server LocalDB**, SQL Server Express, or another supported SQL Server instance.
- A static web server for the frontend (VS Code Live Server or Python).
- Optional: an **n8n** instance and **Google Gemini API key** for AI features.

### 1. Clone and open the backend

```powershell
git clone <YOUR-REPOSITORY-URL>
cd TaskFlow\backend
dotnet restore TaskFlow.slnx
dotnet build TaskFlow.slnx
```

Or open `backend/TaskFlow.slnx` in Visual Studio, set **TaskFlow.Api** as the startup project, and build the solution.

### 2. Configure SQL Server securely

From `backend/src/TaskFlow.Api`, use **Manage User Secrets** in Visual Studio, or run:

```powershell
cd src\TaskFlow.Api
dotnet user-secrets set "ConnectionStrings:TaskFlow" "Server=(localdb)\MSSQLLocalDB;Database=TaskFlow_Dev;Trusted_Connection=True;TrustServerCertificate=True"
cd ..\..
```

The Development configuration applies existing EF Core migrations on startup. **Back up any important database before applying schema changes.**

### 3. Configure AI integration (optional)

In the `TaskFlow.Api` User Secrets store, set the following values using your **own** n8n production webhook URLs and a **new, private** shared secret:

```json
{
  "TaskFlowAI:N8n:TaskGeneratorUrl": "https://YOUR-N8N-HOST/webhook/taskflow-ai-tasks",
  "TaskFlowAI:N8n:ProjectSummaryUrl": "https://YOUR-N8N-HOST/webhook/taskflow-ai-summary",
  "TaskFlowAI:N8n:SharedSecret": "YOUR_NEW_PRIVATE_SECRET"
}
```

In n8n, configure both workflows with header authentication named `X-TaskFlow-Secret` and store the Gemini key in an n8n credential. **Never commit real credentials** to Git or expose them in browser JavaScript.

Detailed AI setup: [docs/ai-n8n/README_SETUP_AR.md](docs/ai-n8n/README_SETUP_AR.md).

### 4. Run the backend

From the `backend` directory:

```powershell
dotnet run --project src/TaskFlow.Api/TaskFlow.Api.csproj --launch-profile http
```

Development API URL: **http://localhost:5080**

Health check:

```http
GET http://localhost:5080/health/live
```

Expected when running normally: `200 Healthy`.

### 5. Run the frontend

Open a **second terminal** at the repository root:

```powershell
cd frontend
py -m http.server 5500
```

Open **http://localhost:5500/** (use `localhost`, not `127.0.0.1`, when running the API on `localhost` to avoid cookie/CSRF hostname mismatches).

By default, the frontend's API base URL is configured in `frontend/js/data/api-config.js`. To complete browser requests, the origin must also be permitted by backend CORS settings.

> **Important for sign-in:** This app uses cookie authentication and CSRF tokens. The frontend fetches `GET /api/v1/auth/csrf-token` and sends the token in `X-XSRF-TOKEN` for requests that change data. Keep browser cookies enabled and the dev hostnames consistent.

## 🧪 Testing and Verification

The team has manually confirmed the following local flows:

| Check | Observed result |
| --- | --- |
| Backend solution build | ✅ 3 projects built successfully, 0 errors |
| API startup / database migration status | ✅ Started; database reported up to date |
| Health endpoint | ✅ HTTP 200 (`Healthy`) |
| User sign-in | ✅ Successful after localhost cookie/CSRF alignment |
| Create project | ✅ Project appeared in Projects |
| Create task | ✅ Task appeared in Tasks |
| Kanban update | ✅ Status persisted after page refresh |
| AI task generation and save | ✅ Generated tasks appeared in Tasks |
| AI project summary | ✅ Health, summary, risks and next actions displayed |

Run automated tests locally:

```powershell
cd backend
dotnet test TaskFlow.slnx
```

**Verification notes:** Successful compilation of test projects does not by itself mean the tests passed. End-to-end coverage for every feature, external integrations, and production deployment still requires further validation. OpenAPI documentation returned an internal-server error in one local development check; it should be diagnosed before relying on it.

## 🔒 Security Highlights

- Secure cookie-based authentication using **ASP.NET Core Identity**.
- CSRF protection for state-changing requests.
- Workspace/project-level access checks enforced **server-side**.
- n8n/Gemini credentials kept on the server or in n8n credentials—not the frontend.
- AI input/output validation and explicit **human approval** before persisting generated tasks.
- User Secrets for local development. **Do not commit** `.env`, secrets, connection strings with passwords, uploaded private data, or API keys.

## 👥 Project Team

| Team member | Responsibility |
| --- | --- |
| **Mostafa Mohamed Mahmoud** — Team Leader | Authentication, Users, Security, Shared Services, Integration, **complete AI implementation (n8n + Gemini)** |
| **Ahmed Reda Ahmed Sedik** | Workspaces, Projects, memberships and invitations |
| **Ahd Ammar Eisa El-Baqary** | Time Tracking, Calendar, Gantt and Reports |
| **Alaa Essam Hamed Abdelkader** | Tasks, Kanban, assignments, checklists and comments |
| **Eman Mohamed Masad El-Metwally** | Clients, Client Portal, deliverables and reviews |

**Academic program:** Digital Egypt Pioneers Initiative (DEPI) — Full Stack .NET  
**Instructor:** Eng. Mohamed El-Sokkary

## 🗺️ Roadmap

- [x] Core backend and SQL Server integration
- [x] Working sign-in, projects, tasks and Kanban flows (manual verification)
- [x] Gemini-powered task generation and project analysis (manual verification)
- [ ] Complete automated integration and end-to-end verification
- [ ] Resolve OpenAPI documentation issue and validate all API docs
- [ ] Production deployment, monitoring and operational hardening
- [ ] Advanced forecasting and scheduling automation

## 📚 Documentation

- [AI + n8n setup (Arabic)](docs/ai-n8n/README_SETUP_AR.md)
- [Frontend guide](frontend/README.md)
- [Full local run guide](docs/deployment/RUN_FULL_PROJECT.md)
- [Testing notes](docs/testing/TEST_RESULTS.md)
- [Known gaps](docs/KNOWN_GAPS.md)

---

<div align="center">

**TaskFlow — Plan · Organize · Achieve**

*Built as a DEPI Full Stack .NET graduation project • 2026*

</div>
