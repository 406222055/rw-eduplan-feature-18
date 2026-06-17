# rw-eduplan 在线教育排课/作业与学习进度系统

这是一个最小闭环全栈 Web 示例，用来管理在线教育机构的排课、作业发布、学生提交批改和学习进度跟踪。后端使用 Node.js 原生 HTTP 服务，数据默认写入 `backend/data/db.json`，不需要安装依赖即可运行。

## 目录结构

```text
rw-eduplan/
  frontend/          前端页面、样式和交互脚本
  backend/           后端服务和本地 JSON 数据
  schema.sql         数据库建表与初始化脚本
  README.md          项目说明
```

## 启动方式

```bash
cd D:\project\rw-eduplan
node .\backend\server.js
```

浏览器打开：

```text
http://localhost:3307
```

如需换端口：

```bash
$env:PORT=3310; node .\backend\server.js
```

如需使用单独的数据文件：

```bash
$env:RW_EDUPLAN_DATA_FILE="D:\project\rw-eduplan\backend\data\local-db.json"; node .\backend\server.js
```

## 主要功能

- 首页统计班级数、排课数、作业数、待批改数、平均分和需关注学生数。
- 排课：选择班级、老师、教室和上下课时间，保存后列表立即更新。
- 作业：发布班级作业，填写截止日期和作业要求。
- 提交批改：学生提交作业，老师录入分数和评语后状态变为已批改。
- 学习进度：记录学生课时、掌握度和备注，掌握度低于 60 自动标记需关注。
- 数据持久化：所有新增、提交、批改和进度更新都会写入 `backend/data/db.json`。

## 接口说明

- `GET /api/overview`：获取统计、基础数据和业务列表。
- `POST /api/schedules`：新增排课。
- `POST /api/assignments`：发布作业。
- `POST /api/submissions`：提交作业。
- `PATCH /api/submissions/:id`：批改作业。
- `POST /api/progress`：新增或更新学习进度。

## 注意事项

- 当前项目用于本地演示，没有登录鉴权，按你的要求默认权限放开。
- `schema.sql` 可用于迁移到 MySQL、PostgreSQL 或 SQLite，个别字段类型可按目标数据库微调。
- 重置演示数据时，可以删除 `backend/data/db.json` 后重新启动服务，后端会自动写入初始数据。
