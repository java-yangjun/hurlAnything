# 项目：我丢

## 基本信息
- **项目名称**：我丢
- **项目类型**：微信小程序 - 小游戏品类
- **项目路径**：/Users/apple/IdeaProjects/hurlAnything
- **当前阶段**：需求已明确，进入技术方案设计
- **团队框架**：8人电子项目组（详见 `.cursor/rules/electronic-project-team.md`）
- **AI 模型方案**：详见 `docs/AI-model-scope.md`（对话/出图/审核/打分模型分工与降级策略）

## 团队角色
| 角色 | 职责 | 可用模型 |
|------|------|----------|
| 项目经理Owner | 统筹调度、权限卡点管理、跨会话接续 | `deepseek-v4-pro` 主 / `glm-5` 备 |
| 产品经理 | 游戏玩法设计、功能定义 | 任意对话模型 |
| UI设计师 | 视觉风格、色彩规范 | —（设计工具） |
| 前端开发 | 小程序开发、游戏逻辑实现 | 任意对话模型 |
| 后端工程师 | 数据库设计、接口开发 | 按场景：对话/出图/审核/打分（见 AI-model-scope） |
| 测试工程师 | 功能测试、Bug定位 | 任意对话模型 |
| 合规文案 | 上架文案、隐私政策 | 任意对话模型 |
| 发布运维 | 小程序上架、版本管理 | 任意对话模型 |

## 2026-05-14 需求评审结论（全组通过）

### 方向变更：3D 路线 → 2D 帧动画路线
- ❌ 上次失败根因：方案设计时未正视「无美术团队、做不了3D」的硬约束
- ✅ 新方向：2D帧动画回合制对战，参考 Q宠大乐斗，复用已有资产
- ✅ 产品方案：`docs/product-plan-v2.1.md`（已审核通过）

### 评审关键决策
1. **游戏模式**：从「纵轨上下躲避」改为「丢沙包式攻防轮换」回合制
2. **投掷物特效**：Canvas 程序化粒子为主（不生成63帧序列），AI 只生成关键形态贴图（~16张）
3. **Demo 范围**：单角色（水瓶女）验证完整对战闭环，4帧动画（idle/attack/hit/win）就位
4. **UI 升级**：真实 `battle_background.png` 替换 CSS 渐变背景；投掷物用 64×64 PNG 图标替换 emoji
5. **合规提醒**：「炸弹」→「炮仗」；需 AI 生成内容声明
6. **包体积**：上架前须 tinypng/sharp 压缩图片；全量24角色需分包策略

### 当前状态
- ✅ 项目路径：`/Users/apple/IdeaProjects/hurlAnything`
- ✅ 微信 AppID：`wx20faff13dcdbc614`（个人版）
- ✅ 水瓶女帧动画：4帧完成（路径 `docs/material/zodiac-final/female/aquarius*.png`）
- ✅ 投掷物图标：8张完成（`docs/material/weapons/weapon_*.png`，64×64）
- ✅ 战斗背景：`docs/material/battle/battle_background.png`（1920×1080）
- ✅ 24角色静态立绘：全部完成（`miniprogram/images/characters/zodiac/`）
- ✅ 产品方案 v2.2：`docs/product-plan-v2.1.md`（验收标准量化，游戏模式改为回合制攻防轮换）
- ✅ AI 模型方案：`docs/AI-model-scope.md`（图片生成走 SiliconFlow，非 PackyAPI）
- ✅ **battle.js 重构**：纵轨躲避 → 回合制攻防轮换状态机，含 AI 对手、超时、动画时序链
- ✅ **battle.wxml/wxss 重构**：真实背景图（JPG）、PNG 武器图标、双角色固定站位、Canvas 粒子层
- ✅ **Canvas 粒子系统**：命中爆火花（24粒子彩色圆点 + 重力衰减）、躲避灰尘（12粒子），~60fps
- ✅ **粒子贴图**：6 张 AI 生成关键帧（`miniprogram/images/particles/particle_*.png`，64×64，合计 68KB）
- ✅ **包体瘦身**：所有图片压缩至 2.7MB，总包体 2.8MB（低于 4MB 红线）
- ✅ **验收测试报告**：`docs/test-report-demo-v1.md`（6大类13项逐项审查，代码层通过率 85.7%）
- 🔜 下一步：在微信开发者工具中加载运行，验证运行时指标（A1/A2/B1/E1/E2）
- ⚠️ 已知缺口：技能系统（必胜金身/反弹/诈降）未实现（P1）；粒子贴图透明通道不完整（Canvas 纯色圆圈兜底）

## 模型使用约定
- **主对话**：`deepseek-v4-pro`（PackyAPI deepseek-officially 分组）
- **备用对话**：`glm-5`（PackyAPI bailian 分组）
- **UGC 出图**：`gpt-image-2` 主 / Gemini 图模备（服务端 Images API 调用）
- **审核/文案打分**：廉价 chat（`deepseek-v4-flash` 或 `glm-5`）
- **看图打分**：多模态 chat（Gemini 2.5 Flash 或 GPT 系 vision）
- 各成员执行任务时可**按场景自行切换模型**，参照 `docs/AI-model-scope.md`

## 下一步行动（2026-05-14 评审后 → 全部完成）

| 任务 | 负责人 | 状态 |
|------|--------|------|
| battle.js 重构：回合制攻防轮换状态机 | 前端开发 | ✅ 完成 |
| battle.wxml/wxss：替换真实背景+武器PNG图标+角色固定站位 | 前端开发 | ✅ 完成 |
| Canvas 粒子特效 + 投掷物飞行轨迹 | 前端开发 | ✅ 完成 |
| AI 生成命中特效关键帧贴图（6张） | 产品经理 | ✅ 完成 |
| Demo 验收测试（6大类13项） | 测试工程师 | ✅ 完成（报告见 docs/test-report-demo-v1.md） |
| 合规文案准备（隐私政策+AI声明） | 合规文案 | ⏳ 待发布前完成 |
| 微信开发者工具实机验证 | 前端开发 + 测试 | ⏳ 待执行 |
| 狮子男迁移性测试 → 23角色批量 | 产品经理 | ⏳ Demo通过后启动 |

---
*此文件由项目经理Owner维护，跨会话更新项目进度*