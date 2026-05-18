# 我丢（hurlAnything）

微信小程序：**2D 回合制投掷对战**（参考 Q 宠大乐斗节奏）。当前版本为**单机 Demo**：数据与进度保存在本机，无需后端或数据库。

## 功能概览

| 模块 | 说明 |
|------|------|
| 首页 | 选性别 / 星座创建角色 |
| 大厅 | 闯关、收藏、本地「1v1」（实际为 AI 对手） |
| 对战 | 回合制攻防、武器特效、Canvas 粒子 |
| 收藏 / UGC | 武器图鉴；UGC 支持本地上传（云端绘图未接入） |

## 环境要求

- [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)（建议基础库 ≥ 3.6）
- 已注册的[微信小程序](https://mp.weixin.qq.com/)账号（测试号亦可）

**不需要**：Node 服务、MongoDB、MySQL、云开发（当前代码未调用 `wx.request`）。

## 快速开始

1. 克隆本仓库：

   ```bash
   git clone git@github.com:java-yangjun/hurlAnything.git
   cd hurlAnything
   ```

2. **替换 AppID**（必做，否则只能在你自己的小程序下开发）  
   编辑以下两处，将 `appid` 改为你自己的：

   - 根目录 `project.config.json`
   - `miniprogram/project.config.json`

3. 用微信开发者工具 **打开仓库根目录**（不是只打开 `miniprogram/` 子文件夹）。  
   根配置中 `miniprogramRoot` 已指向 `miniprogram/`。

4. 编译运行：首页登录 → 选角 → 大厅 → 进入对战。

## 目录结构

```
hurlAnything/
├── project.config.json    # 微信工程入口（含 miniprogramRoot）
├── miniprogram/
│   ├── app.js / app.json
│   ├── pages/             # index / lobby / battle / collection / ugc
│   ├── utils/game-data.js # 武器、星座、段位等静态数据
│   └── images/            # 立绘、武器、战斗背景（须随仓库提交）
├── docs/                  # 产品与设计文档（部分大目录已在 .gitignore）
├── scripts/               # 立绘批处理等维护脚本（可选）
├── PRD.md
└── PROJECT.md
```

## 数据存储说明

- 金币、段位、关卡、自定义投掷物：`wx.setStorageSync`（用户设备本地）
- `app.js` 中历史遗留的 `getDb()` 已移除，**无 MongoDB 依赖**

## 已知限制（Demo）

- **UGC AI 出图**：演示弹窗，需自行对接服务端绘图 API
- **真人对战**：未实现 WebSocket / 匹配服，1v1 为本地 AI
- **登录**：使用 `wx.getUserProfile`，上架前请按微信最新规范评估是否需改为头像昵称填写组件
- **合规上架**：隐私政策、AI 生成内容声明等见 `PROJECT.md` 待办

## 维护脚本（可选）

`scripts/` 下为批量生成/校验星座立绘的 Python 脚本，仅维护资源时使用，玩游戏不必运行。

## License

如无另行说明，代码与美术资源仅供学习与演示；商用请联系作者。
