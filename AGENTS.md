# Babycare 开发约定

## 需求与变更记录

- `openspec/specs/` 是已确认产品行为的事实来源。代码、旧工单计划和聊天摘要与规格冲突时，先核对最新用户决定与当前工单版本，不得把旧范围直接带入新计划。
- 新需求先在 `openspec/changes/<change>/` 记录 proposal、spec delta、tasks；根据复杂度补 design。计划和实现都引用同一变更目录。
- 只有工单计划获本人确认后才开始实现。实现过程中按实际进度更新 tasks。
- 完成前运行 `openspec validate <change> --strict`，并核对规格、任务、代码和测试一致。归档已完成且验收通过的变更。
- 计划、测试或交付回执应写明 OpenSpec 变更名、验证结果和仍未确认的事项。

## 音频变更边界

- 新增曲目、音源、授权或播放列表变更按本人最新确认的范围执行。`docs/soothing-audio-sources.md` 记录来源和许可状态，产品行为以 OpenSpec 和已确认的计划为准。

## 本机部署与测试

- Mac mini 的本机 Docker 服务使用 `.env` 中的 `APP_PORT=18744`，Compose 服务名为 `babycare`，容器名为 `o-w-babycare-1`。本机部署、GitHub 和外部部署状态分别核实。
- 完整回归入口为 `npm test`。在 Mac mini 上需要同时验证候选提交和哄睡浏览器交互时，按 [README 的固定测试镜像说明](README.md#开发与验证) 复用 `babycare-test:1`。工具链验证使用无工单入口。
- 活动变更以 `openspec list --json` 为准，已验收并归档的变更见 `openspec/changes/archive/`。
- 2026-12-15，本机 18744 已运行宝宝档案及成长里程碑的工作区版本，六个前端文件与服务响应一致。核对发布版本时需检查工作区差异。档案与里程碑的独立浏览器验证见 [README](README.md#开发与验证)。
