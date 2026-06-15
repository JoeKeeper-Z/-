/**
 * 本地存储封装
 * 管理用户偏好、历史选择记录、商家缓存
 */

const KEYS = {
  PREFERENCES: 'user_preferences',
  HISTORY: 'selection_history',
  RESTAURANT_CACHE: 'restaurant_cache',
  FAVORITES: 'user_favorites',
  BLACKLIST: 'user_blacklist',
};

// =================== 偏好设置 ===================

/**
 * 获取用户偏好，返回深拷贝防止外部修改
 */
function getPreferences() {
  const defaults = {
    maxDistance: 2000,         // 最大搜索距离（米）
    budgetRange: [15, 100],    // 人均预算区间
    excludedCategories: [],    // 排除的品类
    spicyLevel: 1,             // 辣度耐受 0-3
    dietRestrictions: [],      // 饮食禁忌
  };
  const stored = wx.getStorageSync(KEYS.PREFERENCES);
  return stored ? { ...defaults, ...stored } : defaults;
}

/**
 * 保存用户偏好
 */
function setPreferences(prefs) {
  wx.setStorageSync(KEYS.PREFERENCES, prefs);
}

// =================== 历史记录 ===================

/**
 * 添加一条选择记录
 * @param {Object} record - { poiId, name, category, selectedAt, latitude, longitude }
 */
function addHistory(record) {
  const history = getHistory();
  history.unshift({
    ...record,
    selectedAt: record.selectedAt || Date.now(),
  });
  // 只保留最近 100 条
  if (history.length > 100) {
    history.length = 100;
  }
  wx.setStorageSync(KEYS.HISTORY, history);
}

/**
 * 获取所有历史记录
 */
function getHistory() {
  return wx.getStorageSync(KEYS.HISTORY) || [];
}

/**
 * 清空历史记录
 */
function clearHistory() {
  wx.removeStorageSync(KEYS.HISTORY);
}

// =================== 收藏 / 黑名单 ===================

function getFavorites() {
  return wx.getStorageSync(KEYS.FAVORITES) || [];
}

function addFavorite(poiId) {
  const list = getFavorites();
  if (!list.includes(poiId)) {
    list.push(poiId);
    wx.setStorageSync(KEYS.FAVORITES, list);
  }
}

function removeFavorite(poiId) {
  const list = getFavorites().filter((id) => id !== poiId);
  wx.setStorageSync(KEYS.FAVORITES, list);
}

function getBlacklist() {
  return wx.getStorageSync(KEYS.BLACKLIST) || [];
}

function addBlacklist(poiId) {
  const list = getBlacklist();
  if (!list.includes(poiId)) {
    list.push(poiId);
    wx.setStorageSync(KEYS.BLACKLIST, list);
  }
}

function removeBlacklist(poiId) {
  const list = getBlacklist().filter((id) => id !== poiId);
  wx.setStorageSync(KEYS.BLACKLIST, list);
}

// =================== 商家缓存 ===================

/**
 * 缓存搜索结果，减少 API 调用
 */
function cacheRestaurants(key, restaurants, ttlMs = 10 * 60 * 1000) {
  const data = {
    list: restaurants,
    timestamp: Date.now(),
    ttl: ttlMs,
  };
  wx.setStorageSync(KEYS.RESTAURANT_CACHE, data);
}

/**
 * 获取缓存的商家列表
 */
function getCachedRestaurants() {
  const data = wx.getStorageSync(KEYS.RESTAURANT_CACHE);
  if (!data) return null;
  if (Date.now() - data.timestamp > data.ttl) {
    wx.removeStorageSync(KEYS.RESTAURANT_CACHE);
    return null;
  }
  return data.list;
}

/**
 * 清除所有缓存（退出登录或重置时调用）
 */
function clearAllCache() {
  wx.removeStorageSync(KEYS.RESTAURANT_CACHE);
  wx.removeStorageSync(KEYS.HISTORY);
  wx.removeStorageSync(KEYS.FAVORITES);
  wx.removeStorageSync(KEYS.BLACKLIST);
}

module.exports = {
  KEYS,
  getPreferences,
  setPreferences,
  addHistory,
  getHistory,
  clearHistory,
  getFavorites,
  addFavorite,
  removeFavorite,
  getBlacklist,
  addBlacklist,
  removeBlacklist,
  cacheRestaurants,
  getCachedRestaurants,
  clearAllCache,
};
