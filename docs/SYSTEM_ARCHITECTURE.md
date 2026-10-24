# Turnly System Architecture

## Overview

Turnly is a full-stack web application built with Nuxt 4, Vue 3, Pinia, Nitro server routes, and TypeScript. It supports separate student and instructor experiences.

```mermaid
flowchart LR
    Browser[Web Browser]

    subgraph Nuxt[Nuxt Application]
        Pages[Vue Pages and Layouts]
        Stores[Pinia Stores]
        Shared[Shared TypeScript Utilities]
        Nitro[Nitro API Routes]
        Data[In-Memory Data Utilities]
    end

    Browser --> Pages
    Pages --> Stores
    Stores -->|HTTP JSON /api| Nitro
    Nitro --> Shared
    Nitro --> Data
    Data --> Nitro
    Nitro -->|JSON Response| Stores
```

## Main Layers

### Presentation Layer

- Vue pages provide student and instructor user interfaces.
- Nuxt layouts provide role-specific navigation and page structure.
- Vue templates render assignment, submission, grading, feedback, course, and calendar views.

### State Layer

- Pinia stores manage authentication and student dashboard state.
- The auth store stores the session token and current user.
- The student dashboard store fetches assignments, computes statuses, and performs submissions.

### API Layer

Nitro server routes expose `/api` endpoints:

- `/api/auth/signup` creates a student or instructor account.
- `/api/auth/login` validates credentials and creates a session token.
- `/api/auth/logout` removes the session token.
- `/api/auth/me` returns the current authenticated user.
- `/api/student/dashboard` returns assignments and submission data for the authenticated student.
- `/api/student/assignments/:id/submit` creates a submission for the authenticated student.

### Data Layer

The current prototype uses module-level in-memory arrays and maps:

- `authUsers` stores registered users.
- `tokens` maps session tokens to user IDs.
- `assignments` stores assignment definitions.
- `submissions` maps users to assignment submissions and grades.

## Authentication Flow

```mermaid
sequenceDiagram
    actor Student
    participant UI as Vue Page
    participant Auth as Pinia Auth Store
    participant API as Auth API Route
    participant DB as In-Memory Auth Data

    Student->>UI: Submit login or signup form
    UI->>Auth: Call login or signup
    Auth->>API: POST /api/auth/login or /api/auth/signup
    API->>DB: Validate or create user
    DB-->>API: User record
    API->>DB: Create session token
    API-->>Auth: Token and safe user object
    Auth-->>UI: Store token and redirect by role
```

Passwords are not stored securely and should not be used for production authentication.

## Student Dashboard Flow

```mermaid
sequenceDiagram
    actor Student
    participant Store as Dashboard Store
    participant API as Student Dashboard API
    participant Data as Dashboard Data Utility

    Student->>Store: Open dashboard
    Store->>API: GET /api/student/dashboard
    API->>API: Validate bearer token and student role
    API->>Data: itemsFor(authenticatedUser.id)
    Data-->>API: Assignments with user submissions
    API-->>Store: Assignment response
    Store->>Store: Calculate statuses, counts, progress, and feedback
    Store-->>Student: Render dashboard
```

The submission response and dashboard response are filtered by `userId`. Seed data may belong only to a specific demo account and is not inherited by a new account.

## Assignment Submission Flow

```mermaid
sequenceDiagram
    actor Student
    participant Page as Dashboard Page
    participant Store as Dashboard Store
    participant API as Submit API
    participant Data as Submission Data

    Student->>Page: Select assignment and submit
    Page->>Store: submit(assignmentId)
    Store->>API: POST /api/student/assignments/:id/submit
    API->>API: Validate token, role, and assignment
    API->>Data: Add submission for authenticated user
    Data-->>API: Updated assignment item
    API-->>Store: Submitted assignment
    Store->>Store: Replace assignment and refresh status
    Store-->>Student: Update dashboard
```

## Shared Models

`shared/utils/assignments.ts` defines the assignment, feedback, status, and formatting contracts used by both client and server code.

The main status model is:

```text
pending -> submitted -> graded
   or
pending -> overdue
```

`submittedAt` distinguishes submitted work. `grade` distinguishes graded work.

## Security and Prototype Limitations

- Authentication is mocked in memory and is not production-ready.
- Data resets whenever the Nitro server restarts.
- Passwords are stored as plain text in the prototype.
- There is no persistent database, file storage service, role database, enrollment model, or server-side file validation.
- Student data isolation depends on matching `userId` to the authenticated account.
- A real deployment requires a database, password hashing, secure sessions, authorization policies, and durable file storage.

## Recommended Production Architecture

```mermaid
flowchart TB
    Browser[Browser]
    CDN[Static Assets and CDN]
    App[Nuxt Server and UI]
    Auth[Identity Provider or Auth Service]
    API[Protected Application APIs]
    DB[(Relational Database)]
    Files[(Object Storage)]

    Browser --> CDN
    CDN --> Browser
    Browser --> App
    App --> Auth
    App --> API
    API --> DB
    API --> Files
```

Recommended persistence entities include `users`, `roles`, `courses`, `enrollments`, `assignments`, `submissions`, `grades`, and `feedback`.
