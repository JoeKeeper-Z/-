/**
 * 定位模块
 * 封装 wx.getLocation，处理授权流程与降级策略
 */

const LOCATION_STORAGE_KEY = 'last_location';
const LOCATION_EXPIRY_MS = 5 * 60 * 1000; // 5 分钟缓存

/**
 * 获取当前位置，带缓存与错误处理
 * @param {boolean} forceRefresh - 是否强制刷新，忽略缓存
 * @returns {Promise<{latitude: number, longitude: number, accuracy?: number}>}
 */
function getCurrentLocation(forceRefresh = false) {
  return new Promise((resolve, reject) => {
    // 1. 检查缓存
    if (!forceRefresh) {
      const cached = wx.getStorageSync(LOCATION_STORAGE_KEY);
      if (cached && Date.now() - cached.timestamp < LOCATION_EXPIRY_MS) {
        console.log('[Location] 使用缓存位置:', cached.latitude, cached.longitude);
        resolve({
          latitude: cached.latitude,
          longitude: cached.longitude,
          accuracy: cached.accuracy,
        });
        return;
      }
    }

    // 2. 获取实时位置
    wx.getLocation({
      type: 'gcj02', // 国测局坐标，腾讯地图兼容
      isHighAccuracy: true,
      highAccuracyExpireTime: 5000,
      success: (res) => {
        const location = {
          latitude: res.latitude,
          longitude: res.longitude,
          accuracy: res.accuracy,
        };
        // 写入缓存
        wx.setStorageSync(LOCATION_STORAGE_KEY, {
          ...location,
          timestamp: Date.now(),
        });
        console.log('[Location] 定位成功:', location);
        resolve(location);
      },
      fail: (err) => {
        console.error('[Location] 定位失败:', err);
        handleLocationError(err, resolve, reject);
      },
    });
  });
}

/**
 * 处理定位失败后的降级逻辑
 */
function handleLocationError(err, resolve, reject) {
  // 尝试使用过期缓存
  const cached = wx.getStorageSync(LOCATION_STORAGE_KEY);
  if (cached) {
    console.warn('[Location] 降级使用过期缓存');
    resolve({
      latitude: cached.latitude,
      longitude: cached.longitude,
      accuracy: cached.accuracy,
      stale: true,
    });
    return;
  }

  // 如果用户拒绝授权，提示引导开启
  if (err.errCode === 2 || err.errMsg.includes('auth deny') || err.errMsg.includes('authorize')) {
    wx.showModal({
      title: '需要位置权限',
      content: '为了搜索附近的美食，请允许获取你的位置信息',
      confirmText: '去开启',
      success: (modalRes) => {
        if (modalRes.confirm) {
          wx.openSetting({
            success: (settingRes) => {
              if (settingRes.authSetting['scope.userLocation']) {
                // 用户已开启，递归重试一次
                getCurrentLocation(true).then(resolve).catch(reject);
              } else {
                reject(new Error('用户拒绝授权位置信息'));
              }
            },
          });
        } else {
          reject(new Error('用户拒绝授权位置信息'));
        }
      },
    });
    return;
  }

  reject(err);
}

/**
 * 手动选择位置（备用入口）
 * @returns {Promise<{latitude: number, longitude: number, name: string, address: string}>}
 */
function chooseLocation() {
  return new Promise((resolve, reject) => {
    wx.chooseLocation({
      success: resolve,
      fail: reject,
    });
  });
}

/**
 * 计算两点之间的距离（米）
 * 使用 Haversine 公式
 */
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // 地球半径（米）
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function toRad(value) {
  return (value * Math.PI) / 180;
}

module.exports = {
  getCurrentLocation,
  chooseLocation,
  calculateDistance,
};
