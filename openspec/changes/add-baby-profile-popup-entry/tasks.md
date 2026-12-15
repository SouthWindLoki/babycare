# Tasks

## 1. 首页入口与弹窗

- [x] 1.1 在移动端首页日期区域加入宝宝档案按钮和原生 dialog 结构，接入当前宝宝、身高和体重数据。（对应 `baby-profile-entry`）
- [x] 1.2 增加金属质感入口、弹窗和成长里程碑按钮的响应式样式，手机触控高度至少 48px。（对应 `baby-profile-entry`）

## 2. 交互与测试

- [x] 2.1 实现打开、关闭、键盘激活和成长里程碑跳转，保持现有首页标签和记录入口行为。（对应 `baby-profile-entry`）
- [x] 2.2 增加手机和桌面视口测试，运行 `npm test` 与 `openspec validate add-baby-profile-popup-entry --strict`。（对应全部场景）

- [x] 2.3 桌面端复用现有档案卡展示里程碑入口，验证移动端与桌面端切换和跳转。
