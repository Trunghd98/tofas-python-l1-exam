const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), "utf-8");
}

async function withServer(fn) {
  const serverModule = require("../server");
  assert.equal(
    typeof serverModule.createApp,
    "function",
    "server.js must export createApp()"
  );
  const app = serverModule.createApp();
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

async function requestJson(baseUrl, pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, options);
  const body = await response.json();
  return { status: response.status, body };
}

test("AC-01: email dependencies, transport code, and email env vars are completely removed", () => {
  const pkg = JSON.parse(readProjectFile("package.json"));
  assert.ok(pkg.dependencies && pkg.dependencies.express, "express dependency is required");
  assert.equal(
    Object.prototype.hasOwnProperty.call(pkg.dependencies, "nodemailer"),
    false,
    "nodemailer must be removed from package.json dependencies"
  );
  assert.equal(
    /nodemailer|email/i.test(pkg.description || ""),
    false,
    "package.json description must not mention email"
  );

  const renderYaml = readProjectFile("render.yaml");
  const forbiddenEnvPatterns = [
    /RECIPIENT_EMAILS/,
    /SENDER_EMAIL/,
    /BREVO_API_KEY/,
    /RESEND_API_KEY/,
    /SMTP_/,
    /FROM_EMAIL/,
    /nodemailer/i,
    /brevo/i,
    /resend/i,
  ];
  for (const pattern of forbiddenEnvPatterns) {
    assert.equal(
      pattern.test(renderYaml),
      false,
      `render.yaml must not match ${pattern}`
    );
  }

  const envExample = readProjectFile(".env.example");
  assert.match(envExample, /^PORT=3000$/m, ".env.example must keep PORT=3000");
  for (const pattern of forbiddenEnvPatterns) {
    assert.equal(
      pattern.test(envExample),
      false,
      `.env.example must not match ${pattern}`
    );
  }

  const serverSrc = readProjectFile("server.js");
  const forbiddenServerPatterns = [
    /nodemailer/i,
    /brevo/i,
    /resend/i,
    /SMTP_/,
    /RECIPIENT_EMAILS/,
    /SENDER_EMAIL/,
    /FROM_EMAIL/,
    /createTransport/,
    /dispatchEmail/,
    /buildEmailContent/,
    /emailStatus/,
  ];
  for (const pattern of forbiddenServerPatterns) {
    assert.equal(
      pattern.test(serverSrc),
      false,
      `server.js must not match ${pattern}`
    );
  }
});

test("AC-02: GET /api/health returns { ok: true, exams: 2 } with no email fields", async () => {
  await withServer(async (baseUrl) => {
    const { status, body } = await requestJson(baseUrl, "/api/health");
    assert.equal(status, 200);
    assert.deepEqual(body, { ok: true, exams: 2 });
    assert.equal("emailConfigured" in body, false);
    assert.equal("provider" in body, false);
    assert.equal("recipients" in body, false);
  });
});

test("AC-03: GET /api/exams returns 2 exams x 20 questions without leaking answers or explanations", async () => {
  await withServer(async (baseUrl) => {
    const { status, body } = await requestJson(baseUrl, "/api/exams");
    assert.equal(status, 200);
    assert.equal(body.ok, true);
    assert.ok(Array.isArray(body.exams));
    assert.equal(body.exams.length, 2);

    const slugs = body.exams.map((ex) => ex.slug).sort();
    assert.deepEqual(slugs, ["tofas-python-l1-1", "tofas-python-l1-2"]);

    for (const exam of body.exams) {
      assert.equal(exam.total_questions, 20);
      assert.ok(Array.isArray(exam.questions));
      assert.equal(exam.questions.length, 20);
      for (const q of exam.questions) {
        assert.equal("correct_answers" in q, false);
        assert.equal("explanation" in q, false);
        assert.ok(q.question_id);
        assert.ok(q.input_type === "radio" || q.input_type === "checkbox");
        assert.ok(Array.isArray(q.options) && q.options.length > 0);
      }
    }
  });
});

