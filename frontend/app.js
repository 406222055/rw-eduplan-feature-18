const state = {
  teachers: [],
  classes: [],
  schedules: [],
  assignments: [],
  submissions: [],
  progress: [],
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function toast(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("show");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => node.classList.remove("show"), 2200);
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "请求失败");
  return data;
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function fillSelects() {
  const classOptions = state.classes
    .map((item) => `<option value="${item.id}">${item.name}</option>`)
    .join("");
  const teacherOptions = state.teachers
    .map((item) => `<option value="${item.id}">${item.name} · ${item.subject}</option>`)
    .join("");
  $$('select[name="classId"]').forEach((node) => {
    node.innerHTML = classOptions;
  });
  $$('select[name="teacherId"]').forEach((node) => {
    node.innerHTML = teacherOptions;
  });
  $('select[name="assignmentId"]').innerHTML = state.assignments
    .map((item) => `<option value="${item.id}">${item.title} · ${item.className}</option>`)
    .join("");
}

function renderSummary(summary) {
  const items = [
    ["班级", summary.classCount],
    ["排课", summary.scheduleCount],
    ["作业", summary.assignmentCount],
    ["待批改", summary.pendingReview],
    ["平均分", summary.averageScore],
    ["需关注", summary.attentionCount],
  ];
  $("#summary").innerHTML = items
    .map(([label, value]) => `<article class="metric"><span>${label}</span><strong>${value}</strong></article>`)
    .join("");
}

function formatDateTime(value) {
  return value ? value.replace("T", " ") : "";
}

function renderSchedules() {
  $("#scheduleList").innerHTML = state.schedules
    .map(
      (item) => `
      <article class="item">
        <div>
          <h3>${item.title}</h3>
          <div class="meta">
            <span>${item.className}</span>
            <span>${item.teacherName}</span>
            <span>${item.room}</span>
            <span>${formatDateTime(item.startsAt)} - ${formatDateTime(item.endsAt)}</span>
          </div>
        </div>
        <span class="pill">已排课</span>
      </article>
    `,
    )
    .join("");
}

function renderAssignments() {
  $("#assignmentList").innerHTML = state.assignments
    .map(
      (item) => `
      <article class="item">
        <div>
          <h3>${item.title}</h3>
          <p>${item.description}</p>
          <div class="meta">
            <span>${item.className}</span>
            <span>${item.teacherName}</span>
            <span>截止 ${item.dueDate}</span>
          </div>
        </div>
        <span class="pill warning">已发布</span>
      </article>
    `,
    )
    .join("");
}

function statusLabel(status) {
  const map = {
    submitted: { text: "待批改", cls: "warning" },
    reviewed: { text: "已批改", cls: "" },
    rejected: { text: "需重做", cls: "danger" },
  };
  return map[status] || { text: status, cls: "" };
}

function renderHistory(item) {
  const all = [
    ...(item.history || []).map((entry) => ({ ...entry, isCurrent: false })),
    {
      content: item.content,
      score: item.score,
      feedback: item.feedback,
      rejectReason: item.rejectReason,
      status: item.status,
      submittedAt: item.submittedAt,
      reviewedAt: item.reviewedAt,
      version: (item.history?.length || 0) + 1,
      isCurrent: true,
    },
  ];
  all.sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  const items = all
    .map((entry, idx) => {
      const label = statusLabel(entry.status);
      const currentBadge = entry.isCurrent ? '<span class="history-current">当前</span>' : "";
      return `
        <div class="history-item ${entry.isCurrent ? "history-item-current" : ""}">
          <div class="history-header">
            <span class="history-version">第 ${entry.version || idx + 1} 次提交</span>
            ${currentBadge}
            <span class="pill ${label.cls}">${label.text}</span>
            <span class="history-time">${new Date(entry.submittedAt).toLocaleString("zh-CN")}</span>
          </div>
          <div class="history-content">
            <p><strong>提交内容：</strong>${entry.content}</p>
            ${entry.score != null ? `<p><strong>得分：</strong>${entry.score}</p>` : ""}
            ${entry.feedback ? `<p><strong>评语：</strong>${entry.feedback}</p>` : ""}
            ${entry.rejectReason ? `<p><strong>驳回理由：</strong>${entry.rejectReason}</p>` : ""}
            ${entry.reviewedAt ? `<p><strong>批改时间：</strong>${new Date(entry.reviewedAt).toLocaleString("zh-CN")}</p>` : ""}
          </div>
        </div>
      `;
    })
    .join("");
  return `<div class="history-box"><h4>提交记录（共 ${all.length} 次）</h4>${items}</div>`;
}

