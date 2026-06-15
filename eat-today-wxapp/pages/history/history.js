/**
 * 历史记录页
 */

const Storage = require('../../utils/storage');

Page({
  data: {
    history: [],
  },

  onShow() {
    this.loadHistory();
  },

  loadHistory() {
    const history = Storage.getHistory();
    // 给历史记录补充 category（旧数据可能缺失）
    const normalized = history.map((h) => ({
      ...h,
      category: h.category || '其他',
      poiId: h.poiId || h.name,
    }));
    this.setData({ history: normalized });
  },

  onClear() {
    wx.showModal({
      title: '清空历史',
      content: '确定要删除所有历史记录吗？',
      confirmColor: '#ff6b6b',
      success: (res) => {
        if (res.confirm) {
          Storage.clearHistory();
          this.setData({ history: [] });
          wx.showToast({ title: '已清空', icon: 'success' });
        }
      },
    });
  },
});
