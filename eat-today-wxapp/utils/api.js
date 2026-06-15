/**
 * API 调用封装
 * 统一处理云函数调用、错误提示、加载状态
 */

const { getCachedRestaurants, cacheRestaurants } = require('./storage');

/**
 * 搜索附近餐饮商家
 * @param {Object} params
 * @param {number} params.latitude
 * @param {number} params.longitude
 * @param {number} [params.radius=2000] - 搜索半径（米）
 * @param {string} [params.keyword='美食'] - 搜索关键词
 * @param {boolean} [params.useCache=true] - 是否允许使用缓存
 */
async function searchNearby(params) {
  const { latitude, longitude, radius = 2000, keyword = '美食', useCache = true } = params;

  // 先查缓存
  if (useCache) {
    const cached = getCachedRestaurants();
    if (cached && cached.length > 0) {
      console.log('[API] 使用缓存商家数据');
      return { data: cached, fromCache: true };
    }
  }

  try {
    wx.showLoading({ title: '正在搜寻美食...', mask: true });

    const { result } = await wx.cloud.callFunction({
      name: 'searchNearby',
      data: {
        latitude,
        longitude,
        radius,
        keyword,
      },
    });

    wx.hideLoading();

    if (result.code !== 0) {
      throw new Error(result.message || '搜索失败');
    }

    // 写入缓存
    cacheRestaurants('nearby', result.data);

    return { data: result.data, fromCache: false };
  } catch (err) {
    wx.hideLoading();
    console.error('[API] searchNearby 失败:', err);

    // 降级：即使 useCache=false，错误时也尝试用缓存兜底
    const cached = getCachedRestaurants();
    if (cached && cached.length > 0) {
      wx.showToast({ title: '网络异常，展示缓存', icon: 'none' });
      return { data: cached, fromCache: true };
    }

    wx.showToast({ title: err.message || '搜索失败，请稍后重试', icon: 'none' });
    throw err;
  }
}

/**
 * 记录用户选择到云端
 */
async function logSelection(record) {
  try {
    await wx.cloud.callFunction({
      name: 'logSelection',
      data: record,
    });
  } catch (err) {
    console.error('[API] logSelection 失败:', err);
    // 非阻塞：本地已记录，云端失败不影响主流程
  }
}

/**
 * 获取服务端推荐结果（含云端历史权重）
 */
async function getSmartRecommendations(params) {
  try {
    const { result } = await wx.cloud.callFunction({
      name: 'getRecommendations',
      data: params,
    });
    if (result.code !== 0) throw new Error(result.message);
    return result.data;
  } catch (err) {
    console.error('[API] getSmartRecommendations 失败:', err);
    throw err;
  }
}

/**
 * 通用请求封装（备用，用于直接 HTTP 请求第三方 API）
 */
function request(options) {
  return new Promise((resolve, reject) => {
    wx.request({
      ...options,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${res.errMsg}`));
        }
      },
      fail: reject,
    });
  });
}

module.exports = {
  searchNearby,
  logSelection,
  getSmartRecommendations,
  request,
};
