# 用药确认提醒小程序：开发计划

> 工作名：**DoseDone / 药打卡**  
> 目标平台：微信小程序  
> 建议技术栈：原生微信小程序 + TypeScript + 微信云开发 CloudBase  
> 文档用途：直接交给 Codex 按阶段实现  
> 版本：v1.0  
> 日期：2026-08-04

---

## 0. Codex 执行要求

Codex 开始开发前必须完整阅读本文件，并遵守以下规则：

1. **先实现可靠的手工录入和日历引擎，再接入 AI 识别。**
2. AI 只负责生成“待确认草稿”，不得直接创建正式用药计划。
3. 涉及药名、剂量、单位、频次、开始日期、结束日期、周期和给药方式的字段，必须由用户逐项确认。
4. 遇到手写内容、低置信度、印刷与手写冲突时，必须突出提示，不能自行猜测。
5. “已服药”只能由用户主动点击确认，不能根据打开小程序、收到通知或经过时间自动完成。
6. 修改计划后，只重新生成受影响日期的未来任务；历史记录不得被覆盖。
7. 所有提醒任务必须幂等，禁止重复发送同一提醒。
8. AppSecret、模型 API Key、消息发送凭据只能保存在服务端环境变量中，绝不能写进小程序代码。
9. 不实现诊断、药物相互作用判断、剂量推荐或自动调整医嘱。
10. 每完成一个阶段，先通过测试和验收清单，再进入下一阶段。

---

# 1. 产品定义

## 1.1 一句话定位

用户上传处方、医嘱截图或手工输入用药安排，系统将其整理成一份**需要用户确认的结构化用药计划**，自动排入日历，并在每天规定时间提醒；只有用户进入小程序明确确认“已服用”后，当次提醒任务才结束。

## 1.2 核心价值

当前痛点不是“看不懂药名”本身，而是：

- 医嘱中同时存在印刷内容和手写补充；
- “先用 14 天，再加另一种药”“吃 14 天停 14 天”等周期规则难以排进日历；
- 用户容易忘记当天是否已经服用；
- 普通闹钟无法记录具体是哪一种药，也无法形成历史；
- 家庭成员可能需要帮助老人核对计划。

本产品要解决的是：

> **把复杂医嘱转换为可核对、可修改、可提醒、可确认、可追溯的每日任务。**

## 1.3 非目标

MVP 不做：

- 在线问诊；
- 自动开药；
- 判断药物是否适合用户；
- 自动更改医生剂量；
- 药物相互作用诊断；
- 医保、购药和处方流转；
- 公开社区；
- 以连续打卡替代医学判断。

---

# 2. 平台现实约束

## 2.1 微信提醒能力不是无限推送

微信小程序的订阅消息需要用户授权。一次性订阅通常对应一次消息机会；长期订阅能力受行业和类目限制，是否可用必须在小程序后台实际申请和验证。

因此不能承诺：

- 像原生 App 一样无限发送系统通知；
- 在用户拒绝授权后仍强制推送；
- 通知一定持续响到用户确认；
- 小程序退到后台后仍自行常驻运行。

## 2.2 产品中的“必须确认”应这样实现

“必须进入小程序确认才结束”定义为：

- 每个服药任务初始状态为 `pending`；
- 到点后进入 `due`；
- 超时后进入 `overdue`；
- 只有用户选择以下动作之一才能关闭当次任务：
  - `taken`：已服用；
  - `skipped`：本次跳过，并选择原因；
  - `paused_by_doctor`：遵医嘱暂停；
- 单纯打开小程序不能完成任务；
- 单纯点击通知不能完成任务；
- 没有确认的任务会一直出现在首页最上方，并在平台允许时继续触发后续提醒；
- 不使用强制锁屏或阻止用户进入其他页面的方式。

## 2.3 “多邻国式提醒”的安全版本

提醒要有存在感，但不能羞辱用户或制造医疗焦虑。

建议支持三个等级：

| 等级 | 提醒策略 |
|---|---|
| 温和 | 到点提醒 1 次 |
| 标准 | 到点、延后 30 分钟各提醒 1 次 |
| 强提醒 | 到点、延后 20 分钟、延后 90 分钟；首页持续显示未完成状态 |

强提醒的文案可以有角色感，但禁止使用：

- “你怎么又忘了”；
- “不吃药会出事”；
- 虚构医生警告；
- 医疗后果恐吓；
- 因漏服而进行错误补服指导。

推荐文案：

- “今天的用药任务还在等你确认。”
- “我会一直把它放在首页，直到你告诉我完成情况。”
- “已经服用、稍后提醒，或者按医嘱跳过，都可以如实记录。”

---

# 3. MVP 范围

## 3.1 必须实现

