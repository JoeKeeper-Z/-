/**
 * 结果页逻辑
 * 展示 4 选 1 推荐，处理选择、重新随机、历史记录
 */

const Storage = require('../../utils/storage');
const API = require('../../utils/api');
const Recommend = require('../../utils/recommend');
const Location = require('../../utils/location');

Page({
  data: {
    picks: [],
    allCandidates: [],
    selectedIndex: -1,
    confirmed: false,
    confirmedItem: null,
    mode: 'smart',
  },

  onLoad(options) {
    const app = getApp();
    // 双重保险：先从 globalData 读，没有再读本地 Storage 兜底
    const picks = app.globalData._tempPicks || wx.getStorageSync('_temp_result_picks') || [];
    const mode = options.mode || 'smart';

    this.setData({
      picks,
      mode,
    });

    // 保留原始候选集，用于重新随机
    // 注意：allCandidates 在 MVP 阶段仅保留当前 picks，Phase 2 可扩展为完整候选池
    this.allCandidates = picks;

    // 清空临时数据
    app.globalData._tempPicks = null;
  },

  /** 选中某张卡片 */
  onSelectCard(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({ selectedIndex: index });
  },

  /** 确认选择 */
  async onConfirm() {
    const { picks, selectedIndex } = this.data;
    if (selectedIndex < 0) return;

    const item = picks[selectedIndex];

    // 1. 本地记录历史
    Storage.addHistory({
      poiId: item.poiId,
      name: item.name,
      category: item.category,
      latitude: item.latitude,
      longitude: item.longitude,
      distance: item.distance,
    });

    // 2. 云端记录（异步，不阻塞）
    API.logSelection({
      poiId: item.poiId,
      name: item.name,
      category: item.category,
      latitude: item.latitude,
      longitude: item.longitude,
      distance: item.distance,
    }).catch(() => {
      // 静默失败，本地已兜底
    });

    // 3. 展示恭喜界面
    this.setData({
      confirmed: true,
      confirmedItem: item,
    });

    // 4. 轻微震动反馈（若支持）
    if (wx.vibrateShort) {
      wx.vibrateShort({ type: 'medium' });
    }
  },

  /** 重新随机 */
  onReroll() {
    const app = getApp();
    const cached = Storage.getCachedRestaurants();

    if (!cached || cached.length === 0) {
      wx.showToast({ title: '没有更多候选了，返回首页重搜', icon: 'none' });
      return;
    }

    const preferences = Storage.getPreferences();
    const history = Storage.getHistory();
    const { mode } = this.data;

    let newPicks;
    if (mode === 'smart' && history.length > 0) {
      newPicks = Recommend.pickFour(cached, { mode, preferences });
    } else if (mode === 'surprise' && history.length > 0) {
      newPicks = Recommend.pickFour(cached, { mode: 'surprise', preferences });
    } else {
      newPicks = Recommend.coldStartPick(cached, preferences);
    }

    if (newPicks.length === 0) {
      wx.showToast({ title: '没有符合条件的商家', icon: 'none' });
      return;
    }

    this.setData({
      picks: newPicks,
      selectedIndex: -1,
      confirmed: false,
    });

    wx.showToast({ title: '已重新抽取', icon: 'none' });
  },

  /** 打开地图导航 */
  onOpenMap() {
    const { confirmedItem } = this.data;
    if (!confirmedItem) return;

    wx.openLocation({
      latitude: confirmedItem.latitude,
      longitude: confirmedItem.longitude,
      name: confirmedItem.name,
      address: confirmedItem.address || '',
      scale: 16,
    });
  },

  /** 分享给朋友 */
  onShare() {
    // MVP 阶段简单分享，Phase 2 可扩展为带图片的分享
    wx.showShareMenu({ withShareTicket: true });
  },

  onShareAppMessage() {
    const { confirmedItem } = this.data;
    if (confirmedItem) {
      return {
        title: `今天吃「${confirmedItem.name}」怎么样？`,
        path: '/pages/index/index',
        imageUrl: '', // 可生成分享图
      };
    }
    return {
      title: '今天吃什么？让命运来决定 🎲',
      path: '/pages/index/index',
    };
  },

  /** 返回首页 */
  onBack() {
    wx.navigateBack({ delta: 1 });
  },
});
