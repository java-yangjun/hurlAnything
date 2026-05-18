// 游戏大厅 - 匹配/闯关/收藏入口
const app = getApp();
const { portraitUrlForZodiac, zodiacAssetKeyFromCharacter, rankLabelFromScore } = require('../../utils/game-data.js');

Page({
  data: {
    character: null,
    portraitUrl: '',
    gold: 0,
    rankLabel: '青铜',
    rankScore: 1000,
    wins: 0,
    losses: 0,
    chapterLevel: 1,
    mode: null
  },

  onShow() {
    const ch = app.globalData.currentCharacter;
    let portraitUrl = '';
    if (ch) {
      const key = zodiacAssetKeyFromCharacter(ch);
      const g = ch.gender === 'male' ? 'male' : 'female';
      portraitUrl = portraitUrlForZodiac(g, key);
    }
    this.setData({
      character: ch,
      portraitUrl,
      gold: app.globalData.gold || 0,
      rankLabel: rankLabelFromScore(app.globalData.rankScore),
      rankScore: app.globalData.rankScore || 1000,
      wins: app.globalData.winCount || 0,
      losses: app.globalData.loseCount || 0,
      chapterLevel: app.globalData.chapterLevel || 1
    });
  },

  startMatch() {
    wx.showModal({
      title: '1v1 对战',
      content: '当前为本地演练：随机星座对手与立绘，规则与人机相同。后续版本将接入真人匹配与服务器同步。',
      confirmText: '开始',
      cancelText: '取消',
      success: res => {
        if (!res.confirm) return;
        wx.navigateTo({ url: '/pages/battle/battle?mode=pvp' });
      }
    });
  },

  /** 双方使用当前角色立绘与关键帧，便于在微信开发者工具里验收动画资源 */
  startMirror() {
    wx.navigateTo({ url: '/pages/battle/battle?mode=pvp&mirror=1' });
  },

  startAI() {
    wx.navigateTo({ url: '/pages/battle/battle?mode=pve' });
  },

  startChapter() {
    wx.navigateTo({ url: '/pages/battle/battle?mode=chapter' });
  },

  goCollection() {
    wx.navigateTo({ url: '/pages/collection/collection' });
  },

  goUGC() {
    wx.navigateTo({ url: '/pages/ugc/ugc' });
  },

  goIndex() {
    wx.reLaunch({ url: '/pages/index/index' });
  },

  /** 回到首页选性别/星座（保留登录态），用于换角或验收立绘 */
  goChangeCharacter() {
    wx.showModal({
      title: '切换角色',
      content: '将清除当前星座与性别选择，回到首页重新选角。微信登录信息会保留。',
      confirmText: '去选角',
      cancelText: '取消',
      success: res => {
        if (!res.confirm) return;
        try {
          wx.removeStorageSync('currentCharacter');
        } catch (e) {}
        app.globalData.currentCharacter = null;
        wx.reLaunch({ url: '/pages/index/index' });
      }
    });
  }
});