1. 微信登录与用户数据隔离；
2. 上传处方图片；
3. AI/OCR 生成结构化草稿；
4. 低置信度和冲突字段提示；
5. 用户逐项确认；
6. 手工新增、删除、编辑药物；
7. 支持阶段式和周期式计划；
8. 自动生成月历和每日任务；
9. 首页显示“今天要做什么”；
10. 用户确认已服用；
11. 稍后提醒；
12. 跳过并记录原因；
13. 计划修改后重新计算未来任务；
14. 微信订阅消息接入；
15. 定时云函数扫描待提醒任务；
16. 历史记录和简单完成率；
17. 原图、识别结果、用户确认值和修改记录可追溯；
18. 用户可删除原图和全部账户数据。

## 3.2 第二阶段再做

- 家属协助模式；
- 多设备同步冲突处理；
- PDF 处方上传；
- 语音播报；
- 短信提醒；
- 系统日历导出；
- 药盒余量；
- 复诊提醒；
- 医生或药师端；
- 跨平台 App。

---

# 4. 推荐技术架构

## 4.1 前端

- 原生微信小程序；
- TypeScript；
- WXML + WXSS；
- 状态管理优先使用轻量自建 Store，不引入大型框架；
- 日期显示使用本地时区，但所有存储时间使用 ISO 8601；
- UI 以大字号、高对比度、适合中老年用户为优先。

## 4.2 后端

使用微信云开发 CloudBase：

- 云函数：Node.js + TypeScript；
- 文档型数据库；
- 云存储；
- 定时触发器；
- 服务端调用订阅消息接口；
- 服务端调用 OCR/视觉模型。

## 4.3 AI 提取

实现 Provider Adapter，避免绑定单一模型：

```ts
interface PrescriptionParserProvider {
  parse(input: {
    fileUrl: string;
    mimeType: string;
    locale: "zh-CN";
  }): Promise<PrescriptionExtractionResult>;
}
```

首个实现可以接入任意支持图片理解和 JSON 输出的视觉模型。模型调用只在云函数中发生。

## 4.4 总体数据流

```text
用户上传图片
  -> 云存储临时文件
  -> 创建 extraction_job
  -> 视觉模型提取
  -> 返回结构化草稿、证据、置信度、冲突项
  -> 用户逐项确认
  -> 生成 medication_plan
  -> schedule-engine 展开为 dose_occurrences
  -> 首页展示今天任务
  -> 定时函数扫描待提醒事项
  -> 订阅消息提醒
  -> 用户进入小程序确认
  -> 更新 occurrence 状态并停止后续提醒
```

---

# 5. 核心用户流程

## 5.1 首次使用

1. 打开小程序；
2. 查看产品说明；
3. 查看隐私提示；
4. 单独同意处理医疗健康信息；
5. 选择：
   - 上传处方；
   - 手工创建计划；
6. 设置时区，默认 `Asia/Shanghai`；
7. 设置默认提醒强度。

## 5.2 上传与识别

1. 用户选择图片；
2. 前端先展示裁剪和旋转界面；
3. 用户确认上传；
4. 显示识别进度；
5. 识别完成后进入“核对医嘱”；
6. 每个药物以卡片展示：
   - 药名；
   - 规格；
   - 单次剂量；
   - 单位；
   - 每日次数；
   - 给药方式；
   - 开始日期；
   - 结束日期；
   - 周期；
   - 服药时间；
   - 原图证据区域；
   - 置信度；
7. 有歧义的字段使用醒目标识；
8. 用户逐项修改并勾选“已核对”；
9. 所有必填字段确认后才可进入日历预览；
10. 用户确认日历；
11. 创建正式计划。

## 5.3 每日打卡

首页首先显示当前最紧急的任务：

```text
09:00 地屈孕酮片
1片 · 口服

[我已服用]
[20分钟后提醒]
[本次跳过]
```

点击“我已服用”后：

1. 二次确认药物名称和剂量；
2. 记录实际确认时间；
3. 当次任务状态变为 `taken`；
4. 后续提醒任务取消；
5. 显示轻量正反馈；
6. 不允许撤销超过 24 小时的记录，超过后只能提交更正并保留审计痕迹。

## 5.4 修改计划

用户可以修改：

- 药名显示名称；
- 每次剂量；
- 每日次数；
- 具体提醒时间；
- 开始日期；
- 结束日期；
- 吃药天数；
- 停药天数；
- 是否循环；
- 暂停日期；
- 恢复日期。

修改前必须提示：

> 此操作会重新计算未来日历，历史记录不会改变。

保存后：

1. 创建新 `plan_version`；
2. 计算受影响的日期范围；
3. 取消未来旧任务；
4. 生成新任务；
5. 保留历史版本和修改原因。

---

# 6. 处方识别与人工确认

## 6.1 AI 输出原则

模型不得输出自然语言段落作为最终结果，必须输出严格 JSON。

