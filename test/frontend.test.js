const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT_DIR = path.resolve(__dirname, "..");

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), "utf-8");
}

function createMockElement(tagName, id = "") {
  const listeners = new Map();
  const attributes = new Map();
  const classSet = new Set();
  const children = [];
  let _textContent = "";
  let _innerHTML = "";

  const element = {
    tagName: String(tagName || "div").toUpperCase(),
    id,
    type: "",
    name: "",
    value: "",
    hidden: false,
    disabled: false,
    onclick: null,
    children,
    set className(val) {
      classSet.clear();
      String(val || "")
        .split(/\s+/)
        .filter(Boolean)
        .forEach((c) => classSet.add(c));
    },
    get className() {
      return Array.from(classSet).join(" ");
    },
    classList: {
      add(...tokens) {
        tokens.filter(Boolean).forEach((t) => classSet.add(t));
      },
      remove(...tokens) {
        tokens.forEach((t) => classSet.delete(t));
      },
      toggle(token, force) {
        if (force === undefined) {
          if (classSet.has(token)) {
            classSet.delete(token);
            return false;
          }
          classSet.add(token);
          return true;
        }
        if (force) {
          classSet.add(token);
          return true;
        }
        classSet.delete(token);
        return false;
      },
      contains(token) {
        return classSet.has(token);
      },
    },
    set textContent(val) {
      _textContent = String(val ?? "");
      _innerHTML = _textContent;
      children.length = 0;
    },
    get textContent() {
      if (children.length === 0) return _textContent;
      return children.map((c) => c.textContent).join("");
    },
    set innerHTML(val) {
      _innerHTML = String(val ?? "");
      _textContent = _innerHTML.replace(/<[^>]+>/g, "");
      if (_innerHTML === "") {
        children.length = 0;
      }
    },
    get innerHTML() {
      return _innerHTML;
    },
    setAttribute(name, value) {
      attributes.set(name, String(value));
    },
    getAttribute(name) {
      return attributes.has(name) ? attributes.get(name) : null;
    },
    appendChild(child) {
      children.push(child);
      return child;
    },
    querySelector(selector) {
      if (selector === "code") {
        return (
          children.find((c) => c.tagName === "CODE") ||
          createMockElement("code")
        );
      }
      return null;
    },
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(handler);
    },
    dispatchEvent(type, eventObj = {}) {
      const evt = {
        type,
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        ...eventObj,
      };
      const handlers = listeners.get(type) || [];
      for (const h of handlers) {
        h.call(element, evt);
      }
      if (type === "click" && typeof element.onclick === "function") {
        element.onclick.call(element, evt);
      }
      return evt;
    },
    click() {
      return element.dispatchEvent("click");
    },
  };

  return element;
}