function renderSubmissions() {
  $("#submissionList").innerHTML = state.submissions
    .map((item) => {
      const label = statusLabel(item.status);
      const canReview = item.status === "submitted";
      const isRejected = item.status === "rejected";
      const totalCount = (item.history?.length || 0) + 1;
      const rejectWarning =
        item.rejectCount >= 2
          ? `<p class="reject-warning">⚠️ 该提交已多次被驳回（${item.rejectCount} 次）</p>`
          : "";
      const latestSummary = [];
      if (item.status === "reviewed") {
        if (item.score != null) latestSummary.push(`得分 ${item.score}`);
        if (item.feedback) latestSummary.push(item.feedback);
      }
      if (isRejected && item.rejectReason) {
        latestSummary.push(`<span class="danger-text">驳回理由：${item.rejectReason}</span>`);
      }
      if (item.rejectCount > 0) latestSummary.push(`驳回次数：${item.rejectCount}`);
      return `
        <article class="item">
          <div>
            <h3>${item.studentName} · ${item.assignmentTitle}</h3>
            <div class="meta">
              <span>最新提交 ${new Date(item.submittedAt).toLocaleString("zh-CN")}</span>
              <span>共 ${totalCount} 次提交</span>
              ${latestSummary.map((s) => `<span>${s}</span>`).join("")}
            </div>
            ${rejectWarning}
            ${renderHistory(item)}
          </div>
          <div>
            <span class="pill ${label.cls}">${label.text}</span>
            ${
              canReview
                ? `<div class="review-actions">
                    <form class="review-form" data-id="${item.id}" data-action="review">
                      <label>分数<input name="score" type="number" min="0" max="100" required /></label>
                      <label>评语<input name="feedback" placeholder="给学生的反馈" /></label>
                      <button type="submit" class="btn-primary">批改通过</button>
                    </form>
                    <form class="reject-form" data-id="${item.id}" data-action="reject">
                      <label>驳回理由<textarea name="rejectReason" placeholder="必填：说明驳回原因和重做要求" required class="wide"></textarea></label>
                      <div class="reject-warning-inline">
                        ${
                          item.rejectCount >= 2
                            ? '<span class="reject-warning-text">⚠️ 该提交已多次被驳回，操作后将继续。</span>'
                            : ""
                        }
                      </div>
                      <button type="submit" class="btn-danger">驳回重做</button>
                    </form>
                  </div>`
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");
}

function renderProgress() {
  $("#progressList").innerHTML = state.progress
    .map((item) => {
      const percent = Math.min(100, Math.round((item.completedLessons / item.totalLessons) * 100));
      return `
        <article class="item">
          <div>
            <h3>${item.studentName} · ${item.courseName}</h3>
            <p>${item.note || "暂无备注"}</p>
            <div class="meta">
              <span>${item.className}</span>
              <span>${item.completedLessons}/${item.totalLessons} 课时</span>
              <span>掌握度 ${item.mastery}%</span>
            </div>
          </div>
          <div>
            <span class="pill ${item.risk === "attention" ? "danger" : ""}">
              ${item.risk === "attention" ? "需关注" : "正常"}
            </span>
            <div class="progress-bar" aria-label="课时进度"><span style="width:${percent}%"></span></div>
          </div>
        </article>
      `;
    })
    .join("");
}

function render(data) {
  Object.assign(state, data);
  renderSummary(data.summary);
  fillSelects();
  renderSchedules();
  renderAssignments();
  renderSubmissions();
  renderProgress();
}

async function load() {
  render(await request("/api/overview"));
}

async function submitForm(form, url, successText) {
  try {
    await request(url, { method: "POST", body: JSON.stringify(formData(form)) });
    form.reset();
    await load();
    toast(successText);
  } catch (error) {
    toast(error.message);
  }
}

function bindTabs() {
  $$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".tab").forEach((node) => node.classList.remove("active"));
      $$(".panel").forEach((node) => node.classList.remove("active"));
      tab.classList.add("active");
      $(`#${tab.dataset.tab}Panel`).classList.add("active");
    });
  });
}

function bindForms() {
  $("#scheduleForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/schedules", "排课已保存");
  });
  $("#assignmentForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/assignments", "作业已发布");
  });
  $("#submissionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/submissions", "作业已提交");
  });
  $("#progressForm").addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, "/api/progress", "进度已更新");
  });
  $("#submissionList").addEventListener("submit", async (event) => {
    const isReview = event.target.classList.contains("review-form");
    const isReject = event.target.classList.contains("reject-form");
    if (!isReview && !isReject) return;
    event.preventDefault();

    const formDataObj = formData(event.target);
    const submissionId = event.target.dataset.id;

    if (isReject) {
      if (!formDataObj.rejectReason || !formDataObj.rejectReason.trim()) {
        toast("驳回理由为必填项");
        return;
      }
      try {
        await request(`/api/submissions/${submissionId}`, {
          method: "PATCH",
          body: JSON.stringify({ action: "reject", rejectReason: formDataObj.rejectReason }),
        });
        await load();
        toast("已驳回，学生需重做");
      } catch (error) {
        toast(error.message);
      }
      return;
    }

    try {
      await request(`/api/submissions/${submissionId}`, {
        method: "PATCH",
        body: JSON.stringify(formDataObj),
      });
      await load();
      toast("批改已保存");
    } catch (error) {
      toast(error.message);
    }
  });
  $("#refreshBtn").addEventListener("click", async () => {
    await load();
    toast("数据已刷新");
  });
}

bindTabs();
bindForms();
load().catch((error) => toast(error.message));
