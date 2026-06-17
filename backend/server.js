const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3307);
const DATA_FILE = process.env.RW_EDUPLAN_DATA_FILE || path.join(__dirname, "data", "db.json");
const FRONTEND_DIR = path.join(__dirname, "..", "frontend");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

const defaultData = {
  teachers: [
    { id: "teacher-1", name: "林老师", subject: "数学" },
    { id: "teacher-2", name: "周老师", subject: "英语" },
    { id: "teacher-3", name: "陈老师", subject: "科学" },
  ],
  classes: [
    { id: "class-1", name: "七年级 A 班", grade: "七年级", studentCount: 32 },
    { id: "class-2", name: "八年级 B 班", grade: "八年级", studentCount: 28 },
    { id: "class-3", name: "九年级冲刺班", grade: "九年级", studentCount: 24 },
  ],
  schedules: [
    {
      id: "schedule-1",
      title: "一次函数专题",
      classId: "class-1",
      teacherId: "teacher-1",
      room: "A203",
      startsAt: "2026-06-18T09:00",
      endsAt: "2026-06-18T10:30",
      status: "scheduled",
    },
    {
      id: "schedule-2",
      title: "阅读理解精讲",
      classId: "class-2",
      teacherId: "teacher-2",
      room: "B105",
      startsAt: "2026-06-18T14:00",
      endsAt: "2026-06-18T15:30",
      status: "scheduled",
    },
  ],
  assignments: [
    {
      id: "assignment-1",
      title: "一次函数课后练习",
      classId: "class-1",
      teacherId: "teacher-1",
      dueDate: "2026-06-20",
      description: "完成讲义第 2-4 页，标出不会的题。",
      status: "published",
      createdAt: "2026-06-17T09:30:00.000Z",
    },
    {
      id: "assignment-2",
      title: "英语阅读打卡",
      classId: "class-2",
      teacherId: "teacher-2",
      dueDate: "2026-06-19",
      description: "阅读一篇短文并写 80 字摘要。",
      status: "published",
      createdAt: "2026-06-17T10:00:00.000Z",
    },
  ],
  submissions: [
    {
      id: "submission-1",
      assignmentId: "assignment-1",
      studentName: "王一诺",
      content: "已完成，错题集中在图像平移。",
      score: 86,
      feedback: "订正第 6 题，注意截距含义。",
      rejectReason: "",
      rejectCount: 0,
      status: "reviewed",
      submittedAt: "2026-06-17T11:30:00.000Z",
      reviewedAt: "2026-06-17T13:00:00.000Z",
      history: [],
    },
    {
      id: "submission-2",
      assignmentId: "assignment-2",
      studentName: "李思源",
      content: "摘要已提交，需要老师看结构。",
      score: null,
      feedback: "",
      rejectReason: "",
      rejectCount: 0,
      status: "submitted",
      submittedAt: "2026-06-17T12:10:00.000Z",
      reviewedAt: null,
      history: [],
    },
  ],
  progress: [
    {
      id: "progress-1",
      studentName: "王一诺",
      classId: "class-1",
      courseName: "数学提高",
      completedLessons: 8,
      totalLessons: 12,
      mastery: 76,
      risk: "normal",
      note: "函数概念稳定，应用题还需要跟进。",
      updatedAt: "2026-06-17T12:30:00.000Z",
    },
    {
      id: "progress-2",
      studentName: "李思源",
      classId: "class-2",
      courseName: "英语阅读",
      completedLessons: 5,
      totalLessons: 10,
      mastery: 58,
      risk: "attention",
      note: "摘要结构薄弱，本周安排一次讲评。",
      updatedAt: "2026-06-17T12:35:00.000Z",
    },
  ],
};

function ensureDataFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2), "utf8");
  }
}