function createAppHarness({ initialDraft = null, examsPayload = null, submitResponse = null } = {}) {
  const html = readProjectFile("public/index.html");
  const appSource = readProjectFile("public/app.js");

  const elementsById = new Map();
  const idRegex = /id="([^"]+)"/g;
  let m;
  while ((m = idRegex.exec(html)) !== null) {
    const id = m[1];
    const el = createMockElement("div", id);
    if (id === "question-code") {
      el.appendChild(createMockElement("code"));
    }
    elementsById.set(id, el);
  }

  // Extract hidden attribute for elements declared hidden in HTML
  const hiddenIdRegex = /<[^>]*id="([^"]+)"[^>]*\bhidden\b[^>]*>/g;
  while ((m = hiddenIdRegex.exec(html)) !== null) {
    const el = elementsById.get(m[1]);
    if (el) el.hidden = true;
  }

  const filterTabs = ["all", "correct", "wrong"].map((filterName) => {
    const tab = createMockElement("button");
    tab.className = filterName === "all" ? "filter-tab is-active" : "filter-tab";
    tab.setAttribute("data-filter", filterName);
    return tab;
  });

  const store = new Map();
  if (initialDraft !== null) {
    store.set("tofas_python_l1_render_draft_v2", JSON.stringify(initialDraft));
  }

  const localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, val) {
      store.set(key, String(val));
    },
    removeItem(key) {
      store.delete(key);
    },
    _store: store,
  };

  const clipboardWrites = [];
  const fetchCalls = [];
  const consoleErrors = [];
  let nextTimerId = 1;

  const defaultExams = examsPayload || [
    {
      title: "Tài liệu luyện tập TOFAS Python L1-1",
      short_title: "Đề L1-1",
      slug: "tofas-python-l1-1",
      total_questions: 20,
      questions: [
        {
          index: 1,
          question_id: "9371",
          input_type: "radio",
          prompt: "Question 1 prompt",
          code: "x = 1\nprint(x)",
          options: [
            { label: "A", option_id: "o1", is_code: false, content: "1" },
            { label: "B", option_id: "o2", is_code: false, content: "2" },
          ],
        },
        {
          index: 6,
          question_id: "9376",
          input_type: "checkbox",
          prompt: "Select two options",
          code: null,
          options: [
            { label: "A", option_id: "o3", is_code: false, content: "opt A" },
            { label: "D", option_id: "o4", is_code: false, content: "opt D" },
          ],
        },
      ],
    },
    {
      title: "Tài liệu luyện tập TOFAS Python L1-2",
      short_title: "Đề L1-2",
      slug: "tofas-python-l1-2",
      total_questions: 20,
      questions: [
        {
          index: 1,
          question_id: "9401",
          input_type: "radio",
          prompt: "Exam 2 Q1",
          code: null,
          options: [
            { label: "A", option_id: "o5", is_code: false, content: "True" },
          ],
        },
      ],
    },
  ];

  const document = {
    getElementById(id) {
      return elementsById.get(id) || null;
    },
    querySelectorAll(selector) {
      if (selector === ".filter-tab") return filterTabs;
      return [];
    },
    createElement(tag) {
      return createMockElement(tag);
    },
  };

  const windowObj = {
    innerWidth: 1280,
    scrollTo() {},
    setInterval() {
      return nextTimerId++;
    },
    clearInterval() {},
    setTimeout() {
      return nextTimerId++;
    },
  };

  const sandbox = {
    document,
    window: windowObj,
    localStorage,
    navigator: {
      clipboard: {
        writeText(text) {
          clipboardWrites.push(text);
          return Promise.resolve();
        },
      },
    },
    fetch(url, options = {}) {
      fetchCalls.push({ url, options });
      if (url === "/api/exams") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, exams: defaultExams }),
        });
      }
      if (url === "/api/submit") {
        const body = JSON.parse(options.body || "{}");
        const payload = submitResponse || {
          ok: true,
          result: {
            studentName: body.studentName,
            examSlug: body.examSlug,
            examTitle: "Tài liệu luyện tập TOFAS Python L1-1",
            shortTitle: "Đề L1-1",
            score: 18,
            totalQuestions: 20,
            score10: 9.0,
            percent: 90,
            durationSeconds: body.durationSeconds || 0,
            durationText: "01:15",
            submittedAt: "2026-12-09 18:00:00",
            details: [
              {
                index: 1,
                questionId: "9371",
                selected: ["A"],
                correct: ["A"],
                isCorrect: true,
                question: {
                  index: 1,
                  question_id: "9371",
                  input_type: "radio",
                  prompt: "Question 1 prompt",
                  code: "x = 1\nprint(x)",
                  options: [
                    { label: "A", is_code: false, content: "1" },
                    { label: "B", is_code: false, content: "2" },
                  ],
                  explanation: "Giá trị của x là 1 nên print(x) in ra 1.",
                },
              },
              {
                index: 6,
                questionId: "9376",
                selected: ["A"],
                correct: ["A", "D"],
                isCorrect: false,
                question: {
                  index: 6,
                  question_id: "9376",
                  input_type: "checkbox",
                  prompt: "Select two options",
                  code: null,
                  options: [
                    { label: "A", is_code: false, content: "opt A" },
                    { label: "D", is_code: false, content: "opt D" },
                  ],
                  explanation: "Cần chọn cả A và D.",
                },
              },
            ],
          },
        };
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => payload,
        });
      }
      return Promise.reject(new Error(`Unexpected fetch URL: ${url}`));
    },
    console: {
      log() {},
      warn() {},
      error(...args) {
        consoleErrors.push(args.join(" "));
      },
    },
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    Math,
    RegExp,
    Promise,
    Error,
  };

  vm.runInNewContext(appSource, sandbox, { filename: "public/app.js" });

  return {
    elementsById,
    filterTabs,
    localStorage,
    clipboardWrites,
    fetchCalls,
    consoleErrors,
  };
}

