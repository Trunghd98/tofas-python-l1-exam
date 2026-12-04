const fs = require("fs");
const path = require("path");
const express = require("express");
const nodemailer = require("nodemailer");

const app = express();
const PORT = Number(process.env.PORT || 3000);

const DEFAULT_RECIPIENTS = [
  "huy.nguyenquang@thedeweyschool.edu.vn",
  "trungoetze@gmail.com",
];

function getRecipients() {
  const raw = process.env.RECIPIENT_EMAILS;
  if (!raw || !raw.trim()) return DEFAULT_RECIPIENTS;
  const list = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : DEFAULT_RECIPIENTS;
}

const EXAMS_PATH = path.join(__dirname, "data", "exams.json");
const EXAMS = JSON.parse(fs.readFileSync(EXAMS_PATH, "utf-8"));

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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

function buildEmailContent(result) {
  const subject = `[TOFAS Python L1] ${result.studentName} (${result.studentClass}) - ${result.examTitle} - ${result.score}/${result.totalQuestions} (${result.score10.toFixed(1)}/10)`;

  const plainLines = [
    "KẾT QUẢ BÀI THI TOFAS PYTHON LEVEL 1",
    "====================================",
    `Họ và tên: ${result.studentName}`,
    `Lớp / Mã học sinh: ${result.studentClass}`,
    `Email học sinh: ${result.studentEmail || "Không cung cấp"}`,
    `Đề thi: ${result.examTitle}`,
    `Điểm số: ${result.score}/${result.totalQuestions} câu (${result.score10.toFixed(1)}/10 - ${result.percent}%)`,
    `Thời gian làm bài: ${result.durationText}`,
    `Thời điểm nộp bài: ${result.submittedAt}`,
    "",
    "CHI TIẾT TỪNG CÂU:",
  ];

  let rowsHtml = "";
  for (const item of result.details) {
    const selectedText = item.selected.length
      ? item.selected.join(", ")
      : "(Chưa chọn)";
    const correctText = item.correct.join(", ");

    plainLines.push(
      `Câu ${item.index}: ${item.isCorrect ? "ĐÚNG" : "SAI"} | Chọn: ${selectedText} | Đáp án đúng: ${correctText}`
    );

    const statusBg = item.isCorrect ? "#ECFDF5" : "#FFF1F2";
    const statusColor = item.isCorrect ? "#0F766E" : "#BE123C";
    const statusLabel = item.isCorrect ? "Đúng" : "Sai";

    rowsHtml += `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;text-align:center;font-weight:600;">Câu ${escapeHtml(item.index)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;text-align:center;">
          <span style="display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700;background:${statusBg};color:${statusColor};">${statusLabel}</span>
        </td>
        <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-family:monospace;">${escapeHtml(selectedText)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-family:monospace;font-weight:600;">${escapeHtml(correctText)}</td>
      </tr>
    `;
  }

  const htmlBody = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:720px;margin:0 auto;color:#132238;background:#F7F9FC;padding:24px;">
      <div style="background:#FFFFFF;border:1px solid #D9E2EC;border-radius:10px;padding:24px;">
        <h2 style="margin:0 0 8px;color:#132238;font-size:20px;">Kết quả bài thi TOFAS Python Level 1</h2>
        <p style="margin:0 0 18px;color:#52637A;font-size:14px;">Hệ thống tự động tổng hợp kết quả ngay khi học sinh nộp bài.</p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;background:#F8FAFC;border:1px solid #E2E8F0;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#52637A;width:180px;">Họ và tên</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-weight:700;">${escapeHtml(result.studentName)}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#52637A;">Lớp / Mã học sinh</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;">${escapeHtml(result.studentClass)}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#52637A;">Email học sinh</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">${escapeHtml(result.studentEmail || "Không cung cấp")}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#52637A;">Đề thi</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;">${escapeHtml(result.examTitle)}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#52637A;">Điểm số</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#1D4ED8;font-size:15px;">${escapeHtml(`${result.score}/${result.totalQuestions} câu (${result.score10.toFixed(1)}/10 - ${result.percent}%)`)}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#52637A;">Thời gian làm bài</td><td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">${escapeHtml(result.durationText)}</td></tr>
          <tr><td style="padding:8px 12px;color:#52637A;">Thời điểm nộp bài</td><td style="padding:8px 12px;">${escapeHtml(result.submittedAt)}</td></tr>
        </table>
        <h3 style="margin:0 0 10px;font-size:15px;color:#132238;">Chi tiết ${result.totalQuestions} câu hỏi</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #E2E8F0;">
          <thead>
            <tr style="background:#132238;color:#FFFFFF;">
              <th style="padding:9px 12px;text-align:center;">Câu</th>
              <th style="padding:9px 12px;text-align:center;">Trạng thái</th>
              <th style="padding:9px 12px;text-align:left;">Đáp án học sinh chọn</th>
              <th style="padding:9px 12px;text-align:left;">Đáp án đúng</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;

  return {
    subject,
    text: plainLines.join("\n"),
    html: htmlBody,
  };
}

