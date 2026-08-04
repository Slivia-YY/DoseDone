import { medicationStore } from "../../stores/medication-store";
import { showError } from "../../services/errors";

function localToday(): string {
  return new Date(Date.now() + 8 * 60 * 60_000).toISOString().slice(0, 10);
}

Page({
  data: { date: localToday(), tasks: [] as ReturnType<typeof medicationStore.getForDate> },
  onLoad(query: Record<string, string | undefined>) {
    if (query.date) this.setData({ date: query.date });
  },
  onShow() {
    this.refresh();
  },
  refresh() {
    this.setData({ tasks: medicationStore.getForDate(this.data.date) });
  },
  onTaken(event: WechatMiniprogram.CustomEvent<{ id: string }>) {
    const item = this.data.tasks.find((entry) => entry.id === event.detail.id);
    if (!item) return;
    wx.showModal({
      title: "确认已服用？",
      content: `${item.medicationName} ${item.doseText} · ${item.routeLabel}`,
      confirmText: "确认已服用",
      success: (result) => {
        if (!result.confirm) return;
        try {
          medicationStore.confirmTaken(item.id);
          this.refresh();
        } catch (error) {
          showError(error);
        }
      },
    });
  },
  onSkip(event: WechatMiniprogram.CustomEvent<{ id: string }>) {
    const reasons = ["遵医嘱本次不服", "身体不适，暂未服用", "药物暂时不在身边", "遵医嘱暂停"];
    wx.showActionSheet({
      itemList: reasons,
      success: (result) => {
        try {
          medicationStore.skip(event.detail.id, reasons[result.tapIndex]!, result.tapIndex === 3);
          this.refresh();
        } catch (error) {
          showError(error);
        }
      },
    });
  },
});