async function flushMicrotasks() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test("AC-05: landing form has only #student-name, removes class/email inputs, removes email copy, and validates only studentName", async () => {
  const html = readProjectFile("public/index.html");
  const appJs = readProjectFile("public/app.js");

  // Removed DOM IDs must not exist in HTML or JS
  assert.equal(html.includes('id="student-class"'), false);
  assert.equal(html.includes('id="student-email"'), false);
  assert.equal(appJs.includes("student-class"), false);
  assert.equal(appJs.includes("student-email"), false);
  assert.equal(appJs.includes("studentClass"), false);
  assert.equal(appJs.includes("studentEmail"), false);

  // #start-form has ONLY 1 <input> element (#student-name)
  const formMatch = html.match(/<form[^>]*id="start-form"[\s\S]*?<\/form>/);
  assert.ok(formMatch, "#start-form must exist in public/index.html");
  const inputsInForm = formMatch[0].match(/<input\b[^>]*>/g) || [];
  assert.equal(inputsInForm.length, 1, "#start-form must contain exactly 1 <input>");
  assert.match(inputsInForm[0], /id="student-name"/);
  assert.match(inputsInForm[0], /name="studentName"/);
  assert.match(inputsInForm[0], /type="text"/);
  assert.match(inputsInForm[0], /\brequired\b/);

  // No email-sending wording or recipient email addresses in HTML or app.js
  const forbiddenUiPatterns = [
    /huy\.nguyenquang@thedeweyschool\.edu\.vn/i,
    /trungoetze@gmail\.com/i,
    /hocsinh@example\.com/i,
    /gửi kết quả về email/i,
    /gửi email/i,
    /gửi lại email/i,
    /SMTP_PASS/i,
  ];
  for (const pattern of forbiddenUiPatterns) {
    assert.equal(pattern.test(html), false, `index.html must not match ${pattern}`);
    assert.equal(pattern.test(appJs), false, `app.js must not match ${pattern}`);
  }

  // Runtime validation behavior: empty name shows #form-error, valid name starts exam
  const harness = createAppHarness();
  await flushMicrotasks();

  const startForm = harness.elementsById.get("start-form");
  const studentNameInput = harness.elementsById.get("student-name");
  const formError = harness.elementsById.get("form-error");
  const viewLanding = harness.elementsById.get("view-landing");
  const viewExam = harness.elementsById.get("view-exam");

  studentNameInput.value = "   ";
  startForm.dispatchEvent("submit");
  assert.equal(formError.hidden, false, "empty studentName must reveal #form-error");
  assert.ok(formError.textContent.trim().length > 0);
  assert.equal(viewExam.hidden, true, "exam view must remain hidden on invalid submit");

  studentNameInput.value = "Nguyễn Minh Anh";
  startForm.dispatchEvent("submit");
  assert.equal(formError.hidden, true, "valid studentName must hide #form-error");
  assert.equal(viewLanding.hidden, true);
  assert.equal(viewExam.hidden, false);
  assert.deepEqual(harness.consoleErrors, []);
});