```ts
type ConfidenceLevel = "high" | "medium" | "low";

interface PrescriptionExtractionResult {
  documentType: "prescription" | "doctor_note" | "medication_list" | "unknown";
  medications: ExtractedMedication[];
  globalNotes: EvidenceField<string>[];
  conflicts: ExtractionConflict[];
  missingCriticalFields: string[];
  requiresHumanReview: boolean;
}

interface EvidenceField<T> {
  value: T | null;
  normalizedValue?: T | null;
  confidence: number; // 0-1
  confidenceLevel: ConfidenceLevel;
  sourceType: "printed" | "handwritten" | "inferred" | "user_provided";
  evidenceText?: string;
  evidenceRegion?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  requiresConfirmation: boolean;
}

interface ExtractedMedication {
  tempId: string;
  name: EvidenceField<string>;
  specification: EvidenceField<string>;
  doseAmount: EvidenceField<number>;
  doseUnit: EvidenceField<string>;
  route: EvidenceField<"oral" | "topical" | "injection" | "other">;
  timesPerDay: EvidenceField<number>;
  specificTimes: EvidenceField<string[]>;
  startDate: EvidenceField<string>;
  endDate: EvidenceField<string>;
  durationDays: EvidenceField<number>;
  cycle: EvidenceField<{
    onDays: number | null;
    offDays: number | null;
    repeat: boolean;
  }>;
  sequenceInstruction: EvidenceField<string>;
  notes: EvidenceField<string>[];
}

interface ExtractionConflict {
  fieldPath: string;
  printedValue: string | null;
  handwrittenValue: string | null;
  explanation: string;
  severity: "warning" | "blocking";
}
```

## 6.2 强制阻断条件

出现以下任一情况，不得生成正式日历：

- 药名为空；
- 单次剂量为空；
- 单位为空；
- 给药方式为空；
- 开始日期为空；
- 每日次数与具体时间均为空；
- “连续 N 天”中的 N 不明确；
- “停 N 天”中的 N 不明确；
- 手写和印刷内容冲突且用户未选择；
- 识别置信度低于阈值且用户未确认；
- 用户未勾选最终核对声明。

## 6.3 识别提示词

服务端创建 `prompts/prescription-extraction.zh-CN.md`，核心提示词要求：

```text
你是处方信息结构化工具，不是医生。

任务：
1. 识别印刷和手写内容；
2. 分别保存印刷值与手写值；
3. 不确定时返回 null；
4. 不允许根据常见用法补全剂量；
5. 对“先……再……”“加用”“停药”“按月循环”拆解为阶段和周期；
6. 所有推断必须标记 sourceType=inferred；
7. 输出必须符合指定 JSON Schema；
8. 任何冲突必须加入 conflicts；
9. 最终计划必须由用户确认。
```

## 6.4 图片生命周期

建议：

- 原图默认保存 30 天；
- 用户可选择“计划创建后立即删除原图”；
- 模型日志禁止保存完整图片；
- 错误日志不得写入药名、姓名、手机号和完整医嘱；
- 缩略图使用私有云存储 URL；
- 下载必须经过服务端权限校验。

---

# 7. 日历与排程引擎

## 7.1 领域模型

不要把计划只存成“每日文本”。必须存成规则，再由规则生成每天的任务。

```ts
interface MedicationPlan {
  id: string;
  userId: string;
  title: string;
  timezone: string;
  status: "draft" | "active" | "paused" | "completed" | "archived";
  currentVersion: number;
  createdAt: string;
  updatedAt: string;
}

interface Medication {
  id: string;
  planId: string;
  displayName: string;
  genericName?: string;
  specification?: string;
  route: "oral" | "topical" | "injection" | "other";
  notes?: string;
}

interface RegimenRule {
  id: string;
  planId: string;
  medicationId: string;
  phaseOrder: number;
  startDate: string;
  endDate?: string;
  doseAmount: number;
  doseUnit: string;
  timesPerDay: number;
  reminderTimes: string[];
  daysOfWeek?: number[];
  cycle?: {
    onDays: number;
    offDays: number;
    repeatUntil?: string;
    repeatCount?: number;
  };
  dependsOnRuleId?: string;
  offsetDays?: number;
  isActive: boolean;
}

interface DoseOccurrence {
  id: string;
  userId: string;
  planId: string;
  planVersion: number;
  medicationId: string;
  ruleId: string;
  localDate: string;
  scheduledAt: string;
  status:
    | "pending"
    | "due"
    | "overdue"
    | "taken"
    | "skipped"
    | "paused_by_doctor"
    | "missed"
    | "cancelled";
  takenAt?: string;
  skippedReason?: string;
  createdAt: string;
  updatedAt: string;
}
```

## 7.2 支持的规则类型

MVP 至少支持：

