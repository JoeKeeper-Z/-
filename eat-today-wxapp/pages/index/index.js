/**
 * 首页逻辑
 * 负责定位、触发搜索、跳转到结果页
 */

const Location = require('../../utils/location');
const Storage = require('../../utils/storage');
const API = require('../../utils/api');
const Recommend = require('../../utils/recommend');

Page({
  data: {
    locationName: '',
    latitude: null,
    longitude: null,
    locating: false,
    loading: false,
    locationError: false,
    preferences: {},
    mode: 'smart', // smart | random | surprise
    tipText: '',
  },

  onLoad() {
    this.loadPreferences();
    this.autoLocate();
    this.generateTip();
  },

  onShow() {
    // 从设置页返回后，重新加载偏好
    const freshPrefs = Storage.getPreferences();
    this.setData({ preferences: freshPrefs });
  },

  /** 加载偏好设置 */
  loadPreferences() {
    const preferences = Storage.getPreferences();
    this.setData({ preferences });
  },

  /** 自动生成一条贴心提示 */
  generateTip() {
    const hour = new Date().getHours();
    const tips = {
      morning: ['早餐要吃好，一天精神好 ☀️', '来份热腾腾的豆浆油条？'],
      noon: ['午餐时间到，别亏待自己 🍱', '吃饱了才有力气干活！'],
      afternoon: ['下午茶时间，要不要来点甜的？🍰'],
      evening: ['晚餐吃点好的，犒劳一下自己 🍲', '今晚要不要尝试新口味？'],
      night: ['夜宵时间，罪恶但快乐 🍢', '来点小烧烤？'],
    };

    let pool = [];
    if (hour < 10) pool = tips.morning;
    else if (hour < 14) pool = tips.noon;
    else if (hour < 17) pool = tips.afternoon;
    else if (hour < 21) pool = tips.evening;
    else pool = tips.night;

    const text = pool[Math.floor(Math.random() * pool.length)];
    this.setData({ tipText: text });
  },

  /** 自动定位 */
  async autoLocate() {
    this.setData({ locating: true, locationError: false });
    try {
      const loc = await Location.getCurrentLocation();
      this.setData({
        latitude: loc.latitude,
        longitude: loc.longitude,
        locationName: loc.stale ? '上次定位位置（可能不准确）' : '定位成功',
        locating: false,
      });
      // 尝试反向解析地址（可选）
      this.reverseGeocode(loc.latitude, loc.longitude);
    } catch (err) {
      console.error('[Index] 定位失败:', err);
      this.setData({
        locating: false,
        locationError: true,
        locationName: '定位失败',
      });
    }
  },

  /** 刷新定位 */
  onRefreshLocation() {
    if (this.data.locating) return;
    this.autoLocate();
  },

  /** 手动选择位置 */
  async onChooseLocation() {
    try {
      const loc = await Location.chooseLocation();
      this.setData({
        latitude: loc.latitude,
        longitude: loc.longitude,
        locationName: loc.name || loc.address,
        locationError: false,
      });
    } catch (err) {
      wx.showToast({ title: '未选择位置', icon: 'none' });
    }
  },

  /** 反向地理编码（简化版） */
  reverseGeocode(lat, lng) {
    // MVP 阶段不强制做反向解析，可用腾讯地图逆地址解析 API
    // 这里仅做占位，有需求时可接入
    console.log('[Index] 反向解析:', lat, lng);
  },

  /** 切换推荐模式 */
  onToggleMode() {
    const modes = ['smart', 'random', 'surprise'];
    const currentIdx = modes.indexOf(this.data.mode);
    const next = modes[(currentIdx + 1) % modes.length];
    this.setData({ mode: next });
    wx.showToast({
      title: next === 'smart' ? '智能推荐' : (next === 'surprise' ? '来点不一样的' : '完全随机'),
      icon: 'none',
    });
  },

  /** 点击开始 */
  async onStartPick() {
    const { latitude, longitude, mode } = this.data;

    if (!latitude || !longitude) {
      wx.showToast({ title: '请先获取位置', icon: 'none' });
      return;
    }

    this.setData({ loading: true });

    try {
      // 1. 搜索附近商家
      const { data: restaurants } = await API.searchNearby({
        latitude,
        longitude,
        radius: this.data.preferences.maxDistance,
      });

      if (!restaurants || restaurants.length === 0) {
        wx.showToast({ title: '附近没找到吃的，换个位置试试', icon: 'none' });
        this.setData({ loading: false });
        return;
      }

      // 2. 抽取 4 个
      const history = Storage.getHistory();
      let picks;
      if (mode === 'smart' && history.length > 0) {
        picks = Recommend.pickFour(restaurants, { mode, preferences: this.data.preferences });
      } else if (mode === 'surprise' && history.length > 0) {
        picks = Recommend.pickFour(restaurants, { mode: 'surprise', preferences: this.data.preferences });
      } else {
        picks = Recommend.coldStartPick(restaurants, this.data.preferences);
      }

      if (!picks || picks.length === 0) {
        wx.showToast({ title: '没有找到符合条件的商家', icon: 'none' });
        this.setData({ loading: false });
        return;
      }

      // 3. 跳转到结果页（先存数据再跳转，避免竞态条件）
      const app = getApp();
      app.globalData._tempPicks = picks;
      wx.setStorageSync('_temp_result_picks', picks);

      wx.navigateTo({
        url: `/pages/result/result?mode=${mode}`,
      });
    } catch (err) {
      console.error('[Index] 搜索失败:', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  /** 跳转到历史记录 */
  goToHistory() {
    wx.switchTab({ url: '/pages/history/history' });
  },

  /** 跳转到偏好设置 */
  goToPreferences() {
    wx.switchTab({ url: '/pages/preferences/preferences' });
  },

  /** 清除缓存 */
  onClearCache() {
    wx.showModal({
      title: '清除缓存',
      content: '这会清空本地商家缓存，确定吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('restaurant_cache');
          wx.showToast({ title: '已清除', icon: 'success' });
        }
      },
    });
  },
});
