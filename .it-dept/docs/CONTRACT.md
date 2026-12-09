# CONTRACT — API, DOM, Draft & Task Boundaries

This document is the single source of truth between backend (`T-01`) and frontend (`T-02`) implementations and QA verification.

---

## 1. HTTP API Contract (`server.js`)

### 1.1 `GET /api/health`
- **Response `200 OK` (`application/json`):**
```json
{
  "ok": true,
  "exams": 2
}
```
- **Forbidden keys:** `emailConfigured`, `provider`, `recipients`.

### 1.2 `GET /api/exams`
- **Response `200 OK` (`application/json`):**
```json
{
  "ok": true,
  "exams": [
    {
      "title": "string",
      "short_title": "string",
      "slug": "tofas-python-l1-1 | tofas-python-l1-2",
      "course": "string",
      "exam_type": "string",
      "total_questions": 20,
      "total_images": 0,
      "questions": [
        {
          "index": 1,
          "question_id": "string",
          "input_type": "radio | checkbox",
          "question_type": "string",
          "prompt": "string",
          "code": "string | null",
          "options": [
            {
              "label": "A",
              "option_id": "string",
              "is_code": false,
              "content": "string"
            }
          ]
        }
      ]
    }
  ]
}
```
- **Forbidden keys on every question:** `correct_answers`, `explanation`.

### 1.3 `POST /api/submit`
- **Request Body (`application/json`):**
```json
{
  "studentName": "Nguyễn Minh Anh",
  "examSlug": "tofas-python-l1-1",
  "answers": {
    "9371": ["A"],
    "9376": ["A", "C"]
  },
  "durationSeconds": 125
}
```
  - `studentName`: required non-empty string after `.trim()`.
  - `examSlug`: required non-empty string matching an exam in `data/exams.json`.
  - `answers`: optional object mapping `question_id` -> `string[]` (defaults to `{}` if omitted/non-object).
  - `durationSeconds`: optional number >= 0 (clamped with `Math.max(0, Math.floor(Number(durationSeconds) || 0))`).
  - `studentClass` and `studentEmail` MUST NOT be required, read, or returned.

- **Response `200 OK` (`application/json`):**
```json
{
  "ok": true,
  "result": {
    "studentName": "Nguyễn Minh Anh",
    "examSlug": "tofas-python-l1-1",
    "examTitle": "Tài liệu luyện tập TOFAS Python L1-1",
    "shortTitle": "Đề L1-1",
    "score": 18,
    "totalQuestions": 20,
    "score10": 9.0,
    "percent": 90,
    "durationSeconds": 125,
    "durationText": "02:05",
    "submittedAt": "2026-12-09 18:00:00",
    "details": [
      {
        "index": 1,
        "questionId": "9371",
        "selected": ["A"],
        "correct": ["A"],
        "isCorrect": true,
        "question": {
          "index": 1,
          "question_id": "9371",
          "input_type": "radio",
          "prompt": "string",
          "code": "string | null",
          "options": [],
          "correct_answers": ["A"],
          "explanation": "string"
        }
      }
    ]
  }
}
```
  - **Forbidden top-level keys:** `emailStatus`.
  - **Forbidden keys on `result`:** `studentClass`, `studentEmail`.

- **Response `400 Bad Request` (`application/json`)** when `studentName` (trimmed) is empty OR `examSlug` (trimmed) is empty:
```json
{
  "ok": false,
  "error": "Vui lòng nhập họ và tên và chọn đề thi."
}
```

- **Response `404 Not Found` (`application/json`)** when `examSlug` is non-empty but does not match any exam:
```json
{
  "ok": false,
  "error": "Không tìm thấy đề thi được yêu cầu."
}
```

- **Response `500 Internal Server Error` (`application/json`)** on unexpected server error:
```json
{
  "ok": false,
  "error": "Có lỗi xảy ra khi chấm bài trên máy chủ."
}
```

---

## 2. DOM & Client Storage Contract (`public/index.html`, `public/app.js`)

### 2.1 Removed DOM IDs (MUST NOT exist in `public/index.html` or be referenced in `public/app.js`)
- `#student-class`
- `#student-email`
- `#email-status-banner`
- `#email-status-title`
- `#email-status-desc`
- `#btn-retry-email`

