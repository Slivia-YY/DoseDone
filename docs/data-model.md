# 阶段 0-1 数据模型

计划以 `MedicationPlan`、`Medication`、`RegimenRule` 三层规则保存，`schedule-engine` 再按用户时区展开 `DoseOccurrence`，不把计划降级为每日文本。

任务幂等键为：

```text
userId | planVersion | ruleId | localDate | scheduledLocalTime
```

计划编辑会提升版本号，将生效日及之后的未关闭旧任务标记为 `cancelled`，再生成新版本任务。`taken`、`skipped`、`paused_by_doctor` 和 `missed` 历史永远保留。
