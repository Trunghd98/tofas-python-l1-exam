# Staging Release & Verification Report — TOFAS Python L1 Exam Web (Iteration 1)

- **Project:** `tofas-python-l1-exam` (`TOFAS Python L1 Exam Web`)
- **Workspace:** `/Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app`
- **Branch:** `it-dept/iter-1` (HEAD `6fce68a`, parent `d2e9556`, branched from `main` `9609871`)
- **Remote:** `origin` -> `https://github.com/Trunghd98/tofas-python-l1-exam.git`
- **Date:** 2026-12-09
- **Phase:** `RELEASE` (Staging-only verification; zero production commands or credentials used)
- **Status:** **PASS — Ready for Gate 2 Release Approval**

---

## 1. Clean Configuration & Secret Audit

Audited `render.yaml`, `package.json`, `package-lock.json`, `.env.example`, `README.md`, `server.js`, and `public/*` for any leftover email, SMTP, Brevo, Resend, or Nodemailer configuration or secrets:

| File | Audit Result | Details |
|---|---|---|
| `package.json` | Clean | Only `express` (`^4.21.2`) in `dependencies`; `nodemailer` removed; `"start": "node server.js"`, `"test": "node --test test/*.test.js"` |
| `package-lock.json` | Clean (modified in working tree) | `nodemailer` lock entries removed (`-11 / +1` lines); `npm prune` confirmed `0 vulnerabilities` across `69` packages |
| `render.yaml` | Clean | `type: web`, `name: tofas-python-l1-exam`, `runtime: node`, `plan: free`, `buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`; zero `envVars` entries |
| `.env.example` | Clean | Contains `PORT=3000` only; zero email/SMTP/API key placeholders |
| `README.md` | Clean | Documents local setup, `npm test`, and Render deployment with zero Brevo/Resend/SMTP references |
| `server.js` | Clean | Zero `nodemailer`, Brevo, Resend, or `SMTP_*` transport code; `/api/health`, `/api/exams`, and `/api/submit` operate without email fields |
| `public/*` | Clean | Zero `#student-class`, `#student-email`, `#email-status-banner`, or `#btn-retry-email` elements |

Pattern scan (`grep -rnE "nodemailer|brevo|resend|smtp|SMTP|BREVO|RESEND|SENDER_EMAIL|RECIPIENT_EMAIL"`) across `package.json`, `render.yaml`, `.env.example`, `README.md`, `server.js`, `public/`, and `package-lock.json` returned **0 matches** (matches exist only inside negative-assertion tests in `test/api.test.js` and `test/frontend.test.js`).

> **Note for release commit:** `package-lock.json` currently has uncommitted cleanup changes in the working tree from removing `nodemailer` lock entries. Ensure `package-lock.json` (and `.it-dept` release artifacts) are committed on `it-dept/iter-1` before merging to `main`.

---

## 2. Dependency Prune & Objective Verification (`verify-task.sh`)

### `npm prune`
```text
up to date, audited 69 packages in 771ms

18 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
```

### `/Users/trunghd/.gemini/config/plugins/it-department/scripts/verify-task.sh`
Executed against `/Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app` (with `BypassSandbox: true` because sandbox blocks loopback `127.0.0.1` TCP sockets in `test/api.test.js`). Exit code: **`0`**.

```text
[verify-task] Running custom .it-dept/verify.sh...
✔ AC-01: email dependencies, transport code, and email env vars are completely removed (3.332917ms)
✔ AC-02: GET /api/health returns { ok: true, exams: 2 } with no email fields (171.947125ms)
✔ AC-03: GET /api/exams returns 2 exams x 20 questions without leaking answers or explanations (8.8885ms)
✔ AC-04: POST /api/submit validates studentName and examSlug, grades radio & checkbox, and omits emailStatus/studentClass/studentEmail (49.940916ms)
✔ AC-05: landing form has only #student-name, removes class/email inputs, removes email copy, and validates only studentName (14.847584ms)
✔ AC-06: draft v2, active exam bar, result header, review cards, and copy summary use studentName only with no email banner/retry (14.940292ms)
✔ AC-07: design tokens in styles.css preserved cleanly and README.md has no Brevo/Resend/SMTP instructions (1.519542ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 382.983416
```

---

## 3. Staging Startup & Smoke Test Evidence

Started the Express application directly on a local staging port (`PORT=3458 node server.js`) and executed HTTP smoke checks before shutting down cleanly with `SIGTERM`:

- **Startup log:** `TOFAS Python L1 server running on port 3458`
- **`GET /api/health`:** HTTP `200` -> `{"ok":true,"exams":2}`
- **`GET /`:** HTTP `200` -> `#student-name` present (`true`), `#student-class` absent (`false`), `#student-email` absent (`false`)
- **`GET /api/exams`:** HTTP `200` -> `count: 2`, `qCounts: [20, 20]`, `leaksAnswers: false`
- **`POST /api/submit` (blank `studentName`):** HTTP `400` -> `{"ok":false,"error":"Vui lòng nhập họ và tên và chọn đề thi."}`
- **`POST /api/submit` (valid submission):** HTTP `200` -> `ok: true`, `studentName: "Staging Smoke Test"`, `totalQuestions: 20`, `hasEmailStatus: false`, `durationText: "00:42"`

Cross-reference: Full browser E2E verification on `http://localhost:3457/` passed all user flows with 0 console/network errors (see `.it-dept/reports/qa-report.md`).

---

## 4. Verified Staging Rollback Procedure

If a regression is found on a staging branch or Render staging/preview instance before production merge:

1. **Local / Staging Git Rollback:**
   ```bash
   # Option A: Revert the latest commit on the staging iteration branch
   git checkout it-dept/iter-1
   git revert --no-edit HEAD
   npm ci
   npm test

   # Option B: Reset local staging test checkout back to baseline main (9609871)
   git checkout main
   npm ci
   PORT=3458 npm start
   ```
2. **Render Staging / Preview Service Rollback (if preview/staging service is enabled on Render):**
   - Open Render Dashboard -> select the staging/preview web service -> **Deploys** -> select the previous healthy deploy -> click **Rollback to this deploy**.
   - Re-verify `GET /api/health` returns HTTP `200` with `{"ok":true}`.
