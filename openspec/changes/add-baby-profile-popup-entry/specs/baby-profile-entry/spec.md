## Purpose

让照护者从移动端日期区域或桌面档案卡快速查看宝宝档案和最近成长数据，并通过统一入口进入独立的成长里程碑页面。

## ADDED Requirements

### Requirement: 首页提供宝宝档案入口

手机和 iPad 的首页日期区域 MUST 显示金属质感的「宝宝档案」入口。入口 MUST 可通过键盘和触控操作，最小触控高度为 48 CSS 像素。

#### Scenario: 打开宝宝档案弹窗

- **WHEN** 照护者点击或键盘激活「宝宝档案」入口
- **THEN** 页面打开宝宝档案弹窗
- **AND** 日期区域入口在手机视口下仍可见
- **AND** 入口在 320px 至桌面宽度下不造成页面横向溢出

### Requirement: 桌面档案卡直接进入成长里程碑

桌面 Web MUST 在现有宝宝档案卡内显示同款金属质感的「成长里程碑」链接，日期旁 MUST NOT 重复显示「宝宝档案」按钮。

#### Scenario: 从桌面档案卡跳转

- **WHEN** 照护者点击现有档案卡内的「成长里程碑」
- **THEN** 浏览器直接进入 `/growth-milestones.html`

### Requirement: 档案弹窗显示最近资料

宝宝档案弹窗 MUST 显示宝宝头像、姓名、月龄、生日、最近身高和最近体重。没有对应资料时 MUST 显示未填写或未记录状态。

#### Scenario: 查看最近档案资料

- **WHEN** 照护者打开宝宝档案弹窗
- **THEN** 弹窗显示当前 `/api/baby`、`/api/weights` 和 `/api/lengths` 返回的资料
- **AND** 弹窗可通过关闭按钮或原生 dialog 关闭

### Requirement: 从档案弹窗进入成长里程碑

宝宝档案弹窗 MUST 提供金属质感的「成长里程碑」入口。点击后 MUST 跳转 `/growth-milestones.html`。

#### Scenario: 打开成长里程碑页面

- **WHEN** 照护者在宝宝档案弹窗中点击「成长里程碑」
- **THEN** 浏览器打开独立的 `/growth-milestones.html` 页面
- **AND** 不把时间轴嵌套在首页弹窗中
