# Turnly

Turnly is a coursework coordination app that helps students and instructors manage assignments from publishing through submission and grading. It brings course work, deadlines, submission status, and feedback together in one place.

## Who it's for

- **Students** who want to see their courses, track assignment deadlines, follow submission status, and review grades and instructor feedback.
- **Instructors** who want to organize courses and assignments, review student work, and keep grading progress visible.

## Key features

### Student workspace

- Dashboard with a summary of coursework and upcoming deadlines.
- Course and assignment views, including assignment statuses such as pending, overdue, submitted, and graded.
- Submission history and status tracking.
- Calendar for viewing coursework and due dates.
- Grades, course performance summaries, and instructor feedback.
- In-app notifications for assignments, submissions, grades, and feedback.
- Profile, appearance, and account settings.

### Instructor workspace

- Dashboard with published assignments and submissions that need review.
- Create, edit, publish, and manage assignments.
- Submission review queue with grading and feedback tools.
- Submission status filters and CSV export.
- Course, calendar, gradebook, and account settings views.

## Run locally

Turnly uses Nuxt for the web app and JSON Server as a local mock REST API.

Requirements: Node.js and npm.

```bash
npm install
npm run dev:all
```

Open [http://localhost:3000](http://localhost:3000). The `dev:all` command starts Nuxt and JSON Server together. The API listens on port `3001` and is proxied through the Nuxt app at `/api`.

To run the services separately, use two terminals:

```bash
npm run dev
```

```bash
npm run api
```

## Build

```bash
npm run build
npm run preview
```

## Deploy on Render

This project includes a [render.yaml](render.yaml) Blueprint and `.node-version` (`22.22.3`) configured for a single Node Web Service on Render. In production, Nitro serves both the Nuxt application and built-in `/api/*` REST endpoints seeded from `server/db.json` (plus a `/api/health` endpoint for Render health checks).

### Option 1: Blueprint (`render.yaml`)

1. Push this repository to GitHub/GitLab.
2. In the Render dashboard, select **New + → Blueprint** and connect the repository.
3. Render detects `render.yaml` automatically (`buildCommand: npm ci && npm run build`, `startCommand: npm run start`, `healthCheckPath: /api/health`).

### Option 2: Manual Web Service

- **Environment / Runtime**: Node
- **Build Command**: `npm ci && npm run build`
- **Start Command**: `npm run start`
- **Health Check Path**: `/api/health`
- **Environment Variables**:
  - `NODE_VERSION=22.22.3`
  - `NITRO_HOST=0.0.0.0`
  - `NUXT_PUBLIC_API_BASE=/api`

> **Persistence note:** On Render's free tier, writes to `server/db.json` are ephemeral across redeploys or restarts. For persistent runtime writes across restarts on paid plans, mount a Render Disk (for example at `/var/data`) and set `TURNLY_DB_FILE=/var/data/db.json`. To connect an external API instead of the built-in mock server, set `NUXT_PUBLIC_API_BASE` or `NUXT_API_PROXY_TARGET`.

## Technology

- Nuxt 4 and Vue 3
- Pinia for client-side state
- JSON Server for the local API, with sample data in `server/db.json`
- Lucide icons

## Prototype note

The included JSON Server and sample accounts are intended for local development and demonstration. They are not a production backend or authentication system.
