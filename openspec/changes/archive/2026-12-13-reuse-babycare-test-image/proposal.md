# Proposal

## Why

Babycare 的集成测试需要本机监听，浏览器测试依赖接单机器上的 Chrome。用户在本次对话确认建立一个可重复使用的测试镜像，验证时直接运行测试，不新增需求工单。

## What Changes

- 将 Node、测试依赖缓存、Playwright 和配套 Chromium 固定到同一个测试镜像。人工运行和现有 Autoloop 独立验证复用该镜像。
- 每次运行使用独立临时容器及数据目录。测试镜像由固定配方显式构建和升级。
- 保持现有业务行为、正式服务、工单审批规则和生产镜像构建校验。

## Capabilities

### New Capabilities

- `reusable-test-environment` 提供固定版本的环境和无需工单的验证入口。

### Modified Capabilities

无。

## Impact

影响 Babycare 项目中的镜像配方及本地验证说明，以及工作台现有的 Babycare 独立测试执行器。当前需求来源是本人在聊天中确认的环境设置，无新工单版本。
