## 1. 固定环境

- [x] 1.1 构建并验证可重复使用的 `babycare-test:1` 镜像，固定 Node、Playwright、Chromium 和依赖缓存。（对应 Reusable Babycare test image）
- [x] 1.2 在同一镜像内运行回归和浏览器测试，保留独立证据，无须工单的入口可用。（对应 Run the same image on an existing candidate）

## 2. 通用入口和验收

- [x] 2.1 将现有 Autoloop 独立验证接入同一镜像并保留交付证据，预检失败不进入产品返工。（对应 Reuse the image from Autoloop 和 The test environment is unavailable）
- [x] 2.2 连续两次验证固定提交及镜像 ID、隔离行为和预检错误，并通过 OpenSpec 严格校验。（对应全部场景）

## 验证记录

- 候选提交 `85af9cff77d8bb992c45828a204a7d52ed3c69fc` 两轮通过，均使用镜像 `sha256:a7ec8db88a77c9ed2f917c2a40dcaa756fb0eebbe8b83ae9c5a6586eea5707ba`。每轮完成 105 项回归、三个视口和音频交互检查，证据目录独立。
- 缺镜像和缺 Chromium 两条环境错误路径已验证。候选生产镜像使用离线依赖构建检查通过，工作台现有测试 24 项通过。
- 使用相同自动化脚本的无工单入口执行本次验证。正式工单接单记录及 Babycare 容器核对无变化，未派发真实工单。
