/**
 * 偏好设置页
 */

const Storage = require('../../utils/storage');

Page({
  data: {
    preferences: {},
    categories: ['火锅', '烧烤', '日料', '韩料', '西餐', '快餐', '甜品', '饮品', '小吃'],
    spicyOptions: [
      { label: '不吃辣', value: 0 },
      { label: '微辣', value: 1 },
      { label: '中辣', value: 2 },
      { label: '重辣', value: 3 },
    ],
  },

  onLoad() {
    this.loadPreferences();
  },

  loadPreferences() {
    const preferences = Storage.getPreferences();
    this.setData({ preferences });
  },

  /** 距离滑块变化 */
  onDistanceChange(e) {
    const value = e.detail.value;
    this.updatePreferences('maxDistance', value);
  },

  /** 切换品类排除 */
  onToggleCategory(e) {
    const item = e.currentTarget.dataset.item;
    const list = this.data.preferences.excludedCategories || [];
    const idx = list.indexOf(item);

    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(item);
    }

    this.updatePreferences('excludedCategories', list);
  },

  isExcluded(item) {
    const list = this.data.preferences.excludedCategories || [];
    return list.includes(item);
  },

  /** 辣度变化 */
  onSpicyChange(e) {
    const value = e.currentTarget.dataset.value;
    this.updatePreferences('spicyLevel', value);
  },

  /** 通用更新 */
  updatePreferences(key, value) {
    const preferences = { ...this.data.preferences, [key]: value };
    this.setData({ preferences });
    Storage.setPreferences(preferences);

    // 同步更新全局数据
    const app = getApp();
    app.globalData.preferences = preferences;
  },

  /** 重置所有数据 */
  onResetAll() {
    wx.showModal({
      title: '重置所有数据',
      content: '这将清空你的历史记录、偏好设置和缓存，且不可恢复！',
      confirmColor: '#ff4d4f',
      success: (res) => {
        if (res.confirm) {
          Storage.clearAllCache();
          // 恢复默认偏好
          const defaults = {
            maxDistance: 2000,
            budgetRange: [15, 100],
            excludedCategories: [],
            spicyLevel: 1,
            dietRestrictions: [],
          };
          Storage.setPreferences(defaults);
          this.setData({ preferences: defaults });

          const app = getApp();
          app.globalData.preferences = defaults;

          wx.showToast({ title: '已重置', icon: 'success' });
        }
      },
    });
  },
});
