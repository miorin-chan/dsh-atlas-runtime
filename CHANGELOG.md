# 版本日志

## 0.2.2 — 2026-12-19

- 锁定 `@miorin/dsh-acp-agents` 至 `0.2.2`（新增 ACP 侧栏会话列表默认展开配置）。

## 0.2.1 — 2026-12-15

- 适配 DSH 0.3.0，锁定同版本线成员及聚合运行时。

## 0.2.0 · 2026-12-10

- 重新定位为跨进程外部运行时桥接聚合包，并迁入 `@miorin/dsh-aggregate` 与 TypeScript 构建链，
  适配 DeepSeek Harness `0.2.3-alpha.4`。
- 纳管 `@miorin/dsh-byo-service-hosts`（外部常驻服务宿主）与 `@miorin/dsh-acp-agents`（外部 ACP 智能体委派与多轮会话），
  两项成员默认均为 `enabled: false` 按需开启。
- 原 `0.1.0` 包含的进程内后台任务侧栏（`@miorin/dsh-background-jobs-sidebar`）已归属列表
  Atlas（`@miorin/dsh-atlas-list`），不再包含于本包。

## 0.1.0 · 2026-11-23

- 在一张原生插件卡中管理后台任务侧栏，保留该成员的独立开关和已保存设置。
- 从 npm 安装，固定使用 `@miorin/dsh-background-jobs-sidebar@0.1.0`。
