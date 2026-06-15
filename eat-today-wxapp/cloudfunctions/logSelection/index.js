/**
 * 云函数：logSelection
 * 将用户选择记录写入云数据库，用于跨设备同步和长期统计
 *
 * 入参：
 *   - poiId       {string}
 *   - name        {string}
 *   - category    {string}
 *   - latitude    {number}
 *   - longitude   {number}
 *   - distance    {number}
 *   - mealType    {string}  breakfast | lunch | dinner | midnight
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { poiId, name, category, latitude, longitude, distance, mealType } = event;

  if (!OPENID) {
    return { code: 401, message: '未获取到用户身份' };
  }

  if (!poiId || !name) {
    return { code: 400, message: '缺少必要参数' };
  }

  try {
    const record = {
      _openid: OPENID,
      poiId,
      name,
      category: category || '其他',
      latitude: latitude || 0,
      longitude: longitude || 0,
      distance: distance || 0,
      mealType: mealType || inferMealType(),
      selectedAt: db.serverDate(),
      createdAt: new Date(),
    };

    await db.collection('selection_logs').add({ data: record });

    return { code: 0, message: '记录成功' };
  } catch (err) {
    console.error('[logSelection] 异常:', err);
    return { code: 500, message: err.message || '记录失败' };
  }
};

function inferMealType() {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'midnight';
}
