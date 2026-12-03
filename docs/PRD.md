# Product Requirements Overview (PRD) — SkillSphere AI

**Tagline:** Learn Anything. Teach Everything. Grow Everywhere.

## 1. Vision

SkillSphere AI is a global AI-powered learning and teaching marketplace and workspace connecting learners, educators, and administrators in one cohesive platform.

## 2. Core Account Model (Planned)

- A single user account can hold both **learner** and **teacher** capabilities.
- Teacher capabilities require an application and **admin approval** workflow.
- **Admin** permissions are strictly separated and audited.

## 3. Planned Feature Roadmap (Post-M0)

The following capabilities define the target product scope and are **not implemented in M0**:

- Learner and teacher authentication, session management, and profile workflows
- Teacher application submission and admin review/approval
- Free and paid recorded courses, categories, lessons, and progress tracking
- Live classes, scheduling, and teacher bookings
- Payments and teacher payouts
- Personalized AI learning roadmaps
- AI conversational tutor
- AI-generated quizzes and assessments
- AI course and teacher recommendations
- Reviews and verifiable certificates
- Messaging, notifications, and admin dashboard

## 4. M0 Scope

M0 establishes only the technical foundation:

- Monorepo structure with pnpm workspaces
- Shared TypeScript contracts and Zod validation packages
- React + Vite + Tailwind CSS frontend shell
- Express + TypeScript API foundation with real health and database probes
- MongoDB Atlas / Mongoose connection manager
- Python FastAPI AI service shell with `/health`
- Security defaults, CI pipeline, Docker setup, and core documentation
