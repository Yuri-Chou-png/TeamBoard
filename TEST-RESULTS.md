# TEST-RESULTS — TeamBoard v0.1

测试日期：2026-12-12
测试环境：Windows，Python 3.12.14 + Flask 3.1.3，Microsoft Edge 159（headless，1280×900 / 390×844）
测试者：lead（AI 协作：API 脚本 + Chrome DevTools Protocol 驱动真实浏览器）
提交号：无（当前环境未安装 git，无法执行提交与 PR；本文档与代码均为工作区文件）

## 结论

- 核心功能 T01–T09：**全部 PASS（9/9）**。
- 协作项 T10：**未测**（单机无 git 仓库，无法验证两人的分支与 PR 合并）。按 TEST.md 的严格标准，T10 未验证前不宣布整体验收通过。
- 附加：页面无未捕获 JS 异常、无 console.error；三列网格与窄屏单列布局均生效。
- 测试方式：真实启动 Flask 服务；API 用 Python 脚本请求真实接口；页面用 headless Edge 真实加载并执行 `create.js`/`actions.js`/`board.js`，通过 DOM 事件完成新建、改状态、取消/确认删除，并模拟网络失败。

## 明细

| 编号 | 结果 | 实际现象 | 测试者 | 提交 |
|---|---|---|---|---|
| T01 | PASS | 空库首次打开：`.board` 为 3 列 grid（1280px 下三列各 360px），三列各显示“暂无任务”，任务卡 0 个；页面无 JS 异常、无 console.error；窄屏 390px 下变为单列（列宽 358px）。 | lead | 无 |
| T02 | PASS | 在 `#task-title` 输入“写文档”并提交：`#todo` 出现 1 张 `.task-card`，标题文本为“写文档”，状态选择框 value=todo 且 `data-id` 与删除按钮一致；`#message` 显示“任务已创建”，输入框被清空。 | lead | 无 |
| T03 | PASS | 空白标题提交：提示“请输入任务标题”，任务数不变；81 字符标题提交：提示“标题长度需为 1–80 个字符”，任务数不变。服务端另行验证：空白、81 字符、非字符串、缺 title、非法 JSON、非 JSON Content-Type 均返回 400 + `error`；80 字符与 1 字符边界正常创建（201）。 | lead | 无 |
| T04 | PASS | 将“写文档”依次切换 doing → done → todo：任务分别在 `#doing`、`#done`、`#todo` 出现，始终只有 1 张同 ID 任务卡（共 2 张卡，无重复），`#message` 为“任务状态已更新”。服务端 PATCH 返回完整任务对象。 | lead | 无 |
| T05 | PASS | 删除时 `confirm` 返回 false：任务保留（2 张卡），无删除请求；返回 true 后任务消失（1 张卡），`#message` 为“任务已删除”，服务端 DELETE 返回 `{"success":true}`。 | lead | 无 |
| T06 | PASS | 创建“写文档”后刷新页面，任务仍在 `#todo`；停止并重启 Flask 进程后 `GET /api/tasks` 仍返回该任务（`data/tasks.json` 持久化生效）。`data/` 下只有 `tasks.json`，无残留临时文件。 | lead | 无 |
| T07 | PASS | `PATCH /api/tasks/{id}` 传 `status:"archived"` → 400 + `{"error":...}`；未知 ID 的 PATCH / DELETE → 404 + `error`；`PUT /api/tasks` → 405 + JSON `error`；非法 JSON → 400 + `error`。 | lead | 无 |
| T08 | PASS | 标题输入 `<script>alert(1)</script>`：任务卡标题 `innerHTML` 为 `&lt;script&gt;alert(1)&lt;/script&gt;`，标题内 script 元素 0 个，`window.alert` 未被调用，页面显示为普通文字。 | lead | 无 |
| T09 | PASS | 浏览器内临时将 `fetch` 的 POST 改为 reject 后提交“失败测试”：`#message` 显示“创建任务失败：无法连接服务器”，任务卡数量不变（未伪造成功），输入内容保留。 | lead | 无 |
| T10 | 未测 | 当前环境无 git（`git` 命令不存在），无远程仓库与第二个成员，无法执行分支、双 PR 合并验证。 | lead | 无 |

## 自动化断言统计

- API 测试：19/19 PASS（GET 空库、POST/trim、4 类非法标题、非法 JSON、错误 Content-Type、PATCH 三个合法状态、非法状态、未知 ID 404、DELETE 404/成功、405 JSON、XSS 标题存取、写入 `data/tasks.json`、删除后剩余任务）。
- 浏览器测试：17/17 PASS（T01、refreshBoard 暴露、T02、DOM 契约 class/data-id、T03×2、T08、T04×3、T05×2、T09、T06、无 JS 异常、无 console.error、三列布局）。
- 补充边界：80 字符标题 201、1 字符标题 201、非字符串 status 400。
- 说明：T04 首次运行因测试脚本等待条件写错（等待 `#todo` 任意卡片，而该列已有另一张卡）产生一次误报；修正等待条件为“指定任务 ID 出现在目标列”后复测通过，应用代码未因此修改。

## 未验证 / 已知限制

1. T10 协作流程未验证（无 git/PR 环境）；这是本次唯一缺失的验收项。
2. 仅在 Chromium 内核 Edge 验证，未测 Firefox/Safari。
3. 按 API.md 约定仅保证单进程内锁与原子替换，不保证多进程并发写安全。
4. 本地单用户练习项目，无登录/权限/CSRF 防护（PRD 明确不要求）。
5. T09 为客户端模拟网络失败，未做真实服务端宕机演练。

## 复现方法

```bash
python -m pip install -r requirements.txt
python app.py
# 浏览器打开 http://127.0.0.1:5000
```

API 测试可参考上述断言顺序用任意 HTTP 客户端复现；页面测试可在浏览器中手动执行 T01–T09，或使用 headless Edge + CDP 驱动表单提交、change/click 事件与 `window.confirm`/`fetch` 打桩。
