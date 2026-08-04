interface IAppOption {
  globalData: {
    cloudReady: boolean;
    demoMode: boolean;
    userId?: string;
  };
  ensureAuthenticated(): Promise<void>;
}
