/**
 * 商家卡片组件
 * 可复用于首页、结果页、历史页
 */

Component({
  options: {
    addGlobalClass: true,
  },

  properties: {
    restaurant: {
      type: Object,
      value: {},
    },
    selected: {
      type: Boolean,
      value: false,
    },
    mini: {
      type: Boolean,
      value: false,
    },
  },

  methods: {
    onTap() {
      this.triggerEvent('tap', { restaurant: this.data.restaurant });
    },

    formatDistance(meters) {
      if (meters < 1000) {
        return `${meters}m`;
      }
      return `${(meters / 1000).toFixed(1)}km`;
    },
  },
});