### 2.2 Required DOM IDs & Behaviors
| Element ID | View | Contract |
|---|---|---|
| `#view-landing`, `#view-exam`, `#view-result` | All | 3 SPA views toggled via `.hidden`. |
| `#course-title`, `#teacher-note` | Landing | Header title & subtitle with NO email-sending wording or recipient email addresses. |
| `#exam-selector` | Landing | Radio group rendering 2 exam options (`tofas-python-l1-1`, `tofas-python-l1-2`). |
| `#start-form` | Landing | Contains ONLY 1 `<input>` element (`#student-name`, `name="studentName"`, `type="text"`, `required`). |
| `#student-name` | Landing | Label `"Họ và tên *"`, validated non-empty on submit (`#form-error` shown if empty). |
| `#form-error` | Landing | Validation error banner (`role="alert"`). |
| `#draft-resume-box`, `#draft-resume-text`, `#btn-resume-draft`, `#btn-discard-draft` | Landing | Resumes or discards `tofas_python_l1_render_draft_v2`. |
| `#btn-start-exam` | Landing | Submit button starting the selected exam. |
| `#active-exam-title` | Exam | Shows `exam.title`. |
| `#active-student-info` | Exam | Shows ONLY `state.student.name` (no parentheses, class, or email). |
| `#exam-timer`, `#exam-progress`, `#btn-submit-top`, `#btn-submit-side`, `#btn-exit-exam` | Exam | Topbar & sidebar controls. |
| `#question-number`, `#question-type-badge`, `#question-prompt`, `#question-code-wrap`, `#question-code-label`, `#question-code`, `#options-list`, `#btn-prev`, `#btn-flag`, `#btn-next`, `#question-grid` | Exam | Question stage & 20-cell navigator. |
| `#submit-modal`, `#modal-message`, `#btn-modal-cancel`, `#btn-modal-confirm` | Modal | Confirmation copy mentions server grading only (NO email-sending mention). |
| `#result-exam-title` | Result | `"Kết quả: " + res.examTitle`. |
| `#result-student-meta` | Result | `"Học sinh: " + res.studentName + " — Nộp lúc: " + res.submittedAt` (no class/email). |
| `#result-correct-count`, `#result-score-10`, `#result-percent`, `#result-duration` | Result | 4 score tiles. |
| `#btn-copy-summary` | Result | Clean action button in result top actions / toolbar; copies summary containing `Học sinh: <studentName>` (no class/email). |
| `#btn-next-exam`, `#btn-back-home` | Result | Navigation buttons to switch exam or return to landing. |
| `.filter-tab[data-filter="all\|correct\|wrong"]`, `#review-list` | Result | Filter tabs and review cards with Vietnamese `explanation`. |

### 2.3 `localStorage` Draft Schema
- **Key:** `"tofas_python_l1_render_draft_v2"`
- **JSON Shape:**
```json
{
  "examSlug": "tofas-python-l1-1",
  "student": {
    "name": "Nguyễn Minh Anh"
  },
  "answers": {
    "9371": ["A"]
  },
  "flagged": {
    "9371": true
  },
  "currentIndex": 0,
  "elapsedSeconds": 42
}
```
- `student` contains ONLY `{ name }` (no `className`, no `email`).

### 2.4 Copy Summary Text Format (`#btn-copy-summary`)
```text
KẾT QUẢ TOFAS PYTHON LEVEL 1
Học sinh: <studentName>
Đề thi: <examTitle>
Điểm: <score>/<totalQuestions> (<score10.toFixed(1)>/10 - <percent>%)
Thời gian: <durationText>
Nộp lúc: <submittedAt>
```

---

## 3. Task Decomposition & Disjoint File Ownership

| Task ID | Title | Owner | Depends On | Acceptance Criteria | Owned Files (Disjoint) |
|---|---|---|---|---|---|
| **T-01** | Remove email backend and simplify submit API | `engineer` | — | `AC-01`, `AC-02`, `AC-03`, `AC-04` | `server.js`, `package.json`, `render.yaml`, `.env.example`, `test/api.test.js`, `.it-dept/verify.sh` |
| **T-02** | Simplify student form to name-only and remove email UI | `engineer` | `T-01` | `AC-05`, `AC-06`, `AC-07` | `public/index.html`, `public/app.js`, `public/styles.css`, `README.md`, `test/frontend.test.js` |

- `data/exams.json` is **read-only** and MUST NOT be modified by either task.
- Neither engineer may touch files outside their task's `owned_files`.
