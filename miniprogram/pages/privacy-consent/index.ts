Page({
  data: { agreed: false },
  onAgreementChange(event: WechatMiniprogram.CheckboxGroupChange) {
    this.setData({ agreed: event.detail.value.includes("agreed") });
  },
  continue() {
    if (!this.data.agreed) {
      wx.showToast({ title: "请先阅读并选择同意", icon: "none" });
      return;
    }
    wx.setStorageSync("privacyConsentV1", { agreedAt: new Date().toISOString(), version: "1.0" });
    wx.redirectTo({ url: "/pages/home/index" });
  },
});