async function dispatchEmail(result) {
  const recipients = getRecipients();
  const brevoKey = (process.env.BREVO_API_KEY || "").trim();
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();
  const smtpHost = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (!brevoKey && !resendKey && (!smtpUser || !smtpPass)) {
    return {
      sent: false,
      configured: false,
      recipients,
      message: "Máy chủ chưa cấu hình BREVO_API_KEY (hoặc SMTP_PASS) trên Render.",
    };
  }

  const mail = buildEmailContent(result);
  const replyTo =
    result.studentEmail && result.studentEmail.includes("@")
      ? result.studentEmail
      : undefined;

  if (brevoKey) {
    const senderEmail = (
      process.env.SENDER_EMAIL ||
      process.env.SMTP_USER ||
      "trungoetze@gmail.com"
    ).trim();
    const payload = {
      sender: { name: "TOFAS Python L1", email: senderEmail },
      to: recipients.map((email) => ({ email })),
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
    };
    if (replyTo) {
      payload.replyTo = { email: replyTo };
    }
    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`Brevo HTTP ${resp.status}: ${body}`);
    }
    return {
      sent: true,
      configured: true,
      provider: "brevo",
      recipients,
      message: `Đã gửi kết quả về ${recipients.join(" và ")}`,
    };
  }

  if (resendKey) {
    const fromEmail =
      (process.env.FROM_EMAIL || "").trim() ||
      "TOFAS Python L1 <onboarding@resend.dev>";
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: recipients,
        reply_to: replyTo,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      }),
    });
    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`Resend HTTP ${resp.status}: ${body}`);
    }
    return {
      sent: true,
      configured: true,
      provider: "resend",
      recipients,
      message: `Đã gửi kết quả về ${recipients.join(" và ")}`,
    };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    connectionTimeout: 10000,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  try {
    await transporter.sendMail({
      from: `"TOFAS Python L1" <${smtpUser}>`,
      to: recipients.join(", "),
      replyTo,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
  } catch (smtpErr) {
    const msg = smtpErr && smtpErr.message ? smtpErr.message : String(smtpErr);
    if (msg.includes("timeout") || smtpErr.code === "ETIMEDOUT") {
      throw new Error(
        "SMTP bị chặn cổng 465/587 trên Render Free. Hãy dùng BREVO_API_KEY (gửi qua HTTPS port 443)."
      );
    }
    throw smtpErr;
  }

  return {
    sent: true,
    configured: true,
    provider: "smtp",
    recipients,
    message: `Đã gửi kết quả về ${recipients.join(" và ")}`,
  };
}

function getActiveProvider() {
  if ((process.env.BREVO_API_KEY || "").trim()) return "brevo";
  if ((process.env.RESEND_API_KEY || "").trim()) return "resend";
  if ((process.env.SMTP_USER || "").trim() && (process.env.SMTP_PASS || "").trim()) {
    return "smtp";
  }
  return null;
}

app.get("/api/health", (req, res) => {
  const recipients = getRecipients();
  const provider = getActiveProvider();
  res.json({
    ok: true,
    exams: EXAMS.length,
    emailConfigured: Boolean(provider),
    provider,
    recipients,
  });
});

app.get("/api/exams", (req, res) => {
  const publicExams = EXAMS.map((exam) => ({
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
  }));
  res.json({ ok: true, exams: publicExams });
});

app.post("/api/submit", async (req, res) => {
  try {
    const body = req.body || {};
    const studentName = String(body.studentName || "").trim();
    const studentClass = String(body.studentClass || "").trim();
    const studentEmail = String(body.studentEmail || "").trim();
    const examSlug = String(body.examSlug || "").trim();
    const answersMap =
      body.answers && typeof body.answers === "object" ? body.answers : {};
    const durationSeconds = Math.max(
      0,
      Math.floor(Number(body.durationSeconds) || 0)
    );

    if (!studentName || !studentClass || !examSlug) {
      return res.status(400).json({
        ok: false,
        error: "Thiếu thông tin học sinh hoặc mã đề thi.",
      });
    }

    const exam = EXAMS.find((ex) => ex.slug === examSlug);
    if (!exam) {
      return res.status(404).json({
        ok: false,
        error: "Không tìm thấy đề thi được yêu cầu.",
      });
    }

    let score = 0;
    const details = exam.questions.map((q) => {
      const rawSelected = Array.isArray(answersMap[q.question_id])
        ? answersMap[q.question_id]
        : [];
      const selected = Array.from(
        new Set(rawSelected.map((v) => String(v).trim()).filter(Boolean))
      ).sort();
      const correct = (q.correct_answers || []).slice().sort();
      const isCorrect = arraysEqual(selected, correct);
      if (isCorrect) score += 1;

      return {
        index: q.index,
        questionId: q.question_id,
        selected,
        correct,
        isCorrect,
        question: {
          index: q.index,
          question_id: q.question_id,
          input_type: q.input_type,
          prompt: q.prompt,
          code: q.code,
          options: q.options,
          correct_answers: q.correct_answers,
          explanation: q.explanation,
        },
      };
    });

    const totalQuestions = exam.questions.length;
    const score10 = Number(((score / totalQuestions) * 10).toFixed(1));
    const percent = Math.round((score / totalQuestions) * 100);
    const durationText = formatDuration(durationSeconds);
    const submittedAt = formatVietnamTimestamp(new Date());

    const result = {
      studentName,
      studentClass,
      studentEmail,
      examSlug: exam.slug,
      examTitle: exam.title,
      shortTitle: exam.short_title,
      score,
      totalQuestions,
      score10,
      percent,
      durationSeconds,
      durationText,
      submittedAt,
      details,
    };

    let emailStatus;
    try {
      emailStatus = await dispatchEmail(result);
    } catch (mailErr) {
      console.error("Email send error:", mailErr);
      emailStatus = {
        sent: false,
        configured: true,
        recipients: getRecipients(),
        message:
          mailErr && mailErr.message
            ? mailErr.message
            : "Lỗi kết nối máy chủ gửi email.",
      };
    }

    return res.json({
      ok: true,
      result,
      emailStatus,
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

app.listen(PORT, () => {
  console.log(`TOFAS Python L1 server running on port ${PORT}`);
});
