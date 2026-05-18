// 首页 - 登录 & 选择角色
const app = getApp();

Page({
  data: {
    isLoggedIn: false,
    step: 'welcome', // welcome | choose_gender | choose_zodiac | done
    gender: null,
    zodiac: null,
    zodiacs: [
      { name: '白羊座', assetKey: 'aries', icon: '♈', color: '#FF4757', skill: '热血冲锋', tagline: '火爆小恶魔', nickMale: '白白桑内', nickFemale: '羊羊桑内' },
      { name: '金牛座', assetKey: 'taurus', icon: '♉', color: '#8B4513', skill: '坚韧防御', tagline: '闷坏财迷', nickMale: '金金桑内', nickFemale: '牛牛桑内' },
      { name: '双子座', assetKey: 'gemini', icon: '♊', color: '#9B59B6', skill: '双重打击', tagline: '狡黠机灵鬼', nickMale: '双双桑内', nickFemale: '子子桑内' },
      { name: '巨蟹座', assetKey: 'cancer', icon: '♋', color: '#00CED1', skill: '铁壳防御', tagline: '软萌腹黑', nickMale: '蟹蟹桑内', nickFemale: '居居桑内' },
      { name: '狮子座', assetKey: 'leo', icon: '♌', color: '#FFD700', skill: '王者威压', tagline: '傲娇霸道', nickMale: '狮狮桑内', nickFemale: '崽崽桑内' },
      { name: '处女座', assetKey: 'virgo', icon: '♍', color: '#FFB6C1', skill: '完美命中', tagline: '毒舌挑剔精', nickMale: '处处桑内', nickFemale: '女女桑内' },
      { name: '天秤座', assetKey: 'libra', icon: '♎', color: '#4169E1', skill: '平衡术', tagline: '海王茶系', nickMale: '秤秤桑内', nickFemale: '平平桑内' },
      { name: '天蝎座', assetKey: 'scorpio', icon: '♏', color: '#2F4F4F', skill: '毒刺', tagline: '腹黑病娇', nickMale: '蝎蝎桑内', nickFemale: '天天桑内' },
      { name: '射手座', assetKey: 'sagittarius', icon: '♐', color: '#FF8C00', skill: '精准射击', tagline: '浪荡小坏蛋', nickMale: '射射桑内', nickFemale: '手手桑内' },
      { name: '摩羯座', assetKey: 'capricorn', icon: '♑', color: '#708090', skill: '稳扎稳打', tagline: '隐忍心机怪', nickMale: '摩摩桑内', nickFemale: '羯羯桑内' },
      { name: '水瓶座', assetKey: 'aquarius', icon: '♒', color: '#00FA9A', skill: '水花四溅', tagline: '疯批脑洞', nickMale: '瓶瓶桑内', nickFemale: '水水桑内' },
      { name: '双鱼座', assetKey: 'pisces', icon: '♓', color: '#DA70D6', skill: '梦幻闪避', tagline: '白切黑戏精', nickMale: '鱼鱼桑内', nickFemale: '漓漓桑内' }
    ]
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    const ch = wx.getStorageSync('currentCharacter');
    if (userInfo && ch) {
      app.globalData.currentCharacter = ch;
      this.setData({ isLoggedIn: true, step: 'done', zodiac: ch });
    } else if (userInfo) {
      this.setData({ isLoggedIn: true, step: 'choose_gender' });
    }
  },

  // 微信登录
  handleLogin() {
    wx.getUserProfile({
      desc: '用于创建游戏角色',
      success: res => {
        const userInfo = res.userInfo;
        wx.setStorageSync('userInfo', userInfo);
        app.globalData.userInfo = userInfo;
        this.setData({ isLoggedIn: true, step: 'choose_gender' });
      }
    });
  },

  // 选择性别
  chooseGender(e) {
    this.setData({ gender: e.currentTarget.dataset.gender, step: 'choose_zodiac' });
  },

  // 选择星座
  chooseZodiac(e) {
    const base = this.data.zodiacs[e.currentTarget.dataset.index];
    const gender = this.data.gender;
    const displayNick = gender === 'male' ? base.nickMale : base.nickFemale;
    const zodiac = {
      name: base.name,
      assetKey: base.assetKey,
      icon: base.icon,
      color: base.color,
      skill: base.skill,
      tagline: base.tagline,
      nickMale: base.nickMale,
      nickFemale: base.nickFemale,
      gender,
      displayNick
    };
    wx.setStorageSync('currentCharacter', zodiac);
    app.globalData.currentCharacter = zodiac;
    this.setData({ zodiac, step: 'done' });
  },

  // 进入游戏大厅
  enterLobby() {
    wx.reLaunch({ url: '/pages/lobby/lobby' });
  },

  /** 清除已保存角色，回到性别 → 星座流程（保留微信用户信息，无需重新点登录） */
  resetCharacter() {
    wx.removeStorageSync('currentCharacter');
    app.globalData.currentCharacter = null;
    this.setData({
      step: 'choose_gender',
      gender: null,
      zodiac: null
    });
  }
});