test("AC-06: draft v2, active exam bar, result header, review cards, and copy summary use studentName only with no email banner/retry", async () => {
  const html = readProjectFile("public/index.html");
  const appJs = readProjectFile("public/app.js");

  const removedIds = [
    "email-status-banner",
    "email-status-title",
    "email-status-desc",
    "btn-retry-email",
  ];
  for (const id of removedIds) {
    assert.equal(html.includes(`id="${id}"`), false, `index.html must remove #${id}`);
    assert.equal(appJs.includes(id), false, `app.js must not reference #${id}`);
  }
  assert.equal(appJs.includes("lastEmailStatus"), false);
  assert.equal(appJs.includes("setEmailBanner"), false);
  assert.equal(appJs.includes("emailStatus"), false);
  assert.ok(html.includes('id="btn-copy-summary"'), "#btn-copy-summary must exist in result view");
  assert.ok(
    appJs.includes('"tofas_python_l1_render_draft_v2"'),
    "app.js must use DRAFT_KEY = tofas_python_l1_render_draft_v2"
  );

  const harness = createAppHarness();
  await flushMicrotasks();

  // Start exam with name only
  harness.elementsById.get("student-name").value = "Nguyễn Minh Anh";
  harness.elementsById.get("start-form").dispatchEvent("submit");

  // Active exam bar displays ONLY studentName
  const activeStudentInfo = harness.elementsById.get("active-student-info");
  assert.equal(activeStudentInfo.textContent, "Nguyễn Minh Anh");

  // Draft stored under v2 key has only { name } in student
  const savedDraftRaw = harness.localStorage.getItem("tofas_python_l1_render_draft_v2");
  assert.ok(savedDraftRaw, "draft v2 must be written to localStorage");
  const savedDraft = JSON.parse(savedDraftRaw);
  assert.deepEqual(savedDraft.student, { name: "Nguyễn Minh Anh" });
  assert.equal("className" in savedDraft.student, false);
  assert.equal("email" in savedDraft.student, false);

  // Open submit modal -> no email wording
  harness.elementsById.get("btn-submit-top").click();
  const modalMessage = harness.elementsById.get("modal-message").textContent;
  assert.equal(/email/i.test(modalMessage), false, "modal message must not mention email");

  // Confirm submit -> verify payload omits studentClass/studentEmail
  harness.elementsById.get("btn-modal-confirm").click();
  await flushMicrotasks();

  const submitCall = harness.fetchCalls.find((c) => c.url === "/api/submit");
  assert.ok(submitCall, "POST /api/submit must be called");
  const sentPayload = JSON.parse(submitCall.options.body);
  assert.equal(sentPayload.studentName, "Nguyễn Minh Anh");
  assert.equal("studentClass" in sentPayload, false);
  assert.equal("studentEmail" in sentPayload, false);

  // Result view assertions
  assert.equal(harness.elementsById.get("view-result").hidden, false);
  assert.equal(
    harness.elementsById.get("result-exam-title").textContent,
    "Kết quả: Tài liệu luyện tập TOFAS Python L1-1"
  );
  assert.equal(
    harness.elementsById.get("result-student-meta").textContent,
    "Học sinh: Nguyễn Minh Anh — Nộp lúc: 2026-12-09 18:00:00"
  );
  assert.equal(harness.elementsById.get("result-correct-count").textContent, "18 / 20");
  assert.equal(harness.elementsById.get("result-score-10").textContent, "9.0 / 10");
  assert.equal(harness.elementsById.get("result-percent").textContent, "90%");
  assert.equal(harness.elementsById.get("result-duration").textContent, "01:15");

  // Review list contains Vietnamese explanations
  const reviewList = harness.elementsById.get("review-list");
  assert.equal(reviewList.children.length, 2);
  assert.match(reviewList.textContent, /Giải thích: Giá trị của x là 1/);
  assert.match(reviewList.textContent, /Giải thích: Cần chọn cả A và D\./);

  // Filter tabs filter review cards
  harness.filterTabs[2].click(); // wrong
  assert.equal(reviewList.children.length, 1);

  // Copy summary formats clean studentName-only output
  harness.elementsById.get("btn-copy-summary").click();
  await flushMicrotasks();
  assert.equal(harness.clipboardWrites.length, 1);
  assert.equal(
    harness.clipboardWrites[0],
    [
      "KẾT QUẢ TOFAS PYTHON LEVEL 1",
      "Học sinh: Nguyễn Minh Anh",
      "Đề thi: Tài liệu luyện tập TOFAS Python L1-1",
      "Điểm: 18/20 (9.0/10 - 90%)",
      "Thời gian: 01:15",
      "Nộp lúc: 2026-12-09 18:00:00",
    ].join("\n")
  );
  assert.deepEqual(harness.consoleErrors, []);

  // Draft v2 resume flow populates #student-name and restores answers cleanly
  const resumeHarness = createAppHarness({
    initialDraft: {
      examSlug: "tofas-python-l1-1",
      student: { name: "Trần Bảo" },
      answers: { "9371": ["A"] },
      flagged: {},
      currentIndex: 0,
      elapsedSeconds: 42,
    },
  });
  await flushMicrotasks();
  assert.equal(resumeHarness.elementsById.get("draft-resume-box").hidden, false);
  assert.match(
    resumeHarness.elementsById.get("draft-resume-text").textContent,
    /Trần Bảo/
  );
  resumeHarness.elementsById.get("btn-resume-draft").click();
  assert.equal(resumeHarness.elementsById.get("student-name").value, "Trần Bảo");
  assert.equal(
    resumeHarness.elementsById.get("active-student-info").textContent,
    "Trần Bảo"
  );
  assert.equal(resumeHarness.elementsById.get("exam-timer").textContent, "00:42");
  assert.deepEqual(resumeHarness.consoleErrors, []);
});

test("AC-07: design tokens in styles.css preserved cleanly and README.md has no Brevo/Resend/SMTP instructions", () => {
  const styles = readProjectFile("public/styles.css");
  const requiredTokens = [
    "--paper:",
    "--surface:",
    "--surface-alt:",
    "--ink:",
    "--muted:",
    "--border:",
    "--border-strong:",
    "--cobalt:",
    "--cobalt-soft:",
    "--emerald:",
    "--emerald-soft:",
    "--crimson:",
    "--crimson-soft:",
    "--amber:",
    "--amber-soft:",
    "--code-bg:",
    "--code-ink:",
    "--code-border:",
    "--font-sans:",
    "--font-mono:",
  ];
  for (const token of requiredTokens) {
    assert.ok(styles.includes(token), `styles.css must retain CSS token ${token}`);
  }
  assert.equal(
    styles.includes(".status-banner"),
    false,
    "unused .status-banner styles should be cleaned up from styles.css"
  );

  const readme = readProjectFile("README.md");
  const forbiddenReadmePatterns = [
    /brevo/i,
    /resend/i,
    /smtp/i,
    /nodemailer/i,
    /BREVO_API_KEY/,
    /RESEND_API_KEY/,
    /SMTP_PASS/,
    /RECIPIENT_EMAILS/,
    /SENDER_EMAIL/,
    /FROM_EMAIL/,
    /huy\.nguyenquang@thedeweyschool\.edu\.vn/i,
    /trungoetze@gmail\.com/i,
  ];
  for (const pattern of forbiddenReadmePatterns) {
    assert.equal(pattern.test(readme), false, `README.md must not match ${pattern}`);
  }
  assert.match(readme, /TOFAS Python Level 1/);
  assert.match(readme, /npm start/);
});
