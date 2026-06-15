/**
 * 推荐算法模块
 * 负责从候选商家中筛选、排序、抽取推荐结果
 */

const Storage = require('./storage');

/**
 * 主入口：从候选商家中抽取 4 个推荐
 * @param {Array} candidates - 候选商家列表
 * @param {Object} options
 * @param {string} [options.mode='smart'] - 'smart' | 'random' | 'surprise'
 * @param {Object} [options.preferences] - 用户偏好
 * @returns {Array} 长度为 4 的推荐列表
 */
function pickFour(candidates, options = {}) {
  const { mode = 'smart', preferences = Storage.getPreferences() } = options;
  const history = Storage.getHistory();
  const blacklist = Storage.getBlacklist();

  // 1. 过滤黑名单与偏好
  let filtered = candidates.filter((r) => {
    if (blacklist.includes(r.poiId)) return false;
    if (preferences.excludedCategories.includes(r.category)) return false;
    if (r.distance > preferences.maxDistance) return false;
    if (preferences.budgetRange && r.pricePerPerson) {
      const [min, max] = preferences.budgetRange;
      if (r.pricePerPerson < min || r.pricePerPerson > max) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    // 如果过滤后为空，降级为不过滤预算/距离，只保留黑名单
    filtered = candidates.filter((r) => !blacklist.includes(r.poiId));
  }

  if (filtered.length === 0) {
    return []; // 实在没有数据
  }

  // 2. 按模式排序/打分
  let scored;
  if (mode === 'random') {
    scored = filtered.map((r) => ({ ...r, _score: Math.random() }));
  } else {
    scored = filtered.map((r) => ({
      ...r,
      _score: calculateScore(r, history, preferences, mode),
    }));
  }

  // 3. 按分数降序排列
  scored.sort((a, b) => b._score - a._score);

  // 4. 抽取 4 个：前 N 个中做加权随机（避免每次都一模一样）
  const poolSize = Math.min(scored.length, 12); // 从前 12 个里抽
  const pool = scored.slice(0, poolSize);
  return weightedSample(pool, 4);
}

/**
 * 计算单个商家的推荐分数
 */
function calculateScore(restaurant, history, preferences, mode) {
  let score = 0;

  // 1. 基础分：距离（越近越好）+ 评分
  const distanceScore = Math.max(0, 5000 - restaurant.distance) / 5000; // 0~1
  score += distanceScore * 30;
  score += (restaurant.rating || 3.5) * 5;

  // 2. 记忆权重：同品类历史选择的时间衰减加分
  const categoryLogs = history.filter(
    (h) => h.category === restaurant.category
  );
  const now = Date.now();
  const recencyBoost = categoryLogs.reduce((sum, log) => {
    const daysAgo = (now - log.selectedAt) / (1000 * 60 * 60 * 24);
    return sum + Math.exp(-daysAgo / 7); // 7 天半衰期
  }, 0);
  score += recencyBoost * 8;

  // 3. 品类去重惩罚（昨天吃了同类则降权）
  const yesterdayMs = now - 24 * 60 * 60 * 1000;
  const yesterdayLog = history.find(
    (h) => h.selectedAt > yesterdayMs && h.category === restaurant.category
  );
  if (yesterdayLog) {
    score -= 15;
  }

  // 4. 偏好匹配
  if (matchesPreferences(restaurant, preferences)) {
    score += 10;
  }

  // 5. Surprise 模式：刻意降低高频品类权重
  if (mode === 'surprise') {
    const total = history.length || 1;
    const categoryRatio = categoryLogs.length / total;
    score -= categoryRatio * 25;
  }

  // 6. 加一点随机扰动，避免结果太死板
  score += Math.random() * 5;

  return score;
}

/**
 * 检查商家是否匹配用户偏好
 */
function matchesPreferences(restaurant, preferences) {
  // 辣度：商家标签含"辣"但用户不吃辣
  if (preferences.spicyLevel === 0 && restaurant.tags && restaurant.tags.includes('辣')) {
    return false;
  }
  // 饮食禁忌（简单字符串匹配，可扩展）
  if (preferences.dietRestrictions && preferences.dietRestrictions.length > 0) {
    // 如果商家分类命中禁忌，不匹配
    // 实际中需要更精细的标签体系
  }
  return true;
}

/**
 * 从候选池中进行加权随机抽样（不放回）
 * @param {Array} pool - 每个元素需有 _score
 * @param {number} count - 抽取数量
 */
function weightedSample(pool, count) {
  if (pool.length <= count) {
    return pool.map((r) => {
      const { _score, ...rest } = r;
      return rest;
    });
  }

  const temp = [...pool];
  const result = [];

  for (let i = 0; i < count; i++) {
    const totalWeight = temp.reduce((sum, item) => sum + Math.max(0.1, item._score), 0);
    let random = Math.random() * totalWeight;

    for (let j = 0; j < temp.length; j++) {
      random -= Math.max(0.1, temp[j]._score);
      if (random <= 0) {
        const [picked] = temp.splice(j, 1);
        const { _score, ...rest } = picked;
        result.push(rest);
        break;
      }
    }
  }

  return result;
}

/**
 * 冷启动：当历史为空时，按距离+评分排序后直接取前 4
 */
function coldStartPick(candidates, preferences) {
  const blacklist = Storage.getBlacklist();
  const maxDistance = preferences.maxDistance || 2000;

  // 第一轮：按距离和黑名单过滤
  let filtered = candidates.filter(
    (r) => !blacklist.includes(r.poiId) && r.distance <= maxDistance
  );

  // 降级：如果过滤后为空，忽略距离限制，只保留黑名单过滤
  if (filtered.length === 0) {
    filtered = candidates.filter((r) => !blacklist.includes(r.poiId));
  }

  // 兜底：如果还是为空，返回原始候选的前 4 个
  if (filtered.length === 0) {
    return candidates.slice(0, 4);
  }

  filtered.sort((a, b) => {
    const scoreA = (5 - a.distance / 1000) + (a.rating || 0);
    const scoreB = (5 - b.distance / 1000) + (b.rating || 0);
    return scoreB - scoreA;
  });

  return filtered.slice(0, 4);
}

module.exports = {
  pickFour,
  coldStartPick,
  calculateScore,
};
