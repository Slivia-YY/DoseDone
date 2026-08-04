Page({
  data: { hasConsent: false },
  onShow() {
    this.setData({ hasConsent: Boolean(wx.getStorageSync("privacyConsentV1")) });
  },
  continue() {
    if (this.data.hasConsent) wx.redirectTo({ url: "/pages/home/index" });
    else wx.navigateTo({ url: "/pages/privacy-consent/index" });
  },
});
