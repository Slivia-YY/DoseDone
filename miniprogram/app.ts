import { CLOUD_ENV_ID, IS_DEMO_MODE } from "./env";
import { callCloud } from "./services/cloud";

App<IAppOption>({
  globalData: {
    cloudReady: false,
    demoMode: IS_DEMO_MODE,
  },

  onLaunch() {
    if (wx.cloud && CLOUD_ENV_ID) {
      wx.cloud.init({ env: CLOUD_ENV_ID, traceUser: true });
      this.globalData.cloudReady = true;
    }
  },

  async ensureAuthenticated() {
    if (!this.globalData.cloudReady || this.globalData.userId) return;
    const result = await callCloud<{ userId: string }>("authBootstrap", {});
    this.globalData.userId = result.userId;
  },
});
