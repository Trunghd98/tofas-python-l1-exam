# Code & Security Review Summary — Iteration 1

- **Tasks Audited:** `T-01` (Backend), `T-02` (Frontend & Docs)
- **Reviewer Mode:** Independent `qa-security` (`Model: "pro"`) reviewing only specs (`PRD.md`, `CONTRACT.md`, `AC-TRACE.md`, `DESIGN.md`), `git diff`, and objective `verify-task.sh` outputs.

## Task Audit Outcomes

| Task | Description | Attempts | `verify-task.sh` | QA Approved | Blocking / Security Findings |
|---|---|---:|---:|---:|---|
| `T-01` | Remove email backend and simplify submit API | 1 | `0` (4/4 pass) | Yes | None (`npm install` advisory noted for `package-lock.json`) |
| `T-02` | Simplify student form to name-only and remove email UI | 1 | `0` (7/7 pass) | Yes | None |

## Security & UI Fidelity Notes
- **Server-Side Answer Protection:** `GET /api/exams` strips `correct_answers` and `explanation` on all 40 questions before reaching the browser; grading happens strictly in `POST /api/submit`.
- **XSS Safety:** All dynamic strings (`studentName`, prompts, option text, explanations) in `public/app.js` are written via `.textContent` or `escapeHtml()` inside the single-pass Python highlighter.
- **No Leftover Secrets/Credentials:** Zero Brevo, Resend, Nodemailer, SMTP, or personal email strings remain in `server.js`, `package.json`, `render.yaml`, `.env.example`, `public/*`, or `README.md`.
- **UI Fidelity:** Visual tokens, typography (`Be Vietnam Pro` & `JetBrains Mono`), two-column landing layout, exam navigator, and result review cards match `.it-dept/docs/DESIGN.md`.