1. 每日一次；
2. 每日多次；
3. 固定日期范围；
4. 连续 N 天；
5. 吃 N 天、停 M 天、循环；
6. A 药先用 N 天，再加用 B 药；
7. 多药并行；
8. 单次临时任务；
9. 暂停某个日期区间；
10. 从某日起永久停止。

## 7.3 排程算法

创建 `packages/schedule-engine`，保持纯函数、无数据库依赖。

```ts
interface GenerateOccurrencesInput {
  planId: string;
  userId: string;
  planVersion: number;
  timezone: string;
  rules: RegimenRule[];
  rangeStart: string;
  rangeEnd: string;
}

function generateOccurrences(
  input: GenerateOccurrencesInput
): DoseOccurrenceDraft[];
```

算法要求：

1. 以用户时区按“本地日期”展开；
2. 循环规则以 `startDate` 为第 1 天；
3. `onDays=14, offDays=14` 的周期长度为 28 天；
4. 先应用阶段依赖，再应用周期；
5. 同一药物、同一时间、同一规则不得生成重复任务；
6. 生成唯一幂等键：

```text
userId + planVersion + ruleId + localDate + scheduledLocalTime
```

7. 对无效日期直接报错，不进行自动修正；
8. 编辑计划时仅生成今天之后的任务；
9. 已完成历史任务永不删除；
10. 时间计算必须包含跨月、跨年和闰年测试。

---

# 8. 当前处方作为内置演示数据

开发环境中加入一个 `demo-prescription-2026-08.json`，用于测试复杂阶段。

用户已经确认的规则：

## 8.1 雌二醇凝胶

- 开始日期：2026-08-05；
- 每日 1 次；
- 外用；
- 2026-08-05 至 2026-08-18 单独使用；
- 2026-08-19 起继续使用，并加用地屈孕酮片。

## 8.2 地屈孕酮片

- 开始日期：2026-08-19；
- 每日 1 片；
- 口服；
- 连续使用 14 天；
- 随后停 14 天；
- 按 28 天周期循环；
- 本周期服用日期：2026-08-19 至 2026-09-01；
- 本周期停用日期：2026-09-02 至 2026-09-15。

## 8.3 碳酸钙片

- 日期：2026-08-05 至 2026-08-11；
- 每次 300mg；
- 每日 2 次；
- 口服；
- 默认提醒时间必须让用户确认，不能由系统假定为早晚。

## 8.4 维生素 D2 软胶囊

- 日期：2026-08-05 至 2026-08-11；
- 每次 2 粒；
- 每日 1 次；
- 口服；
- 具体提醒时间必须让用户确认。

## 8.5 演示数据 JSON

```json
{
  "title": "2026年8月用药计划",
  "timezone": "Asia/Shanghai",
  "rules": [
    {
      "medication": "雌二醇凝胶",
      "route": "topical",
      "startDate": "2026-08-05",
      "doseAmount": 1,
      "doseUnit": "次",
      "timesPerDay": 1,
      "reminderTimes": ["09:00"]
    },
    {
      "medication": "地屈孕酮片",
      "route": "oral",
      "startDate": "2026-08-19",
      "doseAmount": 1,
      "doseUnit": "片",
      "timesPerDay": 1,
      "reminderTimes": ["21:00"],
      "cycle": {
        "onDays": 14,
        "offDays": 14
      }
    },
    {
      "medication": "碳酸钙片",
      "route": "oral",
      "startDate": "2026-08-05",
      "endDate": "2026-08-11",
      "doseAmount": 300,
      "doseUnit": "mg",
      "timesPerDay": 2,
      "reminderTimes": []
    },
    {
      "medication": "维生素D2软胶囊",
      "route": "oral",
      "startDate": "2026-08-05",
      "endDate": "2026-08-11",
      "doseAmount": 2,
      "doseUnit": "粒",
      "timesPerDay": 1,
      "reminderTimes": []
    }
  ]
}
```

注意：示例中的 09:00 和 21:00 只用于开发测试。正式用户计划中必须由用户确认具体提醒时间。

---

# 9. 提醒系统

## 9.1 提醒状态机

```text
pending
  -> due
  -> overdue
  -> taken
  -> skipped
  -> paused_by_doctor
  -> missed
```

允许路径：

```text
pending -> taken
pending -> skipped
pending -> paused_by_doctor
pending -> due
due -> taken
due -> skipped
due -> overdue
overdue -> taken
overdue -> skipped
overdue -> missed
```

禁止路径：

- `taken -> pending` 直接回退；
- `taken -> skipped` 覆盖历史；
- 自动将 `overdue` 改为 `taken`；
- 因通知发送成功而改为 `taken`。

更正历史应创建 correction 记录，而不是覆盖原记录。

## 9.2 提醒策略

```ts
interface ReminderPolicy {
  level: "gentle" | "standard" | "strong";
  offsetsMinutes: number[];
  quietHours: {
    start: string;
    end: string;
  };
  maxMessagesPerOccurrence: number;
}
```

