# Turnly

Turnly is a full-workflow academic coursework platform that connects **Students**, **Instructors**, and **Administrators** across course management, assignment submissions, rubric grading, and platform observability.

## Workspaces & Capabilities

### Student Workspace (`/student/*`)
- **Dashboard & Deadlines**: Upcoming coursework, submission progress ring, and recent rubric feedback.
- **Courses & Assignments**: Enrolled course syllabi, learning outcomes, and PDF/DOCX/ZIP submission uploads.
- **Submissions, Grades & Calendar**: Submission history, rubric criterion breakdowns, and deadline calendar.

### Instructor Workspace (`/instructor/*`)
- **Assigned Courses (`/instructor/mycourses`)**: View courses assigned by Administration, copy enrollment codes, and manage section student rosters.
- **Assignments & Rubrics**: Create, edit, and publish rubric-backed assignments mapped to course outcomes.
- **Submissions & GradeBook**: Review student PDFs inline, score rubrics, save drafts, publish grades, and export CSV gradebooks.

### Administrator Workspace (`/admin/*`)
- **Dashboard & Reports**: Platform-wide KPIs, submission rates, and academic analytics.
- **User Management (`/admin/users`)**: Create, edit, activate/deactivate, and manage student, instructor, and admin accounts.
- **Course Management (`/admin/courses`)**: Create courses and assign or reassign sections to workspace instructors.
- **Activity Logs (`/admin/transactions`)**: Track everyday user actions (`activity_logs`) with Table/Timeline views, `/` quick-search, filter chips, CSV export, and retention archiving.
- **Audit Logs (`/admin/auditlogs`)**: Separate security and administrative audit trail (`audit_logs`) with before/after field diffs and CSV export.

## Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@gmail.com` | `admin123` |
| **Instructor** | `instructor@turnly.com` | `instructor123` |
| **Student** | `student@turnly.com` | `student123` |

## Run Locally

Requirements: Node.js `>=22.22.3` (or Node `24+`) and `npm`.

```bash
npm install
npm run dev:all
```

Open `http://localhost:3000`. `npm run dev:all` runs Nuxt (`:3000`) alongside `json-server` (`:3001`, proxied through `/api`).

## Unit & Component Testing

Turnly includes **16 Vitest + Vue Test Utils suites (173 test cases)** covering utilities, Zod validation schemas, SHA-256 audit hash-chain verification, composables, route middlewares, Pinia stores, and Vue UI components in an isolated `jsdom` environment.

```bash
npm test            # Run all unit and component test suites once
npm run test:watch  # Run Vitest in interactive watch mode
```

See [`docs/UNIT_TESTING.md`](docs/UNIT_TESTING.md) for the full testing architecture, suite inventory, defect log, and guidelines for authoring new tests.

## Production Build & Preview

In production, Nitro serves both the Nuxt frontend and built-in `/api/*` REST endpoints backed by `server/db.json` (`server/api/[...path].ts` and `server/api/health.get.ts`)—no separate `json-server` process is needed.

```bash
npm run build
npm run start
```

## Deploy on Render

This repository is pre-configured for **1-click deployment on Render** as a single Node Web Service via [`render.yaml`](render.yaml) and [`.node-version`](.node-version).

### Option 1: Render Blueprint (Recommended)
1. Commit and push all changes to your GitHub or GitLab repository.
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + → Blueprint**.
3. Select your repository and click **Apply**. Render automatically configures the build command, start command, environment variables, and `/api/health` health check.

### Option 2: Manual Render Web Service
If creating a **New + → Web Service** manually in Render:
- **Runtime**: `Node`
- **Build Command**: `npm ci --include=dev && npm run build`
- **Start Command**: `npm run start`
- **Health Check Path**: `/api/health`
- **Environment Variables**:
  - `NODE_ENV` = `production`
  - `NODE_VERSION` = `22`
  - `NITRO_HOST` = `0.0.0.0`
  - `NUXT_PUBLIC_API_BASE` = `/api`

> **Note on JSON DB Persistence on Render:**
> - **Free Plan**: Runtime `POST`/`PATCH`/`DELETE` operations persist for the lifetime of the running container and reset to `server/db.json` when Render spins down or redeploys the instance.
> - **Persistent Disk (Paid Plans)**: Attach a Render Disk (for example mounted at `/var/data`) and set `TURNLY_DB_FILE=/var/data/db.json`. On first boot, Turnly automatically seeds `/var/data/db.json` from `server/db.json` and backfills any new collections on future deploys.
# Turnly---Frontend