function readData() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("请求体过大"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function id(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function required(value) {
  return typeof value === "string" ? value.trim() : value;
}

function assertFields(payload, fields) {
  const missing = fields.filter((field) => !required(payload[field]));
  if (missing.length) {
    const error = new Error(`缺少必填字段：${missing.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }
}

function withLookups(data, item) {
  const classInfo = data.classes.find((entry) => entry.id === item.classId);
  const teacher = data.teachers.find((entry) => entry.id === item.teacherId);
  return {
    ...item,
    className: classInfo ? classInfo.name : "未知班级",
    teacherName: teacher ? teacher.name : "未知老师",
  };
}

function summarize(data) {
  const reviewed = data.submissions.filter((item) => item.status === "reviewed");
  const averageScore = reviewed.length
    ? Math.round(reviewed.reduce((sum, item) => sum + Number(item.score || 0), 0) / reviewed.length)
    : 0;
  const attentionCount = data.progress.filter((item) => item.risk === "attention").length;
  const pendingReview = data.submissions.filter(
    (item) => item.status === "submitted" || item.status === "rejected",
  ).length;
  return {
    classCount: data.classes.length,
    scheduleCount: data.schedules.length,
    assignmentCount: data.assignments.length,
    pendingReview,
    averageScore,
    attentionCount,
  };
}

function sendOverview(res) {
  const data = readData();
  sendJson(res, 200, {
    summary: summarize(data),
    teachers: data.teachers,
    classes: data.classes,
    schedules: data.schedules
      .map((item) => withLookups(data, item))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    assignments: data.assignments
      .map((item) => withLookups(data, item))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    submissions: data.submissions.map((item) => {
      const assignment = data.assignments.find((entry) => entry.id === item.assignmentId);
      return { ...item, assignmentTitle: assignment ? assignment.title : "未知作业" };
    }),
    progress: data.progress.map((item) => {
      const classInfo = data.classes.find((entry) => entry.id === item.classId);
      return { ...item, className: classInfo ? classInfo.name : "未知班级" };
    }),
  });
}

function createSchedule(payload) {
  assertFields(payload, ["title", "classId", "teacherId", "room", "startsAt", "endsAt"]);
  if (new Date(payload.startsAt) >= new Date(payload.endsAt)) {
    const error = new Error("下课时间必须晚于上课时间");
    error.statusCode = 400;
    throw error;
  }
  return {
    id: id("schedule"),
    title: payload.title.trim(),
    classId: payload.classId,
    teacherId: payload.teacherId,
    room: payload.room.trim(),
    startsAt: payload.startsAt,
    endsAt: payload.endsAt,
    status: "scheduled",
  };
}

function createAssignment(payload) {
  assertFields(payload, ["title", "classId", "teacherId", "dueDate", "description"]);
  return {
    id: id("assignment"),
    title: payload.title.trim(),
    classId: payload.classId,
    teacherId: payload.teacherId,
    dueDate: payload.dueDate,
    description: payload.description.trim(),
    status: "published",
    createdAt: new Date().toISOString(),
  };
}

function createSubmission(payload) {
  assertFields(payload, ["assignmentId", "studentName", "content"]);
  return {
    id: id("submission"),
    assignmentId: payload.assignmentId,
    studentName: payload.studentName.trim(),
    content: payload.content.trim(),
    score: null,
    feedback: "",
    rejectReason: "",
    rejectCount: 0,
    status: "submitted",
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
    history: [],
  };
}

function upsertProgress(payload) {
  assertFields(payload, ["studentName", "classId", "courseName", "completedLessons", "totalLessons", "mastery"]);
  const completedLessons = Number(payload.completedLessons);
  const totalLessons = Number(payload.totalLessons);
  const mastery = Number(payload.mastery);
  if (!Number.isFinite(completedLessons) || !Number.isFinite(totalLessons) || totalLessons <= 0) {
    const error = new Error("课时数必须是有效数字，且总课时大于 0");
    error.statusCode = 400;
    throw error;
  }
  if (!Number.isFinite(mastery) || mastery < 0 || mastery > 100) {
    const error = new Error("掌握度必须在 0 到 100 之间");
    error.statusCode = 400;
    throw error;
  }
  return {
    id: payload.id || id("progress"),
    studentName: payload.studentName.trim(),
    classId: payload.classId,
    courseName: payload.courseName.trim(),
    completedLessons,
    totalLessons,
    mastery,
    risk: mastery < 60 ? "attention" : "normal",
    note: (payload.note || "").trim(),
    updatedAt: new Date().toISOString(),
  };
}

async function handleApi(req, res, pathname) {
  try {
    if (req.method === "GET" && pathname === "/api/overview") {
      return sendOverview(res);
    }

    const data = readData();
    const payload = await parseBody(req);

    if (req.method === "POST" && pathname === "/api/schedules") {
      const schedule = createSchedule(payload);
      data.schedules.push(schedule);
      writeData(data);
      return sendJson(res, 201, withLookups(data, schedule));
    }

    if (req.method === "POST" && pathname === "/api/assignments") {
      const assignment = createAssignment(payload);
      data.assignments.push(assignment);
      writeData(data);
      return sendJson(res, 201, withLookups(data, assignment));
    }

    if (req.method === "POST" && pathname === "/api/submissions") {
      if (!data.assignments.some((item) => item.id === payload.assignmentId)) {
        return sendJson(res, 404, { message: "作业不存在" });
      }
      const existing = data.submissions.find(
        (item) =>
          item.assignmentId === payload.assignmentId &&
          item.studentName === payload.studentName &&
          item.status === "rejected",
      );
      if (existing) {
        existing.history.push({
          content: existing.content,
          score: existing.score,
          feedback: existing.feedback,
          rejectReason: existing.rejectReason,
          status: existing.status,
          submittedAt: existing.submittedAt,
          reviewedAt: existing.reviewedAt,
          version: existing.history.length + 1,
        });
        existing.content = payload.content.trim();
        existing.score = null;
        existing.feedback = "";
        existing.rejectReason = "";
        existing.status = "submitted";
        existing.submittedAt = new Date().toISOString();
        existing.reviewedAt = null;
        writeData(data);
        return sendJson(res, 200, existing);
      }
      const submission = createSubmission(payload);
      data.submissions.push(submission);
      writeData(data);
      return sendJson(res, 201, submission);
    }

    if (req.method === "PATCH" && pathname.startsWith("/api/submissions/")) {
      const targetId = pathname.split("/").pop();
      const target = data.submissions.find((item) => item.id === targetId);
      if (!target) return sendJson(res, 404, { message: "提交记录不存在" });

      if (payload.action === "reject") {
        const rejectReason = (payload.rejectReason || "").trim();
        if (!rejectReason) {
          return sendJson(res, 400, { message: "驳回理由为必填项" });
        }
        target.rejectReason = rejectReason;
        target.rejectCount = (target.rejectCount || 0) + 1;
        target.status = "rejected";
        target.reviewedAt = new Date().toISOString();
        writeData(data);
        return sendJson(res, 200, target);
      }

      const score = Number(payload.score);
      if (!Number.isFinite(score) || score < 0 || score > 100) {
        return sendJson(res, 400, { message: "分数必须在 0 到 100 之间" });
      }
      target.score = score;
      target.feedback = (payload.feedback || "").trim();
      target.status = "reviewed";
      target.reviewedAt = new Date().toISOString();
      writeData(data);
      return sendJson(res, 200, target);
    }

    if (req.method === "POST" && pathname === "/api/progress") {
      const progress = upsertProgress(payload);
      const index = data.progress.findIndex((item) => item.id === progress.id);
      if (index >= 0) data.progress[index] = progress;
      else data.progress.push(progress);
      writeData(data);
      return sendJson(res, index >= 0 ? 200 : 201, progress);
    }

    sendJson(res, 404, { message: "接口不存在" });
  } catch (error) {
    sendJson(res, error.statusCode || 500, { message: error.message || "服务器异常" });
  }
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
  const filePath = path.normalize(path.join(FRONTEND_DIR, safePath));
  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url.pathname);
    return;
  }
  serveStatic(req, res, url.pathname);
});

ensureDataFile();
server.listen(PORT, () => {
  console.log(`rw-eduplan server running at http://localhost:${PORT}`);
});
