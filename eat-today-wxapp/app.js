/**
 * 今天吃什么 - 小程序入口
 *
 * @description 负责全局初始化、云开发环境启动、用户登录态管理
 */

App({
  globalData: {
    userInfo: null,
    openid: null,
    location: null,
    preferences: null,
    systemInfo: null,
  },

  onLaunch() {
    console.log('[App] 小程序启动');
    this.initCloud();
    this.loadSystemInfo();
    this.loadPreferences();
  },

  onShow() {
    console.log('[App] 小程序显示');
  },

  onHide() {
    console.log('[App] 小程序隐藏');
  },

  onError(msg) {
    console.error('[App] 全局错误:', msg);
  },

  /**
   * 初始化微信云开发环境
   */
  initCloud() {
    if (!wx.cloud) {
      console.error('[App] 当前微信版本不支持云开发');
      return;
    }
    wx.cloud.init({
      env: 'YOUR_CLOUD_ENV_ID', // 替换为你的云环境 ID
      traceUser: true,
    });
    console.log('[App] 云开发初始化完成');
  },

  /**
   * 获取系统信息（兼容新 API，避免 deprecated 警告）
   */
  loadSystemInfo() {
    try {
      const deviceInfo = wx.getDeviceInfo ? wx.getDeviceInfo() : {};
      const appBaseInfo = wx.getAppBaseInfo ? wx.getAppBaseInfo() : {};
      const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : {};

      const info = {
        platform: deviceInfo.platform,
        version: appBaseInfo.version,
        ...deviceInfo,
        ...appBaseInfo,
        ...windowInfo,
      };

      this.globalData.systemInfo = info;
      console.log('[App] 系统信息:', info.platform, info.version);
    } catch (e) {
      // 降级到旧 API
      const info = wx.getSystemInfoSync();
      this.globalData.systemInfo = info;
      console.log('[App] 系统信息:', info.platform, info.version);
    }
  },

  /**
   * 从本地 Storage 加载用户偏好设置
   */
  loadPreferences() {
    const prefs = wx.getStorageSync('user_preferences');
    if (prefs) {
      this.globalData.preferences = prefs;
    } else {
      // 默认偏好
      this.globalData.preferences = {
        maxDistance: 2000,
        budgetRange: [15, 100],
        excludedCategories: [],
        spicyLevel: 1,
      };
    }
  },

  /**
   * 获取用户 OpenID（云函数调用）
   */
  async fetchOpenId() {
    if (this.globalData.openid) return this.globalData.openid;
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'getOpenId',
      });
      this.globalData.openid = result.openid;
      return result.openid;
    } catch (err) {
      console.error('[App] 获取 OpenID 失败:', err);
      return null;
    }
  },
});
