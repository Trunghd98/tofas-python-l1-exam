# DESIGN — Locked Visual Design System (Existing Style Preserved)

> **Gate 0 Lock Decision:** At Gate 0, the user explicitly chose to **keep the current visual design style**. Do NOT invent a new aesthetic, palette, typography, or layout redesign. All styles remain anchored in `public/styles.css`.

---

## 1. Aesthetic Direction & Typography
- **Style:** Clean, high-contrast academic assessment workspace ("Paper & Ink" light surface paired with dark IDE code blocks).
- **Primary Sans Font:** `"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (base `16px`, `line-height: 1.6`, `-webkit-font-smoothing: antialiased`).
- **Monospace Code/Numeric Font:** `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (`.mono`, `.code-block`, `.option-text`, `.option-code`, `.option-indicator`, `.grid-cell`, `.brand-badge`).
- **Google Fonts Import (`public/index.html`):**
  `Be Vietnam Pro` (`400;500;600;700`) and `JetBrains Mono` (`400;500;600`).

---

## 2. Locked CSS Design Tokens (`:root` in `public/styles.css`)

| Token | Hex Value | Usage |
|---|---|---|
| `--paper` | `#f7f9fc` | Page canvas background |
| `--surface` | `#ffffff` | Cards, topbars, navigator panel, inputs |
| `--surface-alt` | `#f0f4f9` | Secondary hover, student pill, explanation callout |
| `--ink` | `#132238` | Primary text, brand badge, active filter/grid cell |
| `--muted` | `#52637a` | Subtitles, labels, metadata |
| `--border` | `#d7e0ec` | Standard card/button dividers |
| `--border-strong` | `#b6c5d8` | Inputs, secondary buttons, hover borders |
| `--cobalt` | `#1d4ed8` | Primary CTA, selected option/exam, focus ring (`2px solid var(--cobalt)`) |
| `--cobalt-soft` | `#eff4ff` | Selected card tint, main score tile, answered grid cell |
| `--emerald` | `#0f766e` | Correct answer accent & status text |
| `--emerald-soft` | `#ecfdf5` | Correct option/status background |
| `--crimson` | `#be123c` | Required `*`, validation error, wrong answer accent |
| `--crimson-soft` | `#fff1f2` | Error box, wrong pick option/status background |
| `--amber` | `#b45309` | Multi-select badge, flagged button, draft resume box |
| `--amber-soft` | `#fffbeb` | Multi-select badge, flagged button, draft box background |
| `--code-bg` | `#161f30` | Python code block background (`#101726` label header) |
| `--code-ink` | `#e6edf7` | Python code block foreground |
| `--code-border` | `#27344d` | Python code block border |

Syntax highlight token colors inside `.code-block` and `.option-code`:
- `.tok-kw`: `#93c5fd` (`font-weight: 600`)
- `.tok-fn`: `#fde68a`
- `.tok-str`: `#86efac`
- `.tok-num`: `#fda4af`

---

## 3. Layout Geometry & Component States

### 3.1 View 1 — Landing (`#view-landing`, `.view-landing`)
- Max width `1120px`, padding `32px 24px 56px`.
- `.landing-topbar`: Flex `.brand-mark` with `48px × 48px` `.brand-badge` (`Py`), `.site-title` (`24px`, `700`), and simplified `.site-subtitle` (`14px`, `--muted`) describing server-side grading & review (no email copy).
- `.landing-grid`: 2-column grid (`1.25fr 0.95fr`, `32px` gap; collapses to `1fr` at `<= 900px`).
  - Left: `.intro-block` + `.exam-list` of `.exam-option` radio cards (`.is-selected` uses `--cobalt` border + `--cobalt-soft` fill) with `.pill` & `.pill-draft`.
  - Right: `.student-card` (`border-radius: 12px`, `padding: 24px`) containing **only** the single `.field` for `#student-name` (`Họ và tên *`), `#form-error`, `#draft-resume-box`, and `#btn-start-exam` (`.btn.btn-primary.btn-block`).

### 3.2 View 2 — Active Exam (`#view-exam`, `.view-exam`)
- Sticky `.exam-topbar` (`max-width: 1200px` inner) showing `#active-exam-title` and `#active-student-info` (`.student-pill`, `studentName` only), `#exam-timer`, `#exam-progress`, and `#btn-submit-top`.
- `.exam-workspace`: `minmax(0, 1fr) 276px` grid (`24px` gap; single column at `<= 900px`).
  - `.question-card`: `12px` radius, `24px` padding, `#question-number`, conditional `#question-type-badge` (for `checkbox` Q6), `#question-prompt`, conditional dark `#question-code-wrap`, and `.options-list` of `.option-tile` buttons (`.option-indicator.is-radio` circle / `.is-checkbox` `6px` rounded square).
  - `.question-footer`: `#btn-prev`, `#btn-flag` (`.is-flagged` amber state), `#btn-next`.
  - `.navigator-panel`: Sticky (`top: 76px`), 5-column `.question-grid` (10-column at `<= 900px`, 5-column at `<= 560px`) with `.is-answered`, `.is-current`, and `.is-flagged::after` amber dot, legend, and `#btn-submit-side`.

### 3.3 View 3 — Result & Review (`#view-result`, `.view-result`)
- `.result-topbar` (`max-width: 1040px` inner): `#result-exam-title`, `#result-student-meta` (`studentName` + `submittedAt` only), and `.result-top-actions` holding `#btn-copy-summary` (`.btn.btn-ghost.btn-sm`), `#btn-next-exam` (`.btn.btn-primary.btn-sm`), and `#btn-back-home` (`.btn.btn-secondary.btn-sm`).
- **Removed:** `#email-status-banner` and `#btn-retry-email` are completely removed from HTML and JS. (`.status-banner*` rules in `styles.css` may be cleanly removed or left unused without affecting layout; removing unused `.status-banner*` rules keeps `styles.css` lean.)
- `.result-content` (`max-width: 1040px`):
  - `.score-summary`: 4-column grid (`2` at `<= 900px`, `1` at `<= 560px`) with `.score-tile.score-main` and 3 standard `.score-tile` cards.
  - `.review-toolbar`: Heading `"Chi tiết bài làm"` + `.filter-tabs` (`all`, `correct`, `wrong`).
  - `.review-list`: `.review-card.is-correct` (`4px` left `--emerald` border) / `.review-card.is-wrong` (`4px` left `--crimson` border), option highlights (`.is-answer-correct`, `.is-answer-wrong-pick`), `.badge-picked` / `.badge-correct`, and `.review-explanation`.

### 3.4 Submit Confirmation Modal (`#submit-modal`)
- `.modal-backdrop` (`rgba(19, 34, 56, 0.52)`) + `.modal-dialog` (`max-width: 440px`, `border-radius: 12px`, `padding: 24px`) with `#btn-modal-cancel` and `#btn-modal-confirm`.
