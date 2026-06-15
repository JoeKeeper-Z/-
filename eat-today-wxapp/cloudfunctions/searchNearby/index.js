/**
 * 云函数：searchNearby
 * 调用腾讯位置服务 API 搜索周边餐饮 POI
 *
 * 入参：
 *   - latitude  {number}  纬度
 *   - longitude {number}  经度
 *   - radius    {number}  搜索半径（米），默认 2000
 *   - keyword   {string}  关键词，默认 "美食"
 *
 * 出参：
 *   - code {number}  0 成功，其他失败
 *   - data {Array}   商家列表
 *   - message {string}
 */

const cloud = require('wx-server-sdk');

// ⚠️ 替换为你申请的腾讯位置服务 Key
const LBS_KEY = 'YOUR_LBS_KEY_HERE';

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event, context) => {
  const { latitude, longitude, radius = 2000, keyword = '美食' } = event;

  if (!latitude || !longitude) {
    return { code: 400, message: '缺少经纬度参数', data: [] };
  }

  try {
    const axios = require('axios');

    // 腾讯地图周边搜索 API
    // 文档：https://lbs.qq.com/service/webService/webServiceGuide/webServiceSearch
    const url = 'https://apis.map.qq.com/ws/place/v1/search';

    const params = {
      key: LBS_KEY,
      boundary: `nearby(${latitude},${longitude},${radius},1)`,
      keyword,
      page_size: 20,
      page_index: 1,
      orderby: '_distance',
      output: 'json',
    };

    const response = await axios.get(url, { params, timeout: 8000 });
    const result = response.data;

    if (result.status !== 0) {
      console.error('[searchNearby] LBS API 错误:', result);
      return { code: 500, message: result.message || '地图服务异常', data: [] };
    }

    // 格式化数据，统一字段名
    const restaurants = (result.data || []).map((item) => {
      return {
        poiId: item.id,
        name: item.title,
        category: parseCategory(item.category),
        address: item.address,
        latitude: item.location ? item.location.lat : latitude,
        longitude: item.location ? item.location.lng : longitude,
        distance: item._distance || 0,
        tel: item.tel || '',
        // 腾讯地图免费版不含评分/价格，用默认值
        rating: item.rating ? parseFloat(item.rating) : 0,
        pricePerPerson: 0,
        isOpen: true,
        tags: [],
        source: 'tencent-lbs',
      };
    });

    // 去重（按 poiId）
    const uniqueMap = new Map();
    restaurants.forEach((r) => uniqueMap.set(r.poiId, r));
    const uniqueList = Array.from(uniqueMap.values());

    return { code: 0, message: 'ok', data: uniqueList };
  } catch (err) {
    console.error('[searchNearby] 异常:', err);
    return { code: 500, message: err.message || '服务器内部错误', data: [] };
  }
};

/**
 * 解析腾讯地图的 category 字符串为简化品类
 * 例如 "美食;中餐厅;川菜" -> "中餐"
 */
function parseCategory(categoryStr) {
  if (!categoryStr) return '其他';
  const parts = categoryStr.split(';');
  if (parts.length >= 2) {
    const mapping = {
      '中餐厅': '中餐',
      '西餐厅': '西餐',
      '快餐厅': '快餐',
      '日本料理': '日料',
      '韩国料理': '韩料',
      '火锅店': '火锅',
      '烧烤店': '烧烤',
      '小吃快餐店': '小吃',
      '面包甜点店': '甜品',
      '饮品店': '饮品',
    };
    return mapping[parts[1]] || parts[1];
  }
  return parts[0] || '其他';
}
