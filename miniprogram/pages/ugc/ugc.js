// UGC 创作页（本地入库，无云端审核）
const app = getApp();

Page({
  data: {
    name: '',
    desc: '',
    imageUrl: '',
    isUploading: false
  },

  onNameInput(e) {
    this.setData({ name: e.detail.value });
  },

  onDescInput(e) {
    this.setData({ desc: e.detail.value });
  },

  generateImage() {
    if (!this.data.desc) {
      wx.showToast({ title: '先输入外观描述', icon: 'none' });
      return;
    }
    this.setData({ isUploading: true });
    wx.showLoading({ title: '准备中...' });
    setTimeout(() => {
      wx.hideLoading();
      this.setData({ isUploading: false });
      wx.showModal({
        title: '演示模式',
        content:
          '未接入云端绘图接口。你可使用「本地上传」添加预览图；也可直接点「提交审核」生成仅本地的投掷物（对战中以画板图标展示）。',
        showCancel: false
      });
    }, 400);
  },

  uploadImage() {
    const pick = paths => {
      const p = paths && paths[0];
      if (p) this.setData({ imageUrl: p });
    };
    if (wx.chooseMedia) {
      wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        success: res => {
          const f = res.tempFiles && res.tempFiles[0];
          pick(f && f.tempFilePath ? [f.tempFilePath] : []);
        },
        fail: () => {
          wx.chooseImage({
            count: 1,
            sourceType: ['album', 'camera'],
            success: r => pick(r.tempFilePaths)
          });
        }
      });
    } else {
      wx.chooseImage({
        count: 1,
        sourceType: ['album', 'camera'],
        success: r => pick(r.tempFilePaths)
      });
    }
  },

  submitReview() {
    if (!this.data.name || !this.data.desc) {
      wx.showToast({ title: '请填写名称与描述', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '入库中...' });
    const label = this.data.name.trim().slice(0, 12);
    const desc = this.data.desc.trim().slice(0, 120);
    const damage = 8 + Math.floor(Math.random() * 9);
    const item = {
      id: `ugc_${Date.now()}`,
      name: '🎨',
      label,
      damage,
      flightKind: 'straight',
      type: 'UGC',
      desc,
      imageUrl: this.data.imageUrl || ''
    };
    const list = Array.isArray(app.globalData.customThrowables) ? app.globalData.customThrowables : [];
    app.globalData.customThrowables = [...list, item];
    if (typeof app.persistCustomThrowables === 'function') app.persistCustomThrowables();
    setTimeout(() => {
      wx.hideLoading();
      wx.showToast({ title: '已加入背包', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 800);
    }, 400);
  }
});
