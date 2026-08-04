import { medicationStore } from "../../stores/medication-store";

interface CalendarCell {
  date: string;
  day: number;
  inMonth: boolean;
  pending: number;
  taken: number;
  skipped: number;
  overdue: boolean;
}

function currentMonth(): string {
  return new Date(Date.now() + 8 * 60 * 60_000).toISOString().slice(0, 7);
}

function dateText(year: number, monthIndex: number, day: number): string {
  const date = new Date(Date.UTC(year, monthIndex, day));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

Page({
  data: {
    month: currentMonth(),
    monthLabel: "",
    weekdays: ["日", "一", "二", "三", "四", "五", "六"],
    cells: [] as CalendarCell[],
  },
  onShow() {
    this.buildMonth();
  },
  buildMonth() {
    const [year, month] = this.data.month.split("-").map(Number) as [number, number];
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const cells: CalendarCell[] = [];
    for (let index = 0; index < 42; index += 1) {
      const date = dateText(year, month - 1, index - firstWeekday + 1);
      const tasks = medicationStore.getForDate(date);
      cells.push({
        date,
        day: Number(date.slice(-2)),
        inMonth: date.slice(0, 7) === this.data.month,
        pending: tasks.filter((item) =>
          ["pending", "due", "overdue"].includes(item.effectiveStatus),
        ).length,
        taken: tasks.filter((item) => item.effectiveStatus === "taken").length,
        skipped: tasks.filter((item) =>
          ["skipped", "paused_by_doctor"].includes(item.effectiveStatus),
        ).length,
        overdue: tasks.some((item) => item.effectiveStatus === "overdue"),
      });
    }
    this.setData({ monthLabel: `${year} 年 ${month} 月`, cells });
  },
  changeMonth(delta: number) {
    const [year, month] = this.data.month.split("-").map(Number) as [number, number];
    const date = new Date(Date.UTC(year, month - 1 + delta, 1));
    this.setData(
      { month: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}` },
      () => this.buildMonth(),
    );
  },
  previousMonth() {
    this.changeMonth(-1);
  },
  nextMonth() {
    this.changeMonth(1);
  },
  openDay(event: WechatMiniprogram.TouchEvent) {
    wx.navigateTo({ url: `/pages/today/index?date=${event.currentTarget.dataset.date}` });
  },
});
