# ARCH — System Architecture & Verification Design

## 1. Architecture Overview
The application is a monolithic Node.js + Express web service serving static vanilla HTML/CSS/JS assets from `public/` and JSON REST endpoints from `server.js`, backed by static read-only exam definitions in `data/exams.json`.

```
Browser (public/index.html + public/app.js + public/styles.css)
  │
  ├── GET  /api/health  ──▶ { ok: true, exams: 2 }
  ├── GET  /api/exams   ──▶ 2 exams × 20 sanitized questions (no correct_answers / explanation)
  └── POST /api/submit  ──▶ Server-side grading against data/exams.json ──▶ { ok: true, result }
```

## 2. Target Repository Folder Structure
```text
tofas-render-app/
├── .env.example              # PORT=3000 only (no email env vars)
├── .gitignore
├── .it-dept/
│   ├── verify.sh             # Objective verification script (syntax + node --test)
│   └── docs/                 # PRD, ARCH, CONTRACT, AC-TRACE, DESIGN
├── README.md                 # Setup & usage docs without email/Brevo/SMTP
├── data/
│   └── exams.json            # Immutable 2 × 20 TOFAS Python L1 exam bank
├── package.json              # Only express dependency (nodemailer removed)
├── public/
│   ├── app.js                # Client state, localStorage draft v2, views & review UI
│   ├── index.html            # 3-view SPA shell (Landing, Exam, Result)
│   └── styles.css            # Preserved design system + clean result-actions styling
├── render.yaml               # Render web service blueprint (no email envVars)
├── server.js                 # Exports createApp(); listens only if require.main === module
└── test/                     # Singular "test/" directory for node --test
    ├── api.test.js           # Backend & API contract tests (T-01)
    └── frontend.test.js      # Static HTML/JS/CSS/README & DOM contract tests (T-02)
```

## 3. Key Design Decisions

### 3.1 `server.js` `createApp()` Refactor
- `server.js` MUST define and export `createApp()` (e.g. `module.exports = { createApp }`) that constructs and returns an Express application instance configured with `express.json({ limit: "1mb" })`, `express.static(path.join(__dirname, "public"))`, `/api/health`, `/api/exams`, `/api/submit`, and the `*` SPA fallback.
- `server.js` MUST only call `app.listen(PORT, ...)` when `require.main === module`:
  ```js
  if (require.main === module) {
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`TOFAS Python L1 server running on port ${PORT}`);
    });
  }
  ```
- **Why:** Allows `test/api.test.js` (and `test/frontend.test.js` if needed) to call `createApp().listen(0)` on an ephemeral OS-assigned port (`server.address().port`), avoiding `EADDRINUSE` collisions and eliminating process-spawning flakiness.

### 3.2 Grading & Data Integrity
- `data/exams.json` is loaded synchronously at startup (or module load) and never mutated.
- `GET /api/exams` explicitly projects only safe public fields (`title`, `short_title`, `slug`, `course`, `exam_type`, `total_questions`, `total_images`, and per question: `index`, `question_id`, `input_type`, `question_type`, `prompt`, `code`, `options`).
- `POST /api/submit` normalizes `answers[question_id]` into a deduplicated, sorted string array and compares exact array equality against sorted `correct_answers` — supporting both `radio` (single answer) and `checkbox` (multi-select, e.g. Q6) uniformly.
- Timestamps use `Asia/Ho_Chi_Minh` (`YYYY-MM-DD HH:mm:ss`) via `Intl.DateTimeFormat("sv-SE", ...)`.

### 3.3 Client State & `localStorage` Draft Key Migration
- Changing `DRAFT_KEY` from `"tofas_python_l1_render_draft_v1"` to `"tofas_python_l1_render_draft_v2"` prevents stale v1 drafts (containing `className` and `email`) from leaking into the simplified student state `{ name }`.
- No external frontend dependencies are introduced; `public/app.js` remains ES5-compatible IIFE vanilla JS checked with `node --check public/app.js`.

### 3.4 Verification Harness (`.it-dept/verify.sh`)
- Test directory MUST be `test/` (singular), NOT `tests/`.
- `.it-dept/verify.sh` MUST be executable (`chmod +x`) and use `/opt/homebrew/bin/node` explicitly (fallback to `command -v node` only if `/opt/homebrew/bin/node` is missing, or invoke `/opt/homebrew/bin/node` directly as specified):
  ```bash
  #!/usr/bin/env bash
  set -euo pipefail
  NODE_BIN="/opt/homebrew/bin/node"
  "$NODE_BIN" --check server.js
  "$NODE_BIN" --check public/app.js
  "$NODE_BIN" --test test/*.test.js
  ```
- **Why:** Guarantees deterministic syntax validation and execution under Node v26 (`node:test` built-in runner) with zero extra devDependencies.

## 4. Risk Mitigation
| Risk | Mitigation |
|---|---|
| Residual email references in `package.json`, `render.yaml`, `.env.example`, or `README.md` | Automated assertions in `test/api.test.js` and `test/frontend.test.js` scan these files to forbid `nodemailer`, `brevo`, `resend`, `SMTP_`, `RECIPIENT_EMAILS`, `SENDER_EMAIL`, `FROM_EMAIL`. |
| Unhandled `null` DOM lookups in `public/app.js` after removing `#student-class`, `#student-email`, `#email-status-banner`, `#btn-retry-email` | Remove all references to deleted element IDs from `el` map and event bindings in `public/app.js`, verified via browser/JSDOM-free DOM simulation or AST/runtime tests in `test/frontend.test.js`. |
| Broken layout in Result view after removing `#email-status-banner` | Preserve `#btn-copy-summary` inside a clean action bar (`.result-actions-bar` or `.result-top-actions` — see `DESIGN.md` & `CONTRACT.md`) using existing `.btn` tokens. |
