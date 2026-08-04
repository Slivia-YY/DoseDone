import { medicationStore } from "../../stores/medication-store";

Page({
  data: { history: [] as ReturnType<typeof medicationStore.getHistory> },
  onShow() {
    this.setData({ history: medicationStore.getHistory() });
  },
});
