const fs = require("fs");
const path = require("path");
const express = require("express");

const EXAMS_PATH = path.join(__dirname, "data", "exams.json");
const EXAMS = JSON.parse(fs.readFileSync(EXAMS_PATH, "utf-8"));

function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatVietnamTimestamp(date) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second}`;
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function sanitizeExamForClient(exam) {
  return {
    title: exam.title,
    short_title: exam.short_title,
    slug: exam.slug,
    course: exam.course,
    exam_type: exam.exam_type,
    total_questions: exam.total_questions,
    total_images: exam.total_images,
    questions: exam.questions.map((q) => ({
      index: q.index,
      question_id: q.question_id,
      input_type: q.input_type,
      question_type: q.question_type,
      prompt: q.prompt,
      code: q.code,
      options: q.options,
    })),
  };
}

function gradeQuestion(question, answersMap) {
  const rawSelected = Array.isArray(answersMap[question.question_id])
    ? answersMap[question.question_id]
    : [];
  const selected = Array.from(
    new Set(rawSelected.map((v) => String(v).trim()).filter(Boolean))
  ).sort();
  const correct = (question.correct_answers || []).slice().sort();
  const isCorrect = arraysEqual(selected, correct);

  return {
    index: question.index,
    questionId: question.question_id,
    selected,
    correct,
    isCorrect,
    question: {
      index: question.index,
      question_id: question.question_id,
      input_type: question.input_type,
      prompt: question.prompt,
      code: question.code,
      options: question.options,
      correct_answers: question.correct_answers,
      explanation: question.explanation,
    },
  };
}

function gradeSubmission(exam, studentName, answersMap, durationSeconds) {
  const details = exam.questions.map((q) => gradeQuestion(q, answersMap));
  const score = details.reduce((acc, item) => acc + (item.isCorrect ? 1 : 0), 0);
  const totalQuestions = exam.questions.length;
  const score10 = Number(((score / totalQuestions) * 10).toFixed(1));
  const percent = Math.round((score / totalQuestions) * 100);

  return {
    studentName,
    examSlug: exam.slug,
    examTitle: exam.title,
    shortTitle: exam.short_title,
    score,
    totalQuestions,
    score10,
    percent,
    durationSeconds,
    durationText: formatDuration(durationSeconds),
    submittedAt: formatVietnamTimestamp(new Date()),
    details,
  };
}

function createApp() {
  const app = express();

  app.use(express.json({ limit: "1mb" }));
  app.use(express.static(path.join(__dirname, "public")));

  app.get("/api/health", (req, res) => {
    res.json({
      ok: true,
      exams: EXAMS.length,
    });
  });

  app.get("/api/exams", (req, res) => {
    res.json({
      ok: true,
      exams: EXAMS.map(sanitizeExamForClient),
    });
  });

  app.post("/api/submit", (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const studentName =
        typeof body.studentName === "string" ? body.studentName.trim() : "";
      const examSlug =
        typeof body.examSlug === "string" ? body.examSlug.trim() : "";
      const answersMap =
        body.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
          ? body.answers
          : {};
      const rawDuration = Number(body.durationSeconds);
      const durationSeconds = Number.isFinite(rawDuration)
        ? Math.max(0, Math.floor(rawDuration))
        : 0;

      if (!studentName || !examSlug) {
        return res.status(400).json({
          ok: false,
          error: "Vui lòng nhập họ và tên và chọn đề thi.",
        });
      }

      const exam = EXAMS.find((ex) => ex.slug === examSlug);
      if (!exam) {
        return res.status(404).json({
          ok: false,
          error: "Không tìm thấy đề thi được yêu cầu.",
        });
      }

      const result = gradeSubmission(exam, studentName, answersMap, durationSeconds);
      return res.json({
        ok: true,
        result,
      });
    } catch (err) {
      console.error("Submit error:", err);
      return res.status(500).json({
        ok: false,
        error: "Có lỗi xảy ra khi chấm bài trên máy chủ.",
      });
    }
  });

  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
  });

  return app;
}

module.exports = { createApp };

if (require.main === module) {
  const PORT = Number(process.env.PORT || 3000);
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`TOFAS Python L1 server running on port ${PORT}`);
  });
}
