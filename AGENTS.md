# Babycare 开发约定

## 需求与变更记录

- `openspec/specs/` 是已确认产品行为的事实来源。代码、旧工单计划和聊天摘要与规格冲突时，先核对最新用户决定与当前工单版本，不得把旧范围直接带入新计划。
- 新需求先在 `openspec/changes/<change>/` 记录 proposal、spec delta、tasks；根据复杂度补 design。计划和实现都引用同一变更目录。
- 只有工单计划获本人确认后才开始实现。实现过程中按实际进度更新 tasks。
- 完成前运行 `openspec validate <change> --strict`，并核对规格、任务、代码和测试一致。归档已完成且验收通过的变更。
- 计划、测试或交付回执应写明 OpenSpec 变更名、验证结果和仍未确认的事项。

## 当前音频需求边界

- 当前待办范围只包括哄睡音频播放时默认单曲循环、将音频资源放入 Babycare 项目目录，以及保持后续上传 GitHub 的兼容性。
- 已上线歌曲和其他历史候选不自动成为本次范围。新增曲目、音源、授权或播放列表范围必须来自当前工单和本人最新确认。
- 不得从旧计划、旧 PRD 或 `docs/soothing-audio-sources.md` 推断本次要新增歌曲。该文件只作来源资料，不能覆盖当前需求和 OpenSpec 规格。

## 当前部署与验证状态

- 当前本机 Docker 服务使用 `.env` 中的 `APP_PORT=18744`，容器服务名为 `o-w-babycare-1`。
- 成长里程碑页面使用 `public/assets/growth-milestones/first-solid-food.png` 作为「第一次吃辅食」卡片素材。该资源已随镜像部署到 18744。
- 2026-12-11 已执行 `docker compose up -d --build babycare`，并从 `http://127.0.0.1:18744` 验证里程碑脚本和图片资源返回新内容。
- 本项目完整回归使用 `npm test`，当前通过 105 项；成长里程碑变更使用 `openspec validate add-growth-milestones --strict`，当前通过。
- 2026-12-11 已对当时 9 个未归档 OpenSpec 变更逐一运行严格校验，均通过。2026-12-12 已完成 `fix-responsive-record-layout` 的浏览器验收并归档到 `openspec/changes/archive/2026-12-12-fix-responsive-record-layout/`。`add-soothing-flow` 和 `keep-soothing-audio-local-and-looping` 仍保留候选环境、设备视口或人工试听等未完成验收项，不得据此写成已归档或全部验收完成。
- 2026-12-12 提交 `3b1ad9d` 已推送到 GitHub `origin/main`。本地 Docker 部署记录与 GitHub 仓库交付记录分别维护，外部服务部署状态需单独核实。
