import { medicationStore } from "../../stores/medication-store";
import { showError } from "../../services/errors";

Page({
  data: {
    hasPlan: false,
    planTitle: "",
    tasks: [] as ReturnType<typeof medicationStore.getToday>,
    attention: [] as string[],
    demoMode: true,
  },
  onShow() {
    const app = getApp<IAppOption>();
    const plan = medicationStore.getPlan();
    this.setData({
      hasPlan: Boolean(plan),
      planTitle: plan?.title ?? "",
      tasks: medicationStore.getToday(),
      attention: medicationStore.getReviewAttention(),
      demoMode: app.globalData.demoMode,
    });
  },
  createPlan() {
    wx.navigateTo({ url: "/pages/plan-edit/index" });
  },
  loadDemo() {
    medicationStore.loadDemo();
    this.onShow();
    wx.showToast({ title: "演示计划已载入", icon: "success" });
  },
  openToday() {
    wx.navigateTo({ url: "/pages/today/index" });
  },
  openCalendar() {
    wx.navigateTo({ url: "/pages/calendar/index" });
  },
  openHistory() {
    wx.navigateTo({ url: "/pages/history/index" });
  },
  editPlan() {
    wx.navigateTo({ url: "/pages/plan-edit/index?mode=edit" });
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
          this.onShow();
          wx.showToast({ title: "已如实记录", icon: "success" });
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
          this.onShow();
        } catch (error) {
          showError(error);
        }
      },
    });
  },
});
