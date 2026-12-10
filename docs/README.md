# 运行时 Atlas 维护说明

- [产品设计](../DESIGN.md)：主题定位、成员收口边界与成功标准。
- [用户说明](../README.zh.md) · [English README](../README.md)：安装与使用说明。
- [版本日志](../CHANGELOG.md)：记录 `0.1.0` 至 `0.2.0` 的定位演进。

聚合包在插件页提供一张卡，卡内使用 DSH 原生插件行。
自定义服务宿主（`@miorin/dsh-byo-service-hosts`）在前，外部 ACP 智能体（`@miorin/dsh-acp-agents`）在后，
两项成员均默认停用（`disabled: true`），由用户在需要时按需开启。
[清单](../aggregate.yml)声明成员及其固定版本或 `link:` 来源。
生成的 [patch](../cordis.patch.yml)保留成员自己的行 ID、包名和配置（含 `dsh-acp-agents` 默认 `profiles`），
成员仍可独立安装；同一 profile 只能选用同一行 ID 的一种装载方式。

## 准备与兼容

包名 `@miorin/dsh-atlas-runtime`，目标 DeepSeek Harness 版本为 `0.2.3-alpha.4`（`>=0.2.3-alpha.4 <0.2.4-0`）。
源码准备需要 Node.js 22.18 或更新的 22.x 版本，或 24.11 及更新版本，以及 pnpm。

本地联调前，先确保同级成员目录 `../dsh-byo-service-hosts` 与 `../dsh-acp-agents` 已完成构建，
再在本目录运行 `pnpm install` 与 `npm run build`；随后在 DeepSeek Harness 的 **插件** → **添加插件**
中选择本目录（或经 `dsh-atlas-dev` 链接）。
如果目标 profile 已单独安装任一成员包，请先停用或移除对应独立包，避免触发重复行 ID。

## 维护与校验

运行 `npm run build` 生成 `package.json` 聚合字段、`cordis.patch.yml`、`src/host/index.ts`、`src/client/index.ts`，
并编译出 `index.js` 与 `client.js`（构建产物不入库）。

- `npm test` 重新生成、构建并运行全部只读检查。
- `npm run check` 校验 `dsh-aggregate check`、单元测试、TypeScript 类型检查、构建产物一致性与 DSH 类型版本钉住。
- 在默认工作区根目录运行 `node tools/new-dsh-plugin/cli.mts --check plugins/dsh-atlas-runtime`
  与 `node tools/dsh-plugin-ts/sync-template.mts --check dsh-atlas-runtime` 检查骨架与工程模板。

图标延续 `0.1.0` 的 Atlas 罗盘徽记与脉冲运行监视窗主体，代表跨出 DSH 进程边界的常驻运行时桥接。
