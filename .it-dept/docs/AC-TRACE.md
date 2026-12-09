# AC-TRACE — Acceptance Criteria Traceability Matrix

All automated tests live in `test/` (singular) and are executed via `.it-dept/verify.sh` using `/opt/homebrew/bin/node`.

## Verification Command
```bash
./.it-dept/verify.sh
```
Which executes:
1. `/opt/homebrew/bin/node --check server.js`
2. `/opt/homebrew/bin/node --check public/app.js`
3. `/opt/homebrew/bin/node --test test/*.test.js`

## Traceability Matrix

| AC ID | Requirement Summary | Task | Test File | Concrete Test Cases / Assertions |
|---|---|---|---|---|
| **AC-01** | Remove all email functionality (Brevo, Resend, Nodemailer/SMTP), `nodemailer` from `package.json`, and email env vars from `render.yaml` & `.env.example` | `T-01` | `test/api.test.js` | - `package.json` `dependencies` has `express` and no `nodemailer`<br>- `render.yaml` has no `RECIPIENT_EMAILS`, `SENDER_EMAIL`, `BREVO_API_KEY`, `RESEND_API_KEY`, `SMTP_*`, `FROM_EMAIL`<br>- `.env.example` has `PORT=3000` and no email env vars<br>- `server.js` source contains no `nodemailer`, `brevo`, `resend`, or SMTP transport |
| **AC-02** | `GET /api/health` returns `{ ok: true, exams: 2 }` with no email fields | `T-01` | `test/api.test.js` | - Start `createApp().listen(0)`<br>- `GET /api/health` returns `200` with deep-equal `{ ok: true, exams: 2 }`<br>- Assert `emailConfigured`, `provider`, `recipients` are `undefined` (`!('emailConfigured' in body)`, etc.) |
| **AC-03** | `GET /api/exams` returns 2 exams × 20 questions without `correct_answers` or `explanation` | `T-01` | `test/api.test.js` | - `GET /api/exams` returns `200`, `ok === true`, `exams.length === 2`<br>- Each exam has `questions.length === 20`<br>- Every question lacks `correct_answers` and `explanation` keys |
| **AC-04** | `POST /api/submit` accepts `{ studentName, examSlug, answers, durationSeconds }`, validates only `studentName` and `examSlug`, grades radio & checkbox (Q6), returns `{ ok: true, result }` with NO `emailStatus` | `T-01` | `test/api.test.js` | - Missing/whitespace `studentName` -> `400 { ok: false, error }`<br>- Missing `examSlug` -> `400 { ok: false, error }`<br>- Unknown `examSlug` -> `404 { ok: false, error }`<br>- Valid submit without `studentClass`/`studentEmail` -> `200 { ok: true, result }`<br>- Assert `!('emailStatus' in body)`, `!('studentClass' in body.result)`, `!('studentEmail' in body.result)`<br>- Grades radio questions and multi-select checkbox Q6 accurately, returns `score`, `score10`, `percent`, `durationText`, `submittedAt`, and `details` with `explanation` |
| **AC-05** | Landing form has ONLY 1 input (`#student-name`), removes `#student-class` and `#student-email`, validates only `studentName`, removes email copy | `T-02` | `test/frontend.test.js` | - Parse `public/index.html`: `#start-form` contains only `#student-name` (`input` count === 1), no `#student-class` or `#student-email`<br>- Header `#teacher-note` & modal `#modal-message` / `#app.js` contain no email-sending text or recipient email addresses<br>- Execute `app.js` DOM behavior with mocked `document`/`window`/`fetch`/`localStorage`: submitting empty name shows `#form-error`; submitting non-empty name starts exam |
| **AC-06** | Active exam bar, `localStorage` draft (`tofas_python_l1_render_draft_v2`), result header, and copy-summary show only `studentName`; result screen has NO `#email-status-banner` and NO `#btn-retry-email` while retaining `#btn-copy-summary` | `T-02` | `test/frontend.test.js` | - `public/index.html` lacks `#email-status-banner`, `#email-status-title`, `#email-status-desc`, `#btn-retry-email` and contains `#btn-copy-summary`<br>- `public/app.js` uses `DRAFT_KEY = "tofas_python_l1_render_draft_v2"`<br>- Simulated exam start sets `#active-student-info` to `studentName` only<br>- Simulated submit sets `#result-student-meta` without class/email, renders score tiles, filter tabs, Vietnamese `review-explanation`, and `#btn-copy-summary` writes summary without class/email |
| **AC-07** | Visual design system (`public/styles.css`) preserved cleanly with zero broken styles, zero console errors, and `README.md` updated without email/Brevo/SMTP instructions | `T-02` | `test/frontend.test.js` | - `public/styles.css` retains core CSS custom properties (`--paper`, `--ink`, `--cobalt`, `--emerald`, `--crimson`, `--font-sans`, `--font-mono`) and layout classes without orphan email-banner dependency issues<br>- `node --check public/app.js` passes and simulated page lifecycle emits zero `console.error`/uncaught exceptions<br>- `README.md` contains no `Brevo`, `Resend`, `SMTP`, `BREVO_API_KEY`, `SMTP_PASS`, `RECIPIENT_EMAILS`, or teacher recipient emails |
