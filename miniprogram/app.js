// 我丢 - 小程序入口
const {
  resolveLoadoutFromIds,
  defaultLoadoutIds,
  defaultOwnedIds,
  rankLabelFromScore
} = require('./utils/game-data.js');

const STORAGE = {
  gold: 'wodiu_gold',
  loadoutIds: 'wodiu_loadout_ids',
  rankScore: 'wodiu_rank_score',
  winCount: 'wodiu_win_count',
  loseCount: 'wodiu_lose_count',
  chapterLevel: 'wodiu_chapter_level',
  customThrowables: 'wodiu_custom_throwables'
};

App({
  globalData: {
    userInfo: null,
    openid: null,
    currentCharacter: null,
    inventory: [],
    loadout: null,
    loadoutIds: null,
    gold: 500,
    diamond: 0,
    exp: 0,
    rankScore: 1000,
    winCount: 0,
    loseCount: 0,
    chapterLevel: 1,
    customThrowables: [],
    wsConnected: false,
    zodiacPkgReady: false,
    theme: {
      primary: '#FF6B35',
      bg: '#FFD93D',
      success: '#6BCB77',
      danger: '#FF4757',
      info: '#4ECDC4',
      dark: '#4A4A4A',
      light: '#F5F5F5'
    }
  },

  onLaunch() {
    this.hydrateFromStorage();
    this._preloadZodiacPackage();
    console.log('[我丢] 小游戏启动');
    wx.checkSession({
      success: () => this.autoLogin(),
      fail: () => this.wxLogin()
    });
  },

  hydrateFromStorage() {
    try {
      let gold = wx.getStorageSync(STORAGE.gold);
      if (gold === '' || gold === undefined || gold === null) gold = 500;
      this.globalData.gold = Number(gold) || 500;

      let rankScore = wx.getStorageSync(STORAGE.rankScore);
      if (rankScore === '' || rankScore === undefined || rankScore === null) rankScore = 1000;
      this.globalData.rankScore = Number(rankScore) || 1000;

      this.globalData.winCount = Number(wx.getStorageSync(STORAGE.winCount)) || 0;
      this.globalData.loseCount = Number(wx.getStorageSync(STORAGE.loseCount)) || 0;

      let chLv = wx.getStorageSync(STORAGE.chapterLevel);
      if (chLv === '' || chLv === undefined || chLv === null) chLv = 1;
      this.globalData.chapterLevel = Math.min(20, Math.max(1, Number(chLv) || 1));

      const custom = wx.getStorageSync(STORAGE.customThrowables);
      this.globalData.customThrowables = Array.isArray(custom) ? custom : [];

      const ch = wx.getStorageSync('currentCharacter');
      if (ch && typeof ch === 'object') {
        this.globalData.currentCharacter = ch;
      }

      const ids = wx.getStorageSync(STORAGE.loadoutIds);
      this.globalData.loadoutIds =
        Array.isArray(ids) && ids.length === 5 ? ids : defaultLoadoutIds();
      this.globalData.loadout = resolveLoadoutFromIds(
        this.globalData.loadoutIds,
        this.globalData.customThrowables
      );
    } catch (e) {
      console.warn('[我丢] hydrateFromStorage', e);
    }
  },

  persistEconomy() {
    try {
      wx.setStorageSync(STORAGE.gold, this.globalData.gold);
      wx.setStorageSync(STORAGE.rankScore, this.globalData.rankScore);
      wx.setStorageSync(STORAGE.winCount, this.globalData.winCount);
      wx.setStorageSync(STORAGE.loseCount, this.globalData.loseCount);
      wx.setStorageSync(STORAGE.chapterLevel, this.globalData.chapterLevel);
    } catch (e) {}
  },

  persistLoadout() {
    try {
      wx.setStorageSync(STORAGE.loadoutIds, this.globalData.loadoutIds || defaultLoadoutIds());
      this.globalData.loadout = resolveLoadoutFromIds(
        this.globalData.loadoutIds,
        this.globalData.customThrowables
      );
    } catch (e) {}
  },

  persistCustomThrowables() {
    try {
      wx.setStorageSync(STORAGE.customThrowables, this.globalData.customThrowables || []);
      this.globalData.loadout = resolveLoadoutFromIds(
        this.globalData.loadoutIds,
        this.globalData.customThrowables
      );
    } catch (e) {}
  },

  rankLabel() {
    return rankLabelFromScore(this.globalData.rankScore);
  },

  wxLogin() {
    wx.login({
      success: res => {
        console.log('[我丢] wx.login code:', res.code);
        this.globalData.openid = res.code;
      }
    });
  },

  autoLogin() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.globalData.userInfo = userInfo;
      this.globalData.currentCharacter = wx.getStorageSync('currentCharacter');
    }
    this.hydrateFromStorage();
  },

  /** 预下载星座立绘分包，避免选角/对战图裂 */
  _preloadZodiacPackage() {
    if (this.globalData.zodiacPkgReady) return;
    wx.loadSubpackage({
      name: 'zodiac',
      success: () => {
        this.globalData.zodiacPkgReady = true;
        console.log('[我丢] 星座资源分包已就绪');
      },
      fail: (err) => {
        console.warn('[我丢] 星座分包加载失败', err);
      }
    });
  }
});
