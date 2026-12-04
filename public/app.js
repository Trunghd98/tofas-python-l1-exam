(function () {
  "use strict";

  var DRAFT_KEY = "tofas_python_l1_render_draft_v1";

  var state = {
    exams: [],
    selectedExamSlug: "",
    student: { name: "", className: "", email: "" },
    activeExam: null,
    currentIndex: 0,
    answers: {},
    flagged: {},
    elapsedSeconds: 0,
    timerId: null,
    lastSubmissionPayload: null,
    lastResult: null,
    lastEmailStatus: null,
    activeFilter: "all",
    isSubmitting: false,
  };

  var views = {
    landing: document.getElementById("view-landing"),
    exam: document.getElementById("view-exam"),
    result: document.getElementById("view-result"),
  };

  var el = {
    examSelector: document.getElementById("exam-selector"),
    startForm: document.getElementById("start-form"),
    studentName: document.getElementById("student-name"),
    studentClass: document.getElementById("student-class"),
    studentEmail: document.getElementById("student-email"),
    formError: document.getElementById("form-error"),
    draftResumeBox: document.getElementById("draft-resume-box"),
    draftResumeText: document.getElementById("draft-resume-text"),
    btnResumeDraft: document.getElementById("btn-resume-draft"),
    btnDiscardDraft: document.getElementById("btn-discard-draft"),
    btnStartExam: document.getElementById("btn-start-exam"),

    activeExamTitle: document.getElementById("active-exam-title"),
    activeStudentInfo: document.getElementById("active-student-info"),
    examTimer: document.getElementById("exam-timer"),
    examProgress: document.getElementById("exam-progress"),
    btnSubmitTop: document.getElementById("btn-submit-top"),
    btnSubmitSide: document.getElementById("btn-submit-side"),
    btnExitExam: document.getElementById("btn-exit-exam"),
    questionNumber: document.getElementById("question-number"),
    questionTypeBadge: document.getElementById("question-type-badge"),
    questionPrompt: document.getElementById("question-prompt"),
    questionCodeWrap: document.getElementById("question-code-wrap"),
    questionCodeLabel: document.getElementById("question-code-label"),
    questionCode: document.getElementById("question-code").querySelector("code"),
    optionsList: document.getElementById("options-list"),
    btnPrev: document.getElementById("btn-prev"),
    btnFlag: document.getElementById("btn-flag"),
    btnNext: document.getElementById("btn-next"),
    questionGrid: document.getElementById("question-grid"),

    submitModal: document.getElementById("submit-modal"),
    modalMessage: document.getElementById("modal-message"),
    btnModalCancel: document.getElementById("btn-modal-cancel"),
    btnModalConfirm: document.getElementById("btn-modal-confirm"),

    resultExamTitle: document.getElementById("result-exam-title"),
    resultStudentMeta: document.getElementById("result-student-meta"),
    resultCorrectCount: document.getElementById("result-correct-count"),
    resultScore10: document.getElementById("result-score-10"),
    resultPercent: document.getElementById("result-percent"),
    resultDuration: document.getElementById("result-duration"),
    emailStatusBanner: document.getElementById("email-status-banner"),
    emailStatusTitle: document.getElementById("email-status-title"),
    emailStatusDesc: document.getElementById("email-status-desc"),
    btnRetryEmail: document.getElementById("btn-retry-email"),
    btnCopySummary: document.getElementById("btn-copy-summary"),
    filterTabs: Array.prototype.slice.call(document.querySelectorAll(".filter-tab")),
    reviewList: document.getElementById("review-list"),
    btnNextExam: document.getElementById("btn-next-exam"),
    btnBackHome: document.getElementById("btn-back-home"),
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var PY_TOKEN_RE =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:if|elif|else|True|False|and|or|not)\b|\bprint\b|\b\d+(?:\.\d+)?\b)/g;

  function highlightPython(code) {
    var result = "";
    var lastIndex = 0;
    var match;
    PY_TOKEN_RE.lastIndex = 0;

    while ((match = PY_TOKEN_RE.exec(code)) !== null) {
      if (match.index > lastIndex) {
        result += escapeHtml(code.slice(lastIndex, match.index));
      }
      var token = match[0];
      var cls = "tok-num";
      if (token.charAt(0) === '"' || token.charAt(0) === "'") {
        cls = "tok-str";
      } else if (token === "print") {
        cls = "tok-fn";
      } else if (/^[A-Za-z]/.test(token)) {
        cls = "tok-kw";
      }
      result += '<span class="' + cls + '">' + escapeHtml(token) + "</span>";
      lastIndex = PY_TOKEN_RE.lastIndex;
    }
    if (lastIndex < code.length) {
      result += escapeHtml(code.slice(lastIndex));
    }
    return result;
  }

  function formatDuration(totalSeconds) {
    var mins = Math.floor(totalSeconds / 60);
    var secs = totalSeconds % 60;
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function switchView(name) {
    Object.keys(views).forEach(function (k) {
      views[k].hidden = k !== name;
    });
    window.scrollTo(0, 0);
  }

  function scrollToQuestionTopIfMobile() {
    if (window.innerWidth <= 900) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function getExamBySlug(slug) {
    for (var i = 0; i < state.exams.length; i++) {
      if (state.exams[i].slug === slug) return state.exams[i];
    }
    return state.exams[0] || null;
  }

  function loadDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveDraft() {
    if (!state.activeExam) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          examSlug: state.activeExam.slug,
          student: state.student,
          answers: state.answers,
          flagged: state.flagged,
          currentIndex: state.currentIndex,
          elapsedSeconds: state.elapsedSeconds,
        })
      );
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (e) {
      // Ignore
    }
  }

  function renderLanding() {
    if (!state.exams.length) {
      el.btnStartExam.disabled = true;
      el.btnStartExam.textContent = "Đang tải đề...";
      return;
    }

    var draft = loadDraft();
    el.examSelector.innerHTML = "";

    state.exams.forEach(function (exam) {
      var isSelected = exam.slug === state.selectedExamSlug;
      var hasDraft = draft && draft.examSlug === exam.slug;
      var answeredInDraft = hasDraft
        ? Object.keys(draft.answers || {}).filter(function (k) {
            return (draft.answers[k] || []).length > 0;
          }).length
        : 0;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "exam-option" + (isSelected ? " is-selected" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", isSelected ? "true" : "false");

      var left = document.createElement("div");
      var h3 = document.createElement("h3");
      h3.className = "exam-option-title";
      h3.textContent = exam.title;
      var p = document.createElement("p");
      p.className = "exam-option-meta";
      p.textContent =
        exam.total_questions +
        " câu trắc nghiệm (19 câu chọn 1 đáp án, 1 câu chọn nhiều đáp án)";
      left.appendChild(h3);
      left.appendChild(p);

      var badges = document.createElement("div");
      badges.className = "exam-option-badges";
      var mainPill = document.createElement("span");
      mainPill.className = "pill";
      mainPill.textContent = exam.short_title || exam.slug;
      badges.appendChild(mainPill);

      if (hasDraft) {
        var draftPill = document.createElement("span");
        draftPill.className = "pill pill-draft";
        draftPill.textContent = "Đang làm dở (" + answeredInDraft + "/20)";
        badges.appendChild(draftPill);
      }

      btn.appendChild(left);
      btn.appendChild(badges);

      btn.addEventListener("click", function () {
        state.selectedExamSlug = exam.slug;
        renderLanding();
      });

      el.examSelector.appendChild(btn);
    });

    var currentExam = getExamBySlug(state.selectedExamSlug);
    if (currentExam) {
      el.btnStartExam.disabled = false;
      el.btnStartExam.textContent =
        "Bắt đầu làm " + (currentExam.short_title || currentExam.title);
    }

    if (draft && draft.examSlug === state.selectedExamSlug) {
      var count = Object.keys(draft.answers || {}).filter(function (k) {
        return (draft.answers[k] || []).length > 0;
      }).length;
      el.draftResumeText.textContent =
        "Phát hiện bài làm đang dở của " +
        (draft.student && draft.student.name ? draft.student.name : "học sinh") +
        " (" +
        count +
        "/20 câu, thời gian " +
        formatDuration(draft.elapsedSeconds || 0) +
        ").";
      el.draftResumeBox.hidden = false;
    } else {
      el.draftResumeBox.hidden = true;
    }
  }

  function startTimer() {
    stopTimer();
    el.examTimer.textContent = formatDuration(state.elapsedSeconds);
    state.timerId = window.setInterval(function () {
      state.elapsedSeconds += 1;
      el.examTimer.textContent = formatDuration(state.elapsedSeconds);
      if (state.elapsedSeconds % 5 === 0) {
        saveDraft();
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startExam(exam, resumeData) {
    state.activeExam = exam;
    if (resumeData) {
      state.student = resumeData.student || state.student;
      state.answers = resumeData.answers || {};
      state.flagged = resumeData.flagged || {};
      state.currentIndex = resumeData.currentIndex || 0;
      state.elapsedSeconds = resumeData.elapsedSeconds || 0;
    } else {
      state.answers = {};
      state.flagged = {};
      state.currentIndex = 0;
      state.elapsedSeconds = 0;
    }

    el.activeExamTitle.textContent = exam.title;
    el.activeStudentInfo.textContent =
      state.student.name + " (" + state.student.className + ")";
    saveDraft();
    renderQuestion();
    renderNavigator();
    startTimer();
    switchView("exam");
  }

  function getAnsweredCount() {
    if (!state.activeExam) return 0;
    return state.activeExam.questions.filter(function (q) {
      return (state.answers[q.question_id] || []).length > 0;
    }).length;
  }

  function renderQuestion() {
    var exam = state.activeExam;
    var q = exam.questions[state.currentIndex];
    var total = exam.questions.length;
    var selected = state.answers[q.question_id] || [];

    el.questionNumber.textContent = "Câu " + q.index + " / " + total;
    el.questionTypeBadge.hidden = q.input_type !== "checkbox";
    el.questionPrompt.textContent = q.prompt;

    if (q.code !== null && q.code !== undefined) {
      el.questionCodeWrap.hidden = false;
      var isOutputBlock = q.prompt.indexOf("outputs the following:") !== -1;
      el.questionCodeLabel.textContent = isOutputBlock ? "Kết quả đầu ra" : "Python";
      if (isOutputBlock) {
        el.questionCode.textContent = q.code;
      } else {
        el.questionCode.innerHTML = highlightPython(q.code);
      }
    } else {
      el.questionCodeWrap.hidden = true;
    }

    el.optionsList.innerHTML = "";
    q.options.forEach(function (opt) {
      var isSelected = selected.indexOf(opt.label) !== -1;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-tile" + (isSelected ? " is-selected" : "");
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");

      var indicator = document.createElement("span");
      indicator.className =
        "option-indicator " +
        (q.input_type === "checkbox" ? "is-checkbox" : "is-radio");
      indicator.textContent = opt.label;

      var body = document.createElement("div");
      body.className = "option-body";

      if (opt.is_code) {
        var pre = document.createElement("pre");
        pre.className = "option-code";
        var codeEl = document.createElement("code");
        codeEl.innerHTML = highlightPython(opt.content);
        pre.appendChild(codeEl);
        body.appendChild(pre);
      } else {
        var textDiv = document.createElement("div");
        textDiv.className = "option-text";
        textDiv.textContent = opt.content;
        body.appendChild(textDiv);
      }

      btn.appendChild(indicator);
      btn.appendChild(body);

      btn.addEventListener("click", function () {
        toggleAnswer(q, opt.label);
      });

      el.optionsList.appendChild(btn);
    });

    el.btnPrev.disabled = state.currentIndex === 0;
    el.btnNext.textContent =
      state.currentIndex === total - 1 ? "Nộp bài" : "Câu tiếp theo";

    var isFlagged = Boolean(state.flagged[q.question_id]);
    el.btnFlag.classList.toggle("is-flagged", isFlagged);
    el.btnFlag.textContent = isFlagged ? "Bỏ đánh dấu" : "Đánh dấu xem lại";

    el.examProgress.textContent = getAnsweredCount() + " / " + total;
  }

  function toggleAnswer(q, label) {
    var current = (state.answers[q.question_id] || []).slice();
    if (q.input_type === "checkbox") {
      var pos = current.indexOf(label);
      if (pos === -1) {
        current.push(label);
        current.sort();
      } else {
        current.splice(pos, 1);
      }
    } else {
      current = [label];
    }
    state.answers[q.question_id] = current;
    saveDraft();
    renderQuestion();
    renderNavigator();
  }

  function renderNavigator() {
    var exam = state.activeExam;
    el.questionGrid.innerHTML = "";
    exam.questions.forEach(function (q, idx) {
      var cell = document.createElement("button");
      cell.type = "button";
      cell.className = "grid-cell";
      if ((state.answers[q.question_id] || []).length > 0) {
        cell.classList.add("is-answered");
      }
      if (idx === state.currentIndex) {
        cell.classList.add("is-current");
      }
      if (state.flagged[q.question_id]) {
        cell.classList.add("is-flagged");
      }
      cell.textContent = q.index;
      cell.setAttribute("aria-label", "Câu " + q.index);
      cell.addEventListener("click", function () {
        state.currentIndex = idx;
        saveDraft();
        renderQuestion();
        renderNavigator();
        scrollToQuestionTopIfMobile();
      });
      el.questionGrid.appendChild(cell);
    });
  }

  function openSubmitModal() {
    var unanswered = state.activeExam.questions
      .filter(function (q) {
        return (state.answers[q.question_id] || []).length === 0;
      })
      .map(function (q) {
        return q.index;
      });

    if (unanswered.length > 0) {
      el.modalMessage.textContent =
        "Bạn còn " +
        unanswered.length +
        " câu chưa chọn đáp án (Câu " +
        unanswered.join(", ") +
        "). Bạn vẫn muốn nộp bài ngay bây giờ?";
    } else {
      el.modalMessage.textContent =
        "Bạn đã trả lời đủ 20/20 câu. Xác nhận nộp bài để chấm điểm và gửi kết quả về email giáo viên?";
    }
    el.submitModal.hidden = false;
  }

  function closeSubmitModal() {
    if (state.isSubmitting) return;
    el.submitModal.hidden = true;
  }

  function setEmailBanner(status) {
    var recipients = (status && status.recipients) || [];
    var recipientListText = recipients.join(", ");

    if (status && status.sent) {
      el.emailStatusBanner.className = "status-banner is-success";
      el.emailStatusTitle.textContent =
        "Đã gửi kết quả về email giáo viên và quản lý";
      el.emailStatusDesc.textContent =
        "Địa chỉ nhận: " + recipientListText;
      el.btnRetryEmail.hidden = true;
    } else if (status && status.configured === false) {
      el.emailStatusBanner.className = "status-banner is-warning";
      el.emailStatusTitle.textContent =
        "Máy chủ chưa cấu hình mật khẩu gửi email (SMTP_PASS)";
      el.emailStatusDesc.textContent =
        "Bài làm đã được chấm điểm chính xác. Khi quản trị viên thêm SMTP_PASS trên Render, kết quả sẽ tự động gửi tới " +
        recipientListText +
        ".";
      el.btnRetryEmail.hidden = true;
    } else {
      el.emailStatusBanner.className = "status-banner is-error";
      el.emailStatusTitle.textContent = "Chưa gửi được email tự động";
      el.emailStatusDesc.textContent =
        "Chi tiết: " +
        ((status && status.message) || "Không thể kết nối máy chủ") +
        (recipientListText ? " (Người nhận: " + recipientListText + ")" : "");
      el.btnRetryEmail.hidden = false;
    }
  }

  function submitToServer(payload, isRetry) {
    state.isSubmitting = true;
    if (!isRetry) {
      el.btnModalConfirm.disabled = true;
      el.btnModalConfirm.textContent = "Đang chấm bài và gửi email...";
    } else {
      el.emailStatusBanner.className = "status-banner";
      el.emailStatusTitle.textContent = "Đang gửi lại email...";
      el.emailStatusDesc.textContent = "";
      el.btnRetryEmail.hidden = true;
    }

    fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(function (resp) {
        return resp.json().then(function (data) {
          if (!resp.ok || !data.ok) {
            throw new Error((data && data.error) || "HTTP " + resp.status);
          }
          return data;
        });
      })
      .then(function (data) {
        state.isSubmitting = false;
        el.btnModalConfirm.disabled = false;
        el.btnModalConfirm.textContent = "Xác nhận nộp bài";
        el.submitModal.hidden = true;
        stopTimer();
        clearDraft();

        state.lastResult = data.result;
        state.lastEmailStatus = data.emailStatus;
        if (!isRetry) {
          state.activeFilter = "all";
        }
        renderResult();
        switchView("result");
      })
      .catch(function (err) {
        state.isSubmitting = false;
        el.btnModalConfirm.disabled = false;
        el.btnModalConfirm.textContent = "Xác nhận nộp bài";
        if (isRetry) {
          setEmailBanner({
            sent: false,
            configured: true,
            message: err && err.message ? err.message : "Lỗi kết nối máy chủ",
          });
        } else {
          el.modalMessage.textContent =
            "Chưa thể nộp bài lên máy chủ (" +
            (err && err.message ? err.message : "Lỗi mạng") +
            "). Vui lòng thử bấm Xác nhận nộp bài lại.";
        }
      });
  }

  function finalizeExam() {
    if (state.isSubmitting || !state.activeExam) return;
    var payload = {
      studentName: state.student.name,
      studentClass: state.student.className,
      studentEmail: state.student.email,
      examSlug: state.activeExam.slug,
      answers: state.answers,
      durationSeconds: state.elapsedSeconds,
    };
    state.lastSubmissionPayload = payload;
    submitToServer(payload, false);
  }

  function renderResult() {
    var res = state.lastResult;
    if (!res) return;

    el.resultExamTitle.textContent = "Kết quả: " + res.examTitle;
    el.resultStudentMeta.textContent =
      "Học sinh: " +
      res.studentName +
      " — Lớp: " +
      res.studentClass +
      " — Nộp lúc: " +
      res.submittedAt;
    el.resultCorrectCount.textContent = res.score + " / " + res.totalQuestions;
    el.resultScore10.textContent = Number(res.score10).toFixed(1) + " / 10";
    el.resultPercent.textContent = res.percent + "%";
    el.resultDuration.textContent = res.durationText;

    setEmailBanner(state.lastEmailStatus);

    var wrongCount = res.totalQuestions - res.score;
    el.filterTabs.forEach(function (tab) {
      var f = tab.getAttribute("data-filter");
      if (f === "all") tab.textContent = "Tất cả (" + res.totalQuestions + ")";
      if (f === "correct") tab.textContent = "Câu đúng (" + res.score + ")";
      if (f === "wrong") tab.textContent = "Câu sai (" + wrongCount + ")";
      tab.classList.toggle("is-active", f === state.activeFilter);
    });

    var otherExam = state.exams.filter(function (ex) {
      return ex.slug !== res.examSlug;
    })[0];
    if (otherExam) {
      el.btnNextExam.hidden = false;
      el.btnNextExam.textContent =
        "Làm tiếp " + (otherExam.short_title || otherExam.title);
      el.btnNextExam.onclick = function () {
        state.selectedExamSlug = otherExam.slug;
        startExam(otherExam, null);
      };
    } else {
      el.btnNextExam.hidden = true;
    }

    el.reviewList.innerHTML = "";
    var visibleItems = res.details.filter(function (d) {
      if (state.activeFilter === "correct") return d.isCorrect;
      if (state.activeFilter === "wrong") return !d.isCorrect;
      return true;
    });

    if (visibleItems.length === 0) {
      var emptyMsg = document.createElement("p");
      emptyMsg.className = "intro-text";
      emptyMsg.textContent = "Không có câu hỏi nào trong mục này.";
      el.reviewList.appendChild(emptyMsg);
      return;
    }

    visibleItems.forEach(function (item) {
      var q = item.question;
      var card = document.createElement("article");
      card.className =
        "review-card " + (item.isCorrect ? "is-correct" : "is-wrong");

      var head = document.createElement("div");
      head.className = "review-card-head";
      var qTitle = document.createElement("strong");
      qTitle.textContent =
        "Câu " +
        q.index +
        (q.input_type === "checkbox" ? " (Chọn nhiều đáp án)" : "");
      var statusBadge = document.createElement("span");
      statusBadge.className =
        "review-status " + (item.isCorrect ? "is-correct" : "is-wrong");
      statusBadge.textContent = item.isCorrect ? "Đúng" : "Sai";
      head.appendChild(qTitle);
      head.appendChild(statusBadge);
      card.appendChild(head);

      var promptP = document.createElement("p");
      promptP.className = "question-prompt";
      promptP.textContent = q.prompt;
      card.appendChild(promptP);

      if (q.code !== null && q.code !== undefined) {
        var wrap = document.createElement("div");
        wrap.className = "code-panel-wrap";
        var pre = document.createElement("pre");
        pre.className = "code-block";
        var codeEl = document.createElement("code");
        if (q.prompt.indexOf("outputs the following:") !== -1) {
          codeEl.textContent = q.code;
        } else {
          codeEl.innerHTML = highlightPython(q.code);
        }
        pre.appendChild(codeEl);
        wrap.appendChild(pre);
        card.appendChild(wrap);
      }

      var optsWrap = document.createElement("div");
      optsWrap.className = "review-options";
      q.options.forEach(function (opt) {
        var isPicked = item.selected.indexOf(opt.label) !== -1;
        var isRight = item.correct.indexOf(opt.label) !== -1;

        var optDiv = document.createElement("div");
        optDiv.className = "review-option";
        if (isRight) {
          optDiv.classList.add("is-answer-correct");
        } else if (isPicked && !isRight) {
          optDiv.classList.add("is-answer-wrong-pick");
        }

        var optHead = document.createElement("div");
        optHead.className = "review-option-head";
        var lbl = document.createElement("span");
        lbl.textContent = "Phương án " + opt.label;
        var badges = document.createElement("div");
        badges.className = "review-badges";

        if (isPicked) {
          var b1 = document.createElement("span");
          b1.className = "badge-mini badge-picked";
          b1.textContent = "Bạn chọn";
          badges.appendChild(b1);
        }
        if (isRight) {
          var b2 = document.createElement("span");
          b2.className = "badge-mini badge-correct";
          b2.textContent = "Đáp án đúng";
          badges.appendChild(b2);
        }

        optHead.appendChild(lbl);
        optHead.appendChild(badges);
        optDiv.appendChild(optHead);

        if (opt.is_code) {
          var oPre = document.createElement("pre");
          oPre.className = "option-code";
          var oCode = document.createElement("code");
          oCode.innerHTML = highlightPython(opt.content);
          oPre.appendChild(oCode);
          optDiv.appendChild(oPre);
        } else {
          var oTxt = document.createElement("div");
          oTxt.className = "option-text";
          oTxt.textContent = opt.content;
          optDiv.appendChild(oTxt);
        }
        optsWrap.appendChild(optDiv);
      });
      card.appendChild(optsWrap);

      if (q.explanation) {
        var exp = document.createElement("p");
        exp.className = "review-explanation";
        exp.textContent = "Giải thích: " + q.explanation;
        card.appendChild(exp);
      }

      el.reviewList.appendChild(card);
    });
  }

  // Event bindings
  el.startForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = el.studentName.value.trim();
    var cls = el.studentClass.value.trim();
    var email = el.studentEmail.value.trim();

    if (!name || !cls) {
      el.formError.textContent =
        "Vui lòng nhập đầy đủ Họ và tên và Lớp / Mã học sinh trước khi bắt đầu.";
      el.formError.hidden = false;
      return;
    }
    el.formError.hidden = true;
    state.student = { name: name, className: cls, email: email };
    var exam = getExamBySlug(state.selectedExamSlug);
    if (exam) startExam(exam, null);
  });

  el.btnResumeDraft.addEventListener("click", function () {
    var draft = loadDraft();
    if (!draft) return;
    var exam = getExamBySlug(draft.examSlug);
    if (!exam) return;
    if (draft.student) {
      el.studentName.value = draft.student.name || "";
      el.studentClass.value = draft.student.className || "";
      el.studentEmail.value = draft.student.email || "";
    }
    startExam(exam, draft);
  });

  el.btnDiscardDraft.addEventListener("click", function () {
    clearDraft();
    renderLanding();
  });

  el.btnPrev.addEventListener("click", function () {
    if (state.currentIndex > 0) {
      state.currentIndex -= 1;
      saveDraft();
      renderQuestion();
      renderNavigator();
      scrollToQuestionTopIfMobile();
    }
  });

  el.btnNext.addEventListener("click", function () {
    if (state.currentIndex < state.activeExam.questions.length - 1) {
      state.currentIndex += 1;
      saveDraft();
      renderQuestion();
      renderNavigator();
      scrollToQuestionTopIfMobile();
    } else {
      openSubmitModal();
    }
  });

  el.btnFlag.addEventListener("click", function () {
    var q = state.activeExam.questions[state.currentIndex];
    state.flagged[q.question_id] = !state.flagged[q.question_id];
    saveDraft();
    renderQuestion();
    renderNavigator();
  });

  el.btnSubmitTop.addEventListener("click", openSubmitModal);
  el.btnSubmitSide.addEventListener("click", openSubmitModal);
  el.btnModalCancel.addEventListener("click", closeSubmitModal);
  el.btnModalConfirm.addEventListener("click", finalizeExam);

  el.btnExitExam.addEventListener("click", function () {
    stopTimer();
    saveDraft();
    renderLanding();
    switchView("landing");
  });

  el.btnBackHome.addEventListener("click", function () {
    renderLanding();
    switchView("landing");
  });

  el.btnRetryEmail.addEventListener("click", function () {
    if (state.lastSubmissionPayload && !state.isSubmitting) {
      submitToServer(state.lastSubmissionPayload, true);
    }
  });

  el.btnCopySummary.addEventListener("click", function () {
    var res = state.lastResult;
    if (!res) return;
    var lines = [
      "KẾT QUẢ TOFAS PYTHON LEVEL 1",
      "Học sinh: " + res.studentName + " (" + res.studentClass + ")",
      "Đề thi: " + res.examTitle,
      "Điểm: " +
        res.score +
        "/" +
        res.totalQuestions +
        " (" +
        Number(res.score10).toFixed(1) +
        "/10 - " +
        res.percent +
        "%)",
      "Thời gian: " + res.durationText,
      "Nộp lúc: " + res.submittedAt,
    ];
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines.join("\n")).then(function () {
        el.btnCopySummary.textContent = "Đã sao chép";
        window.setTimeout(function () {
          el.btnCopySummary.textContent = "Sao chép tóm tắt";
        }, 2000);
      });
    }
  });

  el.filterTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      state.activeFilter = tab.getAttribute("data-filter");
      renderResult();
    });
  });

  function loadExams() {
    fetch("/api/exams")
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (data) {
        state.exams = data.exams || [];
        if (state.exams.length) {
          state.selectedExamSlug = state.exams[0].slug;
        }
        renderLanding();
      })
      .catch(function () {
        el.examSelector.innerHTML =
          '<p class="form-error">Không tải được danh sách đề thi từ máy chủ. Vui lòng tải lại trang.</p>';
      });
  }

  loadExams();
})();