默认值：

```ts
const policies = {
  gentle: {
    offsetsMinutes: [0],
    maxMessagesPerOccurrence: 1
  },
  standard: {
    offsetsMinutes: [0, 30],
    maxMessagesPerOccurrence: 2
  },
  strong: {
    offsetsMinutes: [0, 20, 90],
    maxMessagesPerOccurrence: 3
  }
};
```

若微信订阅消息配额不足：

- 不报错给用户；
- 在首页提示“微信提醒授权不足”；
- 引导用户在明确点击按钮后重新授权；
- 不虚假显示“提醒已开启”。

## 9.3 定时任务

建立定时云函数 `dispatchDueReminders`，建议每 5 分钟运行一次。

伪代码：

```ts
async function dispatchDueReminders(now: Date) {
  const jobs = await findDueReminderJobs(now);

  for (const job of jobs) {
    if (await occurrenceAlreadyClosed(job.occurrenceId)) {
      await markJobCancelled(job.id);
      continue;
    }

    if (await alreadySent(job.idempotencyKey)) {
      continue;
    }

    if (!(await hasUsableSubscriptionPermission(job.userId))) {
      await markJobBlocked(job.id, "NO_SUBSCRIPTION_PERMISSION");
      continue;
    }

    const result = await sendSubscribeMessage(job);

    await recordSendResult({
      ...result,
      idempotencyKey: job.idempotencyKey
    });
  }
}
```

## 9.4 通知点击跳转

订阅消息应跳转到：

```text
/pages/today/index?occurrenceId=<id>
```

进入页面后：

- 高亮对应任务；
- 显示药名、剂量、时间；
- 用户必须主动点击“我已服用”；
- 不允许通过 URL 参数直接完成任务。

## 9.5 稍后提醒

用户点击“20 分钟后提醒”时：

1. 写入 `snooze_event`；
2. 生成新的提醒任务；
3. 原任务仍保持未完成；
4. 限制连续延后次数，默认最多 3 次；
5. 达到上限后仍允许用户查看，但提示其选择“已服用”或“本次跳过”；
6. 不提供任何补服建议。

---

# 10. 页面与组件

## 10.1 页面结构

```text
pages/
  onboarding/
  privacy-consent/
  home/
  today/
  upload/
  extraction-progress/
  review/
  schedule-preview/
  calendar/
  plan-detail/
  plan-edit/
  history/
  reminder-settings/
  profile/
  data-management/
```

## 10.2 首页

首页优先级：

1. 当前已到点但未确认的任务；
2. 即将到来的任务；
3. 今日已完成任务；
4. 连续记录；
5. 本周概览。

首页不能把“连续打卡天数”放在未完成药物任务之前。

## 10.3 今日任务卡

组件：

```text
components/
  dose-card/
  confirm-dose-dialog/
  skip-dose-dialog/
  snooze-picker/
  confidence-badge/
  evidence-crop/
  conflict-banner/
  medication-editor/
  calendar-day-cell/
  streak-summary/
```

## 10.4 日历页

每个日期显示：

- 待完成数量；
- 已完成数量；
- 跳过数量；
- 是否存在逾期；
- 点击进入当天详情。

状态视觉建议：

- 黑白高对比为基础；
- 不仅依赖颜色，必须搭配图标和文字；
- `已完成`：✓；
- `待完成`：○；
- `逾期`：!；
- `跳过`：—。

## 10.5 核对页面

每个字段有四种状态：

- 已识别，待确认；
- 低置信度；
- 存在冲突；
- 已由用户确认。

用户点击字段后：

- 展示原图局部；
- 展示印刷识别值；
- 展示手写识别值；
- 允许用户输入最终值；
- 记录最终值来源为 `user_confirmed`。

---

# 11. 数据库设计

建议集合：

```text
users
privacy_consents
source_documents
extraction_jobs
extraction_results
medication_plans
plan_versions
medications
regimen_rules
dose_occurrences
dose_confirmations
dose_corrections
snooze_events
reminder_permissions
reminder_jobs
reminder_send_logs
audit_logs
user_settings
```

## 11.1 users

```ts
{
  _id: string;
  openId: string;
  timezone: string;
  createdAt: Date;
  lastActiveAt: Date;
  accountStatus: "active" | "deleting" | "deleted";
}
```

## 11.2 source_documents

```ts
{
  _id: string;
  userId: string;
  cloudFileId: string;
  mimeType: string;
  fileHash: string;
  retentionPolicy: "delete_after_plan" | "30_days" | "keep_until_user_deletes";
  expiresAt?: Date;
  createdAt: Date;
}
```

## 11.3 plan_versions

```ts
{
  _id: string;
  planId: string;
  version: number;
  snapshot: object;
  changeReason: string;
  createdBy: "user" | "system";
  createdAt: Date;
}
```

## 11.4 dose_confirmations

