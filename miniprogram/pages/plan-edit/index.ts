import type { MedicationRoute } from "../../../packages/domain/src";
import { medicationStore } from "../../stores/medication-store";
import { showError } from "../../services/errors";

const ROUTES: { label: string; value: MedicationRoute }[] = [
  { label: "口服", value: "oral" },
  { label: "外用", value: "topical" },
  { label: "注射", value: "injection" },
  { label: "其他", value: "other" },
];

function todayInShanghai(): string {
  return new Date(Date.now() + 8 * 60 * 60_000).toISOString().slice(0, 10);
}

Page({
  data: {
    mode: "create",
    title: "我的用药计划",
    displayName: "",
    doseAmount: "",
    doseUnit: "片",
    timesPerDay: "1",
    reminderTimesText: "09:00",
    startDate: todayInShanghai(),
    endDate: "",
    routeIndex: 0,
    routeLabels: ROUTES.map((item) => item.label),
    useCycle: false,
    onDays: "14",
    offDays: "14",
    reviewed: false,
    changeReason: "",
  },
  onLoad(query: Record<string, string | undefined>) {
    if (query.mode !== "edit") return;
    const plan = medicationStore.getPlan();
    const medication = medicationStore.getMedication();
    const rule = medicationStore.getRule();
    if (!plan || !medication || !rule) return;
    const routeIndex = Math.max(
      0,
      ROUTES.findIndex((item) => item.value === medication.route),
    );
    this.setData({
      mode: "edit",
      title: plan.title,
      displayName: medication.displayName,
      doseAmount: String(rule.doseAmount),
      doseUnit: rule.doseUnit,
      timesPerDay: String(rule.timesPerDay),
      reminderTimesText: rule.reminderTimes.join(", "),
      startDate: rule.startDate,
      endDate: rule.endDate ?? "",
      routeIndex,
      useCycle: Boolean(rule.cycle),
      onDays: String(rule.cycle?.onDays ?? 14),
      offDays: String(rule.cycle?.offDays ?? 14),
    });
  },
  bindText(event: WechatMiniprogram.Input) {
    const field = event.currentTarget.dataset.field as string;
    this.setData({ [field]: event.detail.value });
  },
  onRouteChange(event: WechatMiniprogram.PickerChange) {
    this.setData({ routeIndex: Number(event.detail.value) });
  },
  onStartDateChange(event: WechatMiniprogram.PickerChange) {
    this.setData({ startDate: String(event.detail.value) });
  },
  onEndDateChange(event: WechatMiniprogram.PickerChange) {
    this.setData({ endDate: String(event.detail.value) });
  },
  onCycleChange(event: WechatMiniprogram.SwitchChange) {
    this.setData({ useCycle: event.detail.value });
  },
  onReviewChange(event: WechatMiniprogram.CheckboxGroupChange) {
    this.setData({ reviewed: event.detail.value.includes("reviewed") });
  },
  save() {
    try {
      const reminderTimes = this.data.reminderTimesText
        .split(/[，,\s]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      if (this.data.mode === "edit") {
        wx.showModal({
          title: "重新计算未来日历",
          content: "保存后只重新计算今天及以后的任务；已服用和已跳过的历史记录不会改变。",
          confirmText: "继续保存",
          success: (result) => {
            if (!result.confirm) return;
            try {
              medicationStore.updateCurrentRule({
                startDate: this.data.startDate,
                reminderTime: reminderTimes[0] ?? "",
                changeReason: this.data.changeReason,
              });
              wx.showToast({ title: "未来日历已更新", icon: "success" });
              setTimeout(() => wx.navigateBack(), 500);
            } catch (error) {
              showError(error);
            }
          },
        });
        return;
      }
      medicationStore.createManualPlan({
        title: this.data.title,
        displayName: this.data.displayName,
        route: ROUTES[this.data.routeIndex]!.value,
        doseAmount: Number(this.data.doseAmount),
        doseUnit: this.data.doseUnit,
        timesPerDay: Number(this.data.timesPerDay),
        reminderTimes,
        startDate: this.data.startDate,
        endDate: this.data.endDate || undefined,
        onDays: this.data.useCycle ? Number(this.data.onDays) : undefined,
        offDays: this.data.useCycle ? Number(this.data.offDays) : undefined,
        reviewed: this.data.reviewed,
      });
      wx.showToast({ title: "计划已创建", icon: "success" });
      setTimeout(() => wx.redirectTo({ url: "/pages/home/index" }), 500);
    } catch (error) {
      showError(error);
    }
  },
});
