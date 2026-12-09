# QA Report — TOFAS Python L1 Exam Web (Iteration 1)

- **Workspace:** `/Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app`
- **Branch:** `it-dept/iter-1`
- **Date:** 2026-12-09
- **Result:** **PASS** (7/7 automated tests + live browser E2E passed with 0 console/network errors)

---

## 1. Automated Verification (`.it-dept/verify.sh`)

Command executed: `/Users/trunghd/.gemini/config/plugins/it-department/scripts/verify-task.sh /Users/trunghd/Desktop/TCNF/crawl_data/tofas-render-app` (run with `BypassSandbox: true` because sandbox blocks loopback `127.0.0.1` TCP connect in `test/api.test.js`).

- `node --check server.js`: PASS
- `node --check public/app.js`: PASS
- `node --test test/*.test.js`: **7 / 7 passed, 0 failed, 0 skipped**
  - `AC-01`: Email dependencies (`nodemailer`), Brevo/Resend/SMTP transport logic, and email env vars completely removed.
  - `AC-02`: `GET /api/health` returns `{ ok: true, exams: 2 }` with no email fields.
  - `AC-03`: `GET /api/exams` returns 2 exams × 20 questions without `correct_answers` or `explanation`.
  - `AC-04`: `POST /api/submit` validates `studentName` & `examSlug` (`400`/`404`), grades radio & checkbox (`Q6`), omits `emailStatus`, `studentClass`, and `studentEmail`.
  - `AC-05`: Landing form contains only `#student-name`, removes `#student-class` and `#student-email`, removes email copy, validates `studentName` only.
  - `AC-06`: Draft `tofas_python_l1_render_draft_v2`, `#active-student-info`, `#result-student-meta`, and `#btn-copy-summary` use `studentName` only; `#email-status-banner` and `#btn-retry-email` removed.
  - `AC-07`: Design tokens in `public/styles.css` preserved cleanly; `README.md` free of Brevo/Resend/SMTP setup instructions.

---

## 2. Live Browser E2E Verification (`http://localhost:3457/`)

Verified via `browser` subagent against `BROWSER_HOST_FACTS` (`visited_origins: http://localhost:3457`, `blocked_origins: none`, screenshot `final_step_19.png`):

1. **Landing & Validation:** `#start-form` contains exactly 1 input (`#student-name`); whitespace-only submit shows `#form-error` (`Vui lòng nhập Họ và tên trước khi bắt đầu.`); entering `Nguyễn Minh Anh` starts Đề L1-1.
2. **Active Exam & Draft Resume:** `#active-student-info` shows `Nguyễn Minh Anh` only; Q2 option D preserves 4-space indentation; Q6 displays `Chọn nhiều đáp án` badge and supports multi-select (`A` + `D`) + flagging; page reload restores 4/20 selections & flag via `#btn-resume-draft`.
3. **Server Grading & Result Review:** `POST /api/submit` returns HTTP `200` with `3 / 20`, `1.5 / 10`, `15%`, `#email-status-banner` absent, `#btn-retry-email` absent, `#btn-copy-summary` copies summary, filter tabs (`20`, `3`, `17`) and Vietnamese explanations work, and `Làm tiếp Đề L1-2` loads Q1 cleanly.
4. **Console & Responsive Check:** 0 console/page errors, 0 failed network requests, single-column responsive collapse verified cleanly.
