# DoseDone / 药打卡

> **Pre-alpha / 仅供开发测试**：当前版本不适用于真实医疗决策，不提供诊断、剂量建议或漏服后的补服指导。阶段 0–1 尚未完成生产级数据持久化、账户数据删除和真实微信端验收。

微信用药确认提醒小程序。当前严格完成 `plan.md` 的阶段 0 与阶段 1：项目骨架、手工计划、纯排程引擎、月历、每日任务、主动确认、带原因跳过、历史保留和内置演示计划。

本轮明确不包含处方上传、AI/OCR、微信订阅消息或任何诊断/剂量建议。

## 在微信开发者工具中运行

1. 安装依赖并构建排程引擎：`pnpm install && pnpm build`。
2. 将 `project.config.json.example` 复制为 `project.config.json`。
3. 双击桌面的“微信开发者工具”，选择“导入项目”。
4. 项目目录选择 `E:\药物提醒`。
5. 尚无小程序 AppID 时可先使用测试号/游客模式；此时应用明确显示“演示模式”，用药数据只存在内存，关闭后清空。

微信开发者工具会按 `miniprogramRoot` 编译 TypeScript。`pnpm build` 会把纯排程引擎打包到 `miniprogram/vendor/schedule-engine.js`。

## CloudBase 身份引导

1. 在微信开发者工具中开通云开发环境。
2. 创建 `users` 集合，权限设为仅云函数可写。
3. 在 `miniprogram/env.ts` 填写非秘密的 CloudBase 环境 ID。
4. 右键 `cloudfunctions/authBootstrap`，选择“上传并部署：云端安装依赖”。

`authBootstrap` 从可信的云函数微信上下文读取 openId，创建或返回当前用户标识。客户端不能传入其他用户 ID。不要把 AppSecret 写入 `miniprogram/env.ts` 或任何客户端文件。

阶段 4 的撤回同意、导出、删除与完整云端审计尚未完成，因此当前版本不能用于生产医疗数据。

## 常用命令

```bash
pnpm typecheck
pnpm test
pnpm lint
pnpm format:check
pnpm check
```

## 关键安全行为

- 只有用户主动点击并二次确认，任务才会变成 `taken`。
- 打开小程序、打开任务页或经过时间都不会自动完成任务。
- 跳过必须选择原因；“遵医嘱暂停”单独记录。
- 修改计划只取消/重建未来未关闭任务，历史记录不覆盖。
- 未确认具体时间的规则不会生成日历任务。
- 本工具不提供诊断、相互作用判断、剂量推荐、补服建议或自动调整医嘱。