test("AC-04: POST /api/submit validates studentName and examSlug, grades radio & checkbox, and omits emailStatus/studentClass/studentEmail", async () => {
  await withServer(async (baseUrl) => {
    const emptyNameRes = await requestJson(baseUrl, "/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: "   ",
        examSlug: "tofas-python-l1-1",
        answers: {},
      }),
    });
    assert.equal(emptyNameRes.status, 400);
    assert.deepEqual(emptyNameRes.body, {
      ok: false,
      error: "Vui lòng nhập họ và tên và chọn đề thi.",
    });

    const missingSlugRes = await requestJson(baseUrl, "/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: "Nguyễn Minh Anh",
        examSlug: "  ",
        answers: {},
      }),
    });
    assert.equal(missingSlugRes.status, 400);
    assert.deepEqual(missingSlugRes.body, {
      ok: false,
      error: "Vui lòng nhập họ và tên và chọn đề thi.",
    });

    const unknownSlugRes = await requestJson(baseUrl, "/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: "Nguyễn Minh Anh",
        examSlug: "non-existent-exam",
        answers: {},
      }),
    });
    assert.equal(unknownSlugRes.status, 404);
    assert.deepEqual(unknownSlugRes.body, {
      ok: false,
      error: "Không tìm thấy đề thi được yêu cầu.",
    });

    // Valid submit: Q1 (9371) radio correct ["A"], Q6 (9376) checkbox correct ["A", "D"] sent unsorted/duplicated
    const validRes = await requestJson(baseUrl, "/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: "  Nguyễn Minh Anh  ",
        studentClass: "ShouldBeIgnored",
        studentEmail: "ignored@example.com",
        examSlug: "tofas-python-l1-1",
        answers: {
          "9371": ["A"],
          "9376": ["D", "A", "A"],
        },
        durationSeconds: 125,
      }),
    });

    assert.equal(validRes.status, 200);
    assert.equal(validRes.body.ok, true);
    assert.equal("emailStatus" in validRes.body, false);

    const { result } = validRes.body;
    assert.ok(result);
    assert.equal("studentClass" in result, false);
    assert.equal("studentEmail" in result, false);
    assert.equal(result.studentName, "Nguyễn Minh Anh");
    assert.equal(result.examSlug, "tofas-python-l1-1");
    assert.equal(result.totalQuestions, 20);
    assert.equal(result.score, 2);
    assert.equal(result.score10, 1);
    assert.equal(result.percent, 10);
    assert.equal(result.durationSeconds, 125);
    assert.equal(result.durationText, "02:05");
    assert.match(result.submittedAt, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    assert.equal(result.details.length, 20);

    const q1 = result.details.find((d) => d.questionId === "9371");
    assert.equal(q1.isCorrect, true);
    assert.deepEqual(q1.selected, ["A"]);
    assert.deepEqual(q1.correct, ["A"]);
    assert.ok(q1.question.explanation);

    const q6 = result.details.find((d) => d.questionId === "9376");
    assert.equal(q6.isCorrect, true);
    assert.deepEqual(q6.selected, ["A", "D"]);
    assert.deepEqual(q6.correct, ["A", "D"]);
    assert.ok(q6.question.explanation);

    // Partial selection on checkbox Q6 must be graded incorrect
    const partialCheckboxRes = await requestJson(baseUrl, "/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: "Trần Bảo",
        examSlug: "tofas-python-l1-1",
        answers: {
          "9376": ["A"],
        },
        durationSeconds: -10,
      }),
    });
    assert.equal(partialCheckboxRes.status, 200);
    assert.equal(partialCheckboxRes.body.result.score, 0);
    assert.equal(partialCheckboxRes.body.result.durationSeconds, 0);
    assert.equal(partialCheckboxRes.body.result.durationText, "00:00");
    const q6Partial = partialCheckboxRes.body.result.details.find(
      (d) => d.questionId === "9376"
    );
    assert.equal(q6Partial.isCorrect, false);

    // Omitted answers and durationSeconds on second exam defaults cleanly
    const exam2MinimalRes = await requestJson(baseUrl, "/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: "Lê Thu Hà",
        examSlug: "tofas-python-l1-2",
      }),
    });
    assert.equal(exam2MinimalRes.status, 200);
    assert.equal(exam2MinimalRes.body.ok, true);
    assert.equal(exam2MinimalRes.body.result.examSlug, "tofas-python-l1-2");
    assert.equal(exam2MinimalRes.body.result.score, 0);
    assert.equal(exam2MinimalRes.body.result.totalQuestions, 20);
    assert.equal(exam2MinimalRes.body.result.durationSeconds, 0);
    assert.equal(exam2MinimalRes.body.result.durationText, "00:00");
  });
});

test("Vercel compatibility: server.js and api/index.js export Express app and vercel.json routes /api/*", () => {
  const serverExport = require("../server");
  const vercelHandler = require("../api/index.js");
  assert.equal(typeof serverExport, "function", "server.js must export Express app directly");
  assert.equal(typeof serverExport.createApp, "function", "server.js must preserve createApp()");
  assert.equal(typeof vercelHandler, "function", "api/index.js must export Express app handler");

  const vercelConfig = JSON.parse(readProjectFile("vercel.json"));
  assert.ok(Array.isArray(vercelConfig.rewrites), "vercel.json must define rewrites");
  assert.deepEqual(vercelConfig.rewrites[0], {
    source: "/api/(.*)",
    destination: "/api/index.js",
  });
});
