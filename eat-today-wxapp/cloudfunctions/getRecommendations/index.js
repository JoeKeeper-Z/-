/**
 * 云函数：getRecommendations
 * 服务端智能推荐（Phase 2 扩展用）
 * 当前版本仅返回用户的历史统计，供前端权重计算参考
 *
 * 入参：
 *   - limit {number} 返回最近 N 条历史，默认 50
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { limit = 50 } = event;

  if (!OPENID) {
    return { code: 401, message: '未获取到用户身份', data: null };
  }

  try {
    const { data } = await db
      .collection('selection_logs')
      .where({ _openid: OPENID })
      .orderBy('selectedAt', 'desc')
      .limit(limit)
      .get();

    return { code: 0, message: 'ok', data };
  } catch (err) {
    console.error('[getRecommendations] 异常:', err);
    return { code: 500, message: err.message, data: null };
  }
};