```ts
{
  _id: string;
  occurrenceId: string;
  userId: string;
  action: "taken" | "skipped" | "paused_by_doctor";
  confirmedAt: Date;
  scheduledAt: Date;
  latenessMinutes: number;
  note?: string;
  createdAt: Date;
}
```

## 11.5 reminder_jobs

```ts
{
  _id: string;
  occurrenceId: string;
  userId: string;
  scheduledSendAt: Date;
  offsetMinutes: number;
  status: "queued" | "sent" | "cancelled" | "blocked" | "failed";
  idempotencyKey: string;
  attemptCount: number;
  lastErrorCode?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

---

# 12. 云函数

```text
cloudfunctions/
  authBootstrap/
  createUploadSession/
  analyzePrescription/
  getExtractionResult/
  confirmExtraction/
  createMedicationPlan/
  updateMedicationPlan/
  generateOccurrences/
  getTodayDashboard/
  confirmDose/
  skipDose/
  snoozeDose/
  correctDoseRecord/
  dispatchDueReminders/
  reconcileReminderJobs/
  cleanupExpiredDocuments/
  exportUserData/
  deleteUserData/
```

## 12.1 confirmDose

输入：

```ts
{
  occurrenceId: string;
  actionToken: string;
  clientTimestamp: string;
}
```

服务端校验：

- occurrence 属于当前用户；
- 状态允许确认；
- token 未使用；
- 不信任客户端传入的药名和剂量；
- 以服务端时间为最终确认时间；
- 事务内完成：
  - 更新 occurrence；
  - 写 confirmation；
  - 取消剩余 reminder_jobs；
  - 写 audit_log。

输出：

```ts
{
  success: true;
  occurrence: DoseOccurrence;
  nextOccurrence?: DoseOccurrence;
}
```

## 12.2 updateMedicationPlan

必须使用乐观锁：

```ts
{
  planId: string;
  expectedVersion: number;
  patch: PlanPatch;
  changeReason: string;
}
```

若版本冲突，返回：

```ts
{
  code: "PLAN_VERSION_CONFLICT";
  latestVersion: number;
}
```

## 12.3 analyzePrescription

处理流程：

1. 校验文件归属；
2. 校验 MIME 类型和大小；
3. 创建 job；
4. 调用模型；
5. JSON Schema 校验；
6. 失败时最多重试 2 次；
7. 仍失败则允许用户改用手工录入；
8. 保存结构化结果；
9. 不自动创建计划。

---

# 13. API 错误码

统一格式：

```ts
interface ApiError {
  code: string;
  message: string;
  userMessage: string;
  retryable: boolean;
  requestId: string;
}
```

至少定义：

```text
UNAUTHORIZED
INVALID_INPUT
FILE_TOO_LARGE
UNSUPPORTED_FILE_TYPE
EXTRACTION_FAILED
EXTRACTION_SCHEMA_INVALID
REVIEW_REQUIRED
PLAN_VERSION_CONFLICT
SCHEDULE_GENERATION_FAILED
OCCURRENCE_ALREADY_CLOSED
OCCURRENCE_NOT_FOUND
NO_SUBSCRIPTION_PERMISSION
REMINDER_QUOTA_EXHAUSTED
RATE_LIMITED
INTERNAL_ERROR
```

---

# 14. 隐私、安全与合规

处方图片、药名、剂量和服药记录属于医疗健康信息，应按敏感个人信息处理。

必须实现：

1. 单独的敏感个人信息同意页面；
2. 明确说明收集目的；
3. 明确说明保存期限；
4. 数据最小化；
5. 用户可撤回同意；
6. 用户可删除原图；
7. 用户可导出数据；
8. 用户可注销并删除全部数据；
9. 私有云存储；
10. 数据库严格按 `openId/userId` 隔离；
11. 所有写操作通过云函数；
12. 不在客户端保存长期凭据；
13. 不在日志中记录完整处方；
14. 模型供应商写入隐私政策；
15. 若模型服务会留存图片，默认不得上线；
16. 上线前完成个人信息保护影响评估；
17. 上线前确认小程序服务类目和所需资质；
18. 用户上传他人处方时提示其确认已获得授权。

免责声明必须明确但不能推卸责任：

> 本工具用于整理和提醒用户已确认的医嘱，不提供诊断或用药建议。任何识别结果均需由用户核对；如与医生医嘱不一致，请以医生医嘱为准。

---

# 15. 项目目录

```text
dose-done-miniprogram/
├─ miniprogram/
│  ├─ app.ts
│  ├─ app.json
│  ├─ app.wxss
│  ├─ pages/
│  ├─ components/
│  ├─ services/
│  ├─ stores/
│  ├─ utils/
│  ├─ types/
│  └─ assets/
├─ cloudfunctions/
│  ├─ _shared/
│  ├─ authBootstrap/
│  ├─ analyzePrescription/
│  ├─ createMedicationPlan/
│  ├─ updateMedicationPlan/
│  ├─ getTodayDashboard/
│  ├─ confirmDose/
│  ├─ skipDose/
│  ├─ snoozeDose/
│  ├─ dispatchDueReminders/
│  ├─ cleanupExpiredDocuments/
│  └─ deleteUserData/
├─ packages/
│  ├─ domain/
│  ├─ schedule-engine/
│  ├─ extraction-schema/
│  └─ test-fixtures/
├─ prompts/
│  └─ prescription-extraction.zh-CN.md
├─ scripts/
│  ├─ seed-demo.ts
│  ├─ create-indexes.ts
│  └─ verify-env.ts
├─ tests/
│  ├─ unit/
│  ├─ integration/
│  └─ e2e/
├─ docs/
│  ├─ privacy-design.md
│  ├─ reminder-platform-limitations.md
│  ├─ data-model.md
│  └─ release-checklist.md
├─ .env.example
├─ project.config.json.example
├─ package.json
├─ tsconfig.json
├─ README.md
└─ plan.md
```

---

# 16. 环境变量

`.env.example`：

```bash
WECHAT_APP_ID=
WECHAT_APP_SECRET=

