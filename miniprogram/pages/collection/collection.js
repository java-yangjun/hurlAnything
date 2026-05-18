// 投掷物收藏 + 出战配置（本地持久化）
const app = getApp();
const {
  getFullCatalog,
  defaultOwnedIds,
  defaultLoadoutIds,
  resolveLoadoutFromIds
} = require('../../utils/game-data.js');

Page({
  data: {
    catalog: [],
    ownedIds: [],
    loadoutIds: [],
    loadoutPreview: [],
    filter: 'all'
  },

  onShow() {
    this.refreshList();
  },

  refreshList() {
    const custom = app.globalData.customThrowables || [];
    const catalog = getFullCatalog(custom);
    const ownedIds = defaultOwnedIds(custom);
    let loadoutIds = app.globalData.loadoutIds;
    if (!Array.isArray(loadoutIds) || loadoutIds.length !== 5) {
      loadoutIds = defaultLoadoutIds();
      app.globalData.loadoutIds = loadoutIds;
      app.persistLoadout();
    }
    loadoutIds = loadoutIds.map((id, idx) => id || defaultLoadoutIds()[idx]);
    if (JSON.stringify(loadoutIds) !== JSON.stringify(app.globalData.loadoutIds)) {
      app.globalData.loadoutIds = loadoutIds;
      app.persistLoadout();
    }
    const loadoutPreview = resolveLoadoutFromIds(loadoutIds, custom);
    this.setData({ catalog, ownedIds, loadoutIds, loadoutPreview });
  },

  filterItems(e) {
    this.setData({ filter: e.currentTarget.dataset.type });
  },

  isOwned(id) {
    return this.data.ownedIds.indexOf(id) >= 0;
  },

  /** 将道具加入出战槽（未满则追加，已满则替换第 5 格） */
  addToLoadout(e) {
    const id = e.currentTarget.dataset.id;
    if (!this.isOwned(id)) {
      wx.showToast({ title: '未拥有该投掷物', icon: 'none' });
      return;
    }
    let slots = this._normalizeSlots();
    if (slots.indexOf(id) >= 0) {
      wx.showToast({ title: '已在出战栏', icon: 'none' });
      return;
    }
    const empty = slots.indexOf('');
    if (empty >= 0) slots[empty] = id;
    else {
      slots[4] = id;
      wx.showToast({ title: '已满，已替换第5格', icon: 'none' });
    }
    app.globalData.loadoutIds = slots;
    app.persistLoadout();
    this.refreshList();
  },

  removeSlot(e) {
    const i = Number(e.currentTarget.dataset.i);
    let slots = this._normalizeSlots();
    const def = defaultLoadoutIds();
    slots[i] = def[i];
    app.globalData.loadoutIds = slots;
    app.persistLoadout();
    this.refreshList();
  },

  _normalizeSlots() {
    let s = (this.data.loadoutIds || []).slice();
    const def = defaultLoadoutIds();
    if (!Array.isArray(s) || s.length !== 5) return def.slice();
    return s.map((id, idx) => id || def[idx]);
  },

  resetLoadout() {
    const ids = defaultLoadoutIds();
    app.globalData.loadoutIds = ids;
    app.persistLoadout();
    this.refreshList();
    wx.showToast({ title: '已恢复默认出战', icon: 'success' });
  },

  saveAndBack() {
    let slots = this._normalizeSlots();
    app.globalData.loadoutIds = slots;
    app.persistLoadout();
    wx.showToast({ title: '已保存', icon: 'success' });
    setTimeout(() => wx.navigateBack(), 400);
  },

  _fillDefaults() {
    const def = defaultLoadoutIds();
    app.globalData.loadoutIds = def.slice();
    app.persistLoadout();
    this.refreshList();
  },

  goUGCCreate() {
    wx.navigateTo({ url: '/pages/ugc/ugc' });
  }
});
