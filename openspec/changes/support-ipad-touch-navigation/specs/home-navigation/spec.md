## ADDED Requirements

### Requirement: iPad 网页首页使用触控交互

Babycare MUST 在 iPad 网页首页启用顶部标签、正文滑动切页与底部快捷记录。横竖屏及 Safari 的桌面网站模式均适用。非 iPad 设备沿用原有视口宽度规则。

#### Scenario: 在 iPad Safari 打开首页

- **WHEN** 使用 iPad 在横屏、竖屏或 Safari 桌面网站模式打开 Babycare 首页
- **THEN** 标签靠近页头，可点击标签或在正文左右滑动切换相邻页面
- **AND** 首页概况与事件记录中的快捷记录停靠在底部，并沿用手机端滚动时收起和恢复的行为

#### Scenario: 在手机和电脑打开首页

- **WHEN** 在宽度不超过 620px 的手机网页或大于 620px 的电脑网页打开 Babycare
- **THEN** 手机维持触控交互，电脑维持桌面布局与标签操作