CLOUDBASE_ENV_ID=

PRESCRIPTION_MODEL_PROVIDER=
PRESCRIPTION_MODEL_API_KEY=
PRESCRIPTION_MODEL_NAME=

SUBSCRIBE_TEMPLATE_DOSE_DUE=
SUBSCRIBE_TEMPLATE_DOSE_OVERDUE=

DOCUMENT_DEFAULT_RETENTION_DAYS=30
EXTRACTION_CONFIDENCE_THRESHOLD=0.80
REMINDER_DISPATCH_INTERVAL_MINUTES=5
```

注意：

- `.env` 加入 `.gitignore`；
- AppSecret 永远不进入小程序端；
- 发布前运行 `scripts/verify-env.ts`；
- 日志中隐藏 token 和用户敏感字段。

---

# 17. 开发阶段

## 阶段 0：项目骨架

完成：

- 初始化小程序 TypeScript 项目；
- 初始化 CloudBase；
- 建立 monorepo 目录；
- ESLint、Prettier、TypeScript；
- Jest 或 Vitest；
- `.env.example`；
- README；
- CI；
- 基础云函数调用封装；
- 统一错误处理。

验收：

- 小程序可运行；
- 云函数可返回当前用户标识；
- 单元测试可运行；
- CI 通过。

## 阶段 1：手工计划与日历

完成：

- 手工创建药物；
- 创建规则；
- schedule-engine；
- 月历；
- 今日任务；
- 确认已服用；
- 跳过；
- 历史记录；
- 内置演示处方。

验收：

- 能正确生成 2026-08-05 至 2026-09-15 的演示计划；
- 地屈孕酮 14 天服用、14 天停用；
- 修改开始日期后未来任务正确重算；
- 已完成历史不丢失。

## 阶段 2：上传和 AI 核对

完成：

- 图片上传；
- 图片旋转和裁剪；
- 分析任务；
- JSON Schema；
- 字段证据；
- 置信度；
- 冲突提示；
- 用户逐项确认；
- 日历预览；
- 原图删除策略。

验收：

- AI 失败时可退回手工录入；
- 未确认关键字段时不能创建计划；
- 手写与印刷冲突能阻断；
- 用户确认后的值可以正确生成日历。

## 阶段 3：提醒

完成：

- 提醒设置；
- 订阅授权；
- reminder_jobs；
- 定时触发器；
- 消息发送；
- 通知跳转；
- 稍后提醒；
- 确认后取消后续消息；
- 配额不足状态。

验收：

- 同一提醒不会重复发送；
- 已服用后后续任务全部取消；
- 未授权时不显示“提醒已开启”；
- 通知点击后仍需用户主动确认。

## 阶段 4：编辑、审计和隐私

完成：

- 计划版本；
- 修改原因；
- 历史更正；
- 数据导出；
- 删除原图；
- 注销；
- 隐私授权；
- 日志脱敏；
- 数据清理任务。

验收：

- 可查看计划修改历史；
- 注销后数据不可访问；
- 原图过期后自动删除；
- 用户能撤回同意。

## 阶段 5：体验优化和发布

完成：

- 大字号模式；
- 空状态；
- 异常状态；
- 加载体验；
- 无障碍标签；
- 性能优化；
- 埋点；
- 错误监控；
- 发布检查；
- 隐私政策；
- 服务类目审核。

---

# 18. 测试计划

## 18.1 schedule-engine 单元测试

必须覆盖：

1. 每日一次；
2. 每日两次；
3. 固定 7 天；
4. 14 天服用、14 天停用；
5. 阶段叠加；
6. 8 月跨到 9 月；
7. 12 月跨到次年；
8. 闰年 2 月；
9. 修改开始日期；
10. 修改提醒时间；
11. 暂停区间；
12. 永久停止；
13. 重复规则去重；
14. 时区转换；
15. 已完成任务不被覆盖。

## 18.2 提醒测试

- 到点生成消息；
- 延后 20 分钟；
- 延后次数上限；
- 提醒发送幂等；
- 用户已确认后不再发送；
- 用户跳过后不再发送；
- 权限拒绝；
- 模板不存在；
- 微信接口失败；
- 定时函数重复执行；
- 云函数超时后重试。

## 18.3 AI 提取测试

准备脱敏测试集：

- 清晰印刷处方；
- 手写处方；
- 印刷与手写冲突；
- 旋转图片；
- 模糊图片；
- 多药物；
- 阶段式医嘱；
- 周期式医嘱；
- 缺少剂量；
- 缺少开始日期。

断言：

- 不确定字段返回 null；
- 冲突进入 `conflicts`；
- 不自动补全；
- JSON Schema 始终有效；
- 无法识别时可恢复。

## 18.4 E2E

完整链路：

```text
上传演示处方
-> 查看冲突
-> 用户修改并确认
-> 预览日历
-> 发布计划
-> 到点收到提醒
-> 点击通知进入今日任务
-> 点击已服用
-> 后续提醒停止
-> 修改未来计划
-> 新日历生效
```

---

# 19. 验收标准

MVP 只有满足以下全部条件才算完成：

- [ ] 用户可以不使用 AI，纯手工创建计划；
- [ ] 上传图片后得到可编辑草稿；
- [ ] 低置信度字段可见；
- [ ] 手写和印刷冲突可见；
- [ ] 未确认关键字段不能发布；
- [ ] 用户可以预览完整月历；
- [ ] 用户可以修改未来计划；
- [ ] 每次服药都有独立任务；
- [ ] 只有主动确认才算完成；
- [ ] 稍后提醒不等于完成；
- [ ] 跳过必须记录原因；
- [ ] 订阅消息发送幂等；
- [ ] 已确认后停止后续提醒；
- [ ] 无权限时不伪装提醒成功；
- [ ] 历史记录不可被静默覆盖；
- [ ] 用户可以删除原图；
- [ ] 用户可以删除账户数据；
- [ ] 不在客户端暴露密钥；
- [ ] 日志无完整医疗信息；
- [ ] 核心规则具备自动化测试。

---

# 20. Codex 推荐实施顺序

严格按以下顺序提交代码：

1. `chore: initialize mini program and cloudbase workspace`
2. `feat(domain): add medication plan domain types`
3. `feat(schedule): implement pure schedule engine`
4. `test(schedule): add cycle and phase fixtures`
5. `feat(plan): add manual medication plan flow`
6. `feat(calendar): render monthly and daily tasks`
7. `feat(checkin): add taken skipped and correction records`
8. `feat(upload): add secure prescription upload`
9. `feat(extraction): add provider adapter and json schema`
10. `feat(review): add field-level human confirmation`
11. `feat(reminder): add reminder jobs and subscription state`
12. `feat(reminder): add scheduled dispatcher and idempotency`
13. `feat(edit): add plan versioning and future regeneration`
14. `feat(privacy): add consent export deletion and retention`
15. `test(e2e): cover upload-to-confirmation workflow`
16. `docs: complete deployment and release checklist`

每个提交必须：

- 能编译；
- 不破坏现有测试；
- 不提交密钥；
- 不留下无法运行的伪实现；
- 若依赖微信后台配置，必须在 README 写明手工配置步骤。

---

# 21. 发布前必须人工确认的事项

1. 小程序主体和服务类目是否允许当前健康提醒功能；
2. 是否具备长期订阅消息资格；
3. 可用的订阅消息模板和字段；
4. 订阅消息实际可发送次数；
5. 模型供应商的数据保留政策；
6. 云存储地域；
7. 隐私政策；
8. 敏感个人信息单独同意；
9. 个人信息保护影响评估；
10. 用户注销和删除流程；
11. 异常情况下的人工客服渠道；
12. 医疗免责声明是否清晰；
13. 所有提醒文案是否避免恐吓和误导；
14. 测试账号是否完成真实微信端测试。

---

# 22. 平台文档参考

开发时以最新官方文档为准，重点核对：

- 微信小程序订阅消息；
- `wx.requestSubscribeMessage`；
- `subscribeMessage.send`；
- 微信小程序用户隐私保护指引；
- 微信云开发 CloudBase 云函数；
- 云函数定时触发器；
- 《中华人民共和国个人信息保护法》。

重要：微信平台接口、类目和消息规则可能调整，Codex 不得把本文件中的平台限制写死为永久事实。应将模板 ID、提醒次数、开关和策略做成可配置项。
