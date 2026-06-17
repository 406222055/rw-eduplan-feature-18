CREATE TABLE teachers (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  subject VARCHAR(50) NOT NULL
);

CREATE TABLE classes (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  student_count INT NOT NULL CHECK (student_count >= 0)
);

CREATE TABLE schedules (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  class_id VARCHAR(64) NOT NULL,
  teacher_id VARCHAR(64) NOT NULL,
  room VARCHAR(60) NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
  CONSTRAINT fk_schedules_class FOREIGN KEY (class_id) REFERENCES classes(id),
  CONSTRAINT fk_schedules_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id),
  CONSTRAINT ck_schedules_time CHECK (ends_at > starts_at)
);

CREATE INDEX idx_schedules_class_time ON schedules(class_id, starts_at);
CREATE INDEX idx_schedules_teacher_time ON schedules(teacher_id, starts_at);

CREATE TABLE assignments (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(140) NOT NULL,
  class_id VARCHAR(64) NOT NULL,
  teacher_id VARCHAR(64) NOT NULL,
  due_date DATE NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'published',
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_assignments_class FOREIGN KEY (class_id) REFERENCES classes(id),
  CONSTRAINT fk_assignments_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id)
);

CREATE INDEX idx_assignments_class_due ON assignments(class_id, due_date);

CREATE TABLE submissions (
  id VARCHAR(64) PRIMARY KEY,
  assignment_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(60) NOT NULL,
  content TEXT NOT NULL,
  score INT NULL CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  feedback TEXT NOT NULL DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'submitted',
  submitted_at DATETIME NOT NULL,
  reviewed_at DATETIME NULL,
  CONSTRAINT fk_submissions_assignment FOREIGN KEY (assignment_id) REFERENCES assignments(id)
);

CREATE INDEX idx_submissions_assignment_status ON submissions(assignment_id, status);
CREATE INDEX idx_submissions_student ON submissions(student_name);

CREATE TABLE learning_progress (
  id VARCHAR(64) PRIMARY KEY,
  student_name VARCHAR(60) NOT NULL,
  class_id VARCHAR(64) NOT NULL,
  course_name VARCHAR(80) NOT NULL,
  completed_lessons INT NOT NULL CHECK (completed_lessons >= 0),
  total_lessons INT NOT NULL CHECK (total_lessons > 0),
  mastery INT NOT NULL CHECK (mastery >= 0 AND mastery <= 100),
  risk VARCHAR(30) NOT NULL DEFAULT 'normal',
  note TEXT NOT NULL DEFAULT '',
  updated_at DATETIME NOT NULL,
  CONSTRAINT fk_learning_progress_class FOREIGN KEY (class_id) REFERENCES classes(id)
);

CREATE INDEX idx_learning_progress_class ON learning_progress(class_id);
CREATE INDEX idx_learning_progress_student ON learning_progress(student_name);

INSERT INTO teachers (id, name, subject) VALUES
  ('teacher-1', '林老师', '数学'),
  ('teacher-2', '周老师', '英语'),
  ('teacher-3', '陈老师', '科学');

INSERT INTO classes (id, name, grade, student_count) VALUES
  ('class-1', '七年级 A 班', '七年级', 32),
  ('class-2', '八年级 B 班', '八年级', 28),
  ('class-3', '九年级冲刺班', '九年级', 24);

INSERT INTO schedules (id, title, class_id, teacher_id, room, starts_at, ends_at, status) VALUES
  ('schedule-1', '一次函数专题', 'class-1', 'teacher-1', 'A203', '2026-06-18 09:00:00', '2026-06-18 10:30:00', 'scheduled'),
  ('schedule-2', '阅读理解精讲', 'class-2', 'teacher-2', 'B105', '2026-06-18 14:00:00', '2026-06-18 15:30:00', 'scheduled');

INSERT INTO assignments (id, title, class_id, teacher_id, due_date, description, status, created_at) VALUES
  ('assignment-1', '一次函数课后练习', 'class-1', 'teacher-1', '2026-06-20', '完成讲义第 2-4 页，标出不会的题。', 'published', '2026-06-17 09:30:00'),
  ('assignment-2', '英语阅读打卡', 'class-2', 'teacher-2', '2026-06-19', '阅读一篇短文并写 80 字摘要。', 'published', '2026-06-17 10:00:00');

INSERT INTO submissions (id, assignment_id, student_name, content, score, feedback, status, submitted_at, reviewed_at) VALUES
  ('submission-1', 'assignment-1', '王一诺', '已完成，错题集中在图像平移。', 86, '订正第 6 题，注意截距含义。', 'reviewed', '2026-06-17 11:30:00', '2026-06-17 13:00:00'),
  ('submission-2', 'assignment-2', '李思源', '摘要已提交，需要老师看结构。', NULL, '', 'submitted', '2026-06-17 12:10:00', NULL);

INSERT INTO learning_progress (id, student_name, class_id, course_name, completed_lessons, total_lessons, mastery, risk, note, updated_at) VALUES
  ('progress-1', '王一诺', 'class-1', '数学提高', 8, 12, 76, 'normal', '函数概念稳定，应用题还需要跟进。', '2026-06-17 12:30:00'),
  ('progress-2', '李思源', 'class-2', '英语阅读', 5, 10, 58, 'attention', '摘要结构薄弱，本周安排一次讲评。', '2026-06-17 12:35:00');
