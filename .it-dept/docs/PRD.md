# PRD — TOFAS Python Level 1 Web Exam (No-Email Simplification)

## 1. Overview & Goal
The **TOFAS Python Level 1** web application (`tofas-python-l1-exam`) allows students to practice two 20-question Python Level 1 exams (`tofas-python-l1-1` and `tofas-python-l1-2`) with server-side grading, instant review with Vietnamese explanations, and zero answer leakage prior to submission.

This iteration removes all email notification dependencies (Brevo, Resend, Nodemailer/SMTP) and simplifies student onboarding to a single required **Họ và tên** (`studentName`) field while preserving the existing visual design system and exam experience.

## 2. Target Users
- **Students:** Practice TOFAS Python Level 1 multiple-choice questions (`radio` single-choice and `checkbox` multi-select) without needing class codes or email addresses.
- **Instructors / Maintainers:** Host a lightweight, zero-secret Express web service on Render or locally without configuring email API keys or SMTP credentials.

## 3. Scope
### In Scope
- Remove all email dispatch code, email providers, and email environment configuration (`Brevo`, `Resend`, `SMTP` / `nodemailer`).
- Simplify `GET /api/health` and `POST /api/submit` responses to omit email metadata and `studentClass` / `studentEmail`.
- Refactor `server.js` to export `createApp()` for clean automated testing alongside standalone CLI execution (`require.main === module`).
- Simplify the landing form to a single required input (`#student-name`), remove `#student-class` and `#student-email`, and remove all email-related copy.
- Bump `localStorage` draft key to `tofas_python_l1_render_draft_v2` storing only `student.name` (no class/email).
- Remove `#email-status-banner` and `#btn-retry-email` from the result screen while keeping `#btn-copy-summary`, score summary tiles, filter tabs, and question review cards with Vietnamese explanations.
- Update `README.md` to reflect the simplified setup (no Brevo/Resend/SMTP instructions).
- Add automated verification tests (`test/api.test.js`, `test/frontend.test.js`) and `.it-dept/verify.sh`.

### Out of Scope
- Visual redesign of `public/styles.css` (user locked the existing visual design at Gate 0).
- Changes to question content, answers, or explanations in `data/exams.json`.
- Database persistence or user authentication.

## 4. Functional & Non-Functional Requirements
- **FR-01 (No Email Backend):** Server has zero email transport dependencies (`nodemailer` removed) and performs zero outbound email HTTP/SMTP calls.
- **FR-02 (Server-Side Grading):** `GET /api/exams` never exposes `correct_answers` or `explanation`; `POST /api/submit` grades both `radio` and `checkbox` questions on the server and returns full review details after submission.
- **FR-03 (Single-Field Student Entry):** Student enters only `Họ và tên` (`#student-name`) to start an exam.
- **FR-04 (Draft Persistence & Copy Summary):** In-progress exams persist in `localStorage` under `tofas_python_l1_render_draft_v2`, and completed results support copying a clean text summary via `#btn-copy-summary`.
- **NFR-01 (Security & Privacy):** No secrets or email credentials required in `.env` or `render.yaml`.
- **NFR-02 (Testability):** `server.js` exports `createApp()` so `node --test` runs against ephemeral port `0` with zero port conflicts.

## 5. Numbered Acceptance Criteria

| ID | Acceptance Criterion |
|---|---|
| **AC-01** | Remove all email functionality (Brevo, Resend, Nodemailer/SMTP) from `server.js`, remove `nodemailer` from `package.json`, and remove all email environment variables (`BREVO_API_KEY`, `RESEND_API_KEY`, `SMTP_*`, `RECIPIENT_EMAILS`, `SENDER_EMAIL`, `FROM_EMAIL`) from `render.yaml` and `.env.example`. |
| **AC-02** | `GET /api/health` returns HTTP `200` with `{ ok: true, exams: 2 }` and includes no email fields (`emailConfigured`, `provider`, `recipients` removed). |
| **AC-03** | `GET /api/exams` returns HTTP `200` with `{ ok: true, exams }` containing 2 exams × 20 questions each, and no question object exposes `correct_answers` or `explanation`. |
| **AC-04** | `POST /api/submit` accepts `{ studentName, examSlug, answers, durationSeconds }`, validates only non-empty `studentName` and valid `examSlug` (does not require or return `studentClass` or `studentEmail`), grades both `radio` and `checkbox` (Q6) questions server-side, and returns HTTP `200` with `{ ok: true, result }` and NO `emailStatus` key. |
| **AC-05** | Landing page form (`public/index.html`, `public/app.js`) has ONLY 1 input field (`Họ và tên`, `#student-name`), removes `#student-class` and `#student-email`, validates only `studentName`, and removes all email-sending copy from header/subtitle and submit modal. |
| **AC-06** | Active exam bar (`#active-student-info`), `localStorage` draft (`tofas_python_l1_render_draft_v2`), result header (`#result-student-meta`), and copy-summary (`#btn-copy-summary`) show only `studentName` (no class/email), and the result screen has NO `#email-status-banner` and NO `#btn-retry-email` (retaining `#btn-copy-summary` as a clean action button alongside score tiles, filter tabs, and Vietnamese explanations). |
| **AC-07** | Existing visual design system (`public/styles.css`) is preserved cleanly with zero broken styles, zero console/syntax errors, and `README.md` is updated to remove all email/Brevo/Resend/SMTP instructions. |
