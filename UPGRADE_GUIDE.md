# Productivity Dashboard — consolidated upgrade (November 2026)

This ZIP **supersedes** the earlier `productivity-dashboard-integrated-upgrade.zip`.
It includes the full source tree, NOT your existing database, secrets, or installed packages.

## Added in this consolidated version

1. FullCalendar v7 interaction plugin and time-grid views: drag tasks/study sessions to a different date; drag or resize timed commitments; API errors revert the movement. Server-side time-block overlap validation remains active.
2. Single-owner authentication: one-time setup token; Argon2-hashed password; short-lived signed JWT bearer tokens; backend middleware guards API routes. The frontend offers sign-in, initial setup, and sign-out.
3. Adaptive study topics with per-topic difficulty, mastery, exam weighting, and prerequisites. AI can *suggest* an initial topic graph from text, subject to user approval. Cyclic/missing dependencies are rejected.
4. Deterministic adaptive scheduling: prerequisite ordering, more practice for difficult/low-mastery topics, spaced-recall suggestions, and capacity accounting for existing study sessions and calendar blocks. Preview-then-approve saves with a server-side recheck; stale previews are rejected.
5. Dockerfiles, Docker Compose with PostgreSQL, a local Nginx frontend/API proxy, sample environment configuration, and GitHub Actions checks.
6. More backend tests for authentication, API authorization, course/time-block operations, adaptive planning, and saved schedule conflict detection.

## IMPORTANT limitations (read before deploying)

- **Designed for one owner only.** This is NOT secure multi-user tenancy; there is no per-user ownership column across tasks, courses, materials, etc. Do not create multiple accounts or expose the instance as a shared service.
- **Not deployed or production-certified.** The Docker Compose stack binds to `127.0.0.1:8080` with plain HTTP for local evaluation. For remote/public access you must add HTTPS/TLS, reverse-proxy hardening, rate limiting, monitoring, backups, and a deployment security review.
- **No automatic SQLite-to-PostgreSQL import.** PostgreSQL in Docker starts empty. Your existing SQLite data remain in the original `backend/productivity.db`. Plan a separate, tested data migration before switching databases.
- **No verified runtime test in the artifact environment.** Python syntax and TypeScript syntax were checked. Dependencies were unavailable due to package-registry DNS failure, so `pytest` and `npm run build` must run on your Mac. CI is configured to run them once pushed to GitHub.
- The adaptive scheduler is a **transparent heuristic**, not a validated learning-science model or complete constraint solver. Mastery is user-rated; estimated difficulty/prerequisites from AI can be wrong. Time-block capacity is day-level, not detailed minute-by-minute slot selection. Separate all-day tasks are not treated as occupied minutes.
- The AI analyzer requires a valid OpenAI API key and billing; manual topic entry works without AI. Documents containing personal data are sent to the API if AI analysis is enabled.
- The existing document library stores extracted text, not original files. Full OCR and image interpretation remain out of scope.
- Session tokens are stored in browser sessionStorage (cleared on tab/browser session end). For an internet-facing service, use hardened HttpOnly cookies and CSRF controls or another audited auth solution.

## Local installation without losing existing data

1. Stop both current dev servers.
2. Back up your entire existing folder, **including** `backend/productivity.db` and `backend/.env` (these aren't included in this ZIP):

   ```bash
   cp -R ~/productivity-dashboard ~/productivity-dashboard-backup
   ```

3. Extract the new ZIP somewhere else. Copy its **source files** into `~/productivity-dashboard`, but **do not delete** `backend/productivity.db`, `backend/.env`, or your local Python virtual environment. SQLite tables for the new modules are created on startup.
4. Generate two independent strong random secrets (do not paste them in chat):

   ```bash
   python3 -c "import secrets; print(secrets.token_urlsafe(48)); print(secrets.token_urlsafe(48))"
   ```

5. Add these lines to your existing `backend/.env` file (substitute each secret):

   ```dotenv
   JWT_SECRET=your_first_generated_secret
   ADMIN_SETUP_TOKEN=your_second_generated_secret
   ```

   Keep `OPENAI_API_KEY` if configured. Don't commit `.env`.
6. Install dependencies and start the backend:

   ```bash
   cd ~/productivity-dashboard/backend
   source .venv/bin/activate
   python -m pip install -r requirements.txt
   python -m pytest -q
   uvicorn main:app --reload
   ```

7. In a second terminal, build and run the frontend:

   ```bash
   cd ~/productivity-dashboard/frontend
   npm install
   npm run build
   npm run dev
   ```

8. Open `http://localhost:5173`. Click **First time? Create the owner account**, enter your chosen username and a password of at least 12 characters, and paste `ADMIN_SETUP_TOKEN` from **your own** backend `.env`. Sign in. Once created, the setup endpoint refuses to create another user.
9. Try the calendar in **Week** view: create a time block in the Productivity Workspace and drag/resize it. Confirm changes persist after reload; attempt a conflicting move and confirm it is reverted.
10. Try Adaptive Study Planner: create two topics with a prerequisite, generate preview, approve, and check that sessions appear in your calendar and daily checklist.

## Docker Compose (local deployment proof-of-concept, *not* public hosting)

1. In repository root, copy `.env.example` to `.env` and replace all placeholders with strong randomly generated values. This is a **separate** file from the `backend/.env` used by local Uvicorn.
2. Run `docker compose up --build -d`.
3. Open `http://127.0.0.1:8080` and complete owner setup.
4. To stop: `docker compose down` (do **not** use `-v` unless you intentionally want to delete PostgreSQL data).
5. Before deploying remotely, configure HTTPS, backup/restore processes, a secure secret store, rate limiting, and proper monitoring. Test a PostgreSQL restore. The Compose stack intentionally does not publish PostgreSQL or FastAPI ports.

## Tests

Backend: `cd backend && python -m pytest -q`

Frontend: `cd frontend && npm install && npm run build`

GitHub Actions `.github/workflows/ci.yml` runs both commands on push / pull request.

These are a starting suite, **not exhaustive**. Further work should include component-level React tests, browser end-to-end tests, auth rate limiting, permission/CSRF tests if cookies are introduced, property-based scheduling tests, and database migration/restore tests.

## Design note

Do not configure `DATABASE_URL` to PostgreSQL locally until you are ready for the separate data migration: the default local SQLite URL is kept to preserve the work already saved on your Mac.
