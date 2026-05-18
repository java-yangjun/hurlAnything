# 我丢 - 后端架构 & MongoDB 数据库设计

**文档版本**：v1.0
**创建日期**：2026-05-12
**角色**：后端工程师
**技术栈**：Node.js + MongoDB 原生驱动（mongodb npm 包）
**数据库**：MongoDB 8.2.7 Community，本地开发无认证

---

## 一、数据库连接信息

```
连接地址：mongodb://localhost:27017
数据库名：hurl_anything
认证方式：无（本地开发环境，bindIp=127.0.0.1）
驱动版本：mongodb ^6.x（Node.js 原生驱动）
```

**连接示例（Node.js）**：

```js
const { MongoClient } = require('mongodb');
const client = new MongoClient('mongodb://localhost:27017');
const db = client.db('hurl_anything');
```

**微信 AppID**：`wx20faff13dcdbc614`（个人版）

---

## 二、MongoDB 集合设计总览

| 集合名 | 用途 | 预估写入频率 | 预估读取频率 |
|--------|------|-------------|-------------|
| users | 用户核心数据 | 低（注册时写入） | 高（每次请求） |
| characters | 角色解锁与切换 | 低 | 中 |
| throwables | 投掷物定义（系统+UGC） | 中（UGC 创作） | 高（对战/展示） |
| user_inventory | 用户背包（投掷物持有） | 中（购买/解锁） | 高（战前选择） |
| battle_records | 对战记录 | 高（每局写入） | 中（历史查询） |
| ugc_reviews | UGC 审核记录 | 中 | 中 |
| questions | 题库 | 低（运营录入） | 高（对战中随机抽取） |
| transactions | 交易流水 | 中 | 低（对账查询） |
| chapter_progress | 闯关进度 | 中 | 中 |

---

## 三、集合 Schema 详细定义

### 3.1 users — 用户核心数据

```js
db.createCollection('users');

// 索引
db.users.createIndex({ openid: 1 }, { unique: true });       // 微信登录唯一键
db.users.createIndex({ rank_score: -1 });                      // 排行榜查询
db.users.createIndex({ created_at: 1 });                       // 运营统计
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | MongoDB 自动生成 |
| openid | string | 是 | 微信 openid，小程序内唯一标识 |
| unionid | string | 否 | 微信 unionid，跨应用统一标识（预留） |
| nickname | string | 是 | 用户昵称（微信授权获取） |
| avatar_url | string | 是 | 头像 URL |
| gender | string | 是 | 性别 `"male"` / `"female"`，建号时选择，不可更改 |
| zodiac | string | 是 | 星座（`aries/taurus/gemini/cancer/leo/virgo/libra/scorpio/sagittarius/capricorn/aquarius/pisces`），建号时选择，不可更改 |
| coins | number | 是 | 金币余额，默认 0 |
| diamonds | number | 是 | 钻石余额，默认 0 |
| experience | number | 是 | 经验值，默认 0 |
| level | number | 是 | 等级，默认 1，根据经验自动升级 |
| rank_score | number | 是 | 段位积分，默认 0（0-1500+） |
| current_rank | string | 是 | 当前段位（`bronze/silver/gold/platinum/diamond/master`），默认 `bronze` |
| win_count | number | 是 | 总胜场，默认 0 |
| lose_count | number | 是 | 总败场，默认 0 |
| total_battles | number | 是 | 总对战场数，默认 0 |
| activity_score | number | 是 | 活跃度积分，默认 0（用于解锁 NPC 投掷物） |
| violation_score | number | 是 | 违规积分，默认 0，累积到阈值触发处罚 |
| status | string | 是 | 账号状态（`normal/restricted/banned`），默认 `normal` |
| last_login_at | Date | 否 | 最后登录时间 |
| created_at | Date | 是 | 创建时间 |
| updated_at | Date | 是 | 更新时间 |

**典型文档示例**：

```json
{
  "_id": ObjectId("..."),
  "openid": "oXXXX-xxxxxxxxxxxx",
  "nickname": "丢王",
  "avatar_url": "https://...",
  "gender": "male",
  "zodiac": "aries",
  "coins": 15000,
  "diamonds": 50,
  "experience": 3200,
  "level": 5,
  "rank_score": 420,
  "current_rank": "gold",
  "win_count": 23,
  "lose_count": 15,
  "total_battles": 38,
  "activity_score": 350,
  "violation_score": 0,
  "status": "normal",
  "last_login_at": ISODate("2026-05-12T10:00:00Z"),
  "created_at": ISODate("2026-05-10T08:00:00Z"),
  "updated_at": ISODate("2026-05-12T10:00:00Z")
}
```

---

### 3.2 characters — 角色解锁与装备

每个用户对每个星座角色有一条记录（初始创建时插入一条默认角色记录，后续解锁其他角色时插入新记录）。

```js
db.createCollection('characters');

// 索引
db.characters.createIndex({ user_id: 1 });                      // 查询用户所有角色
db.characters.createIndex({ user_id: 1, zodiac: 1 }, { unique: true }); // 唯一约束
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| user_id | ObjectId | 是 | 关联 users._id |
| zodiac | string | 是 | 星座标识（同上枚举） |
| is_unlocked | boolean | 是 | 是否已解锁，默认第一次创建时为 true |
| unlock_type | string | 是 | 解锁方式（`initial/coins/chapter`） |
| unlock_cost | number | 否 | 解锁花费（金币数），coins 解锁时为 5000 |
| is_current | boolean | 是 | 是否为当前使用角色，默认 false |
| created_at | Date | 是 | 解锁时间 |

**典型文档示例**：

```json
{
  "_id": ObjectId("..."),
  "user_id": ObjectId("..."),
  "zodiac": "aries",
  "is_unlocked": true,
  "unlock_type": "initial",
  "is_current": true,
  "created_at": ISODate("2026-05-10T08:00:00Z")
}
```

**角色切换逻辑**：将旧角色 `is_current` 设为 `false`，新角色设为 `true`（应用层事务保证）。

---

### 3.3 throwables — 投掷物定义

统一存储系统投掷物和 UGC 投掷物。`type` 字段区分来源。

```js
db.createCollection('throwables');

// 索引
db.throwables.createIndex({ type: 1, quality: 1 });             // 按类型+品质筛选
db.throwables.createIndex({ owner_id: 1 });                      // UGC 创作者查询
db.throwables.createIndex({ review_status: 1 });                 // 审核状态筛选
db.throwables.createIndex({ name: 'text', taunt_phrase: 'text' }); // 全文搜索
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| name | string | 是 | 投掷物名称 |
| type | string | 是 | 类型（`system/npc/ugc`） |
| quality | string | 是 | 品质（`common/fine/rare/epic/legendary`） |
| image_url | string | 是 | 投掷物图片 URL |
| thumbnail_url | string | 否 | 缩略图 URL |
| base_damage | number | 是 | 基础伤害值 |
| damage_min | number | 否 | 伤害下限（UGC 固定 25） |
| damage_max | number | 否 | 伤害上限（UGC 固定 35） |
| hit_rate | number | 是 | 命中率百分比（0-100，UGC/NPC=100） |
| flight_effect | string | 是 | 飞行效果描述 |
| hit_effect | string | 是 | 命中效果描述 |
| defeat_effect | string | 否 | 击败名场面效果（UGC 专属） |
| taunt_phrase | string | 否 | 恶搞口号 |
| sound_effect | string | 否 | 音效文件名或 URL |
| unlock_condition | object | 否 | 解锁条件 `{ type: "coins"|"activity"|"chapter", value: 5000 }` |
| is_limited_per_battle | boolean | 是 | 每局是否限制使用次数（NPC/UGC 为 true，每局1次） |
| owner_id | ObjectId | 否 | 创作者 ID（type=ugc 时必填） |
| token_cost | number | 否 | Token 消耗（UGC 创建时） |
| total_supply | number | 否 | 总份数（UGC 创作者设定） |
| sold_count | number | 否 | 已售份数（UGC） |
| price_diamonds | number | 否 | 定价（钻石，UGC 交易用） |
| review_status | string | 是 | 审核状态（`pending/approved/rejected`），系统投掷物为 `approved` |
| is_public | boolean | 是 | 是否公开（UGC 审核通过后为 true） |
| ai_score | number | 否 | AI 打分（UGC 生成品质得分） |
| created_at | Date | 是 | 创建时间 |
| updated_at | Date | 是 | 更新时间 |

**系统投掷物示例**：

```json
{
  "_id": ObjectId("..."),
  "name": "板砖",
  "type": "system",
  "quality": "common",
  "image_url": "https://.../brick.png",
  "base_damage": 10,
  "hit_rate": 75,
  "flight_effect": "直线飞行",
  "hit_effect": "砸中冒烟",
  "unlock_condition": null,
  "is_limited_per_battle": false,
  "review_status": "approved",
  "is_public": true,
  "created_at": ISODate("2026-05-10T00:00:00Z"),
  "updated_at": ISODate("2026-05-10T00:00:00Z")
}
```

**UGC 投掷物示例**：

```json
{
  "_id": ObjectId("..."),
  "name": "七彩祥云鞋",
  "type": "ugc",
  "quality": "legendary",
  "image_url": "https://.../ugc/xxx.png",
  "base_damage": 30,
  "damage_min": 25,
  "damage_max": 35,
  "hit_rate": 100,
  "flight_effect": "七彩旋转飞行",
  "hit_effect": "砸中冒爱心",
  "defeat_effect": "击败飞走",
  "taunt_phrase": "踩到祥云，算你走运！",
  "is_limited_per_battle": true,
  "owner_id": ObjectId("..."),
  "token_cost": 50,
  "total_supply": 10,
  "sold_count": 3,
  "price_diamonds": 30,
  "review_status": "approved",
  "is_public": true,
  "ai_score": 85,
  "created_at": ISODate("2026-05-12T10:00:00Z"),
  "updated_at": ISODate("2026-05-12T10:00:00Z")
}
```

---

### 3.4 user_inventory — 用户背包

记录用户拥有的投掷物及数量。

```js
db.createCollection('user_inventory');

// 索引
db.user_inventory.createIndex({ user_id: 1 });                   // 查询用户背包
db.user_inventory.createIndex({ user_id: 1, throwable_id: 1 }, { unique: true }); // 去重
db.user_inventory.createIndex({ throwable_id: 1 });              // 查找某 UGC 持有者
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| user_id | ObjectId | 是 | 用户 ID |
| throwable_id | ObjectId | 是 | 投掷物 ID |
| quantity | number | 是 | 持有数量（系统投掷物>1；UGC 购买副本=1） |
| source | string | 是 | 来源（`initial/purchase/ugc_trade/chapter_reward`） |
| ugc_original_id | ObjectId | 否 | 若为购买的 UGC 副本，指向原始 ugc throwable |
| is_resellable | boolean | 是 | 是否可转售（UGC 购买后为 false） |
| created_at | Date | 是 | 获得时间 |

---

### 3.5 battle_records — 对战记录

```js
db.createCollection('battle_records');

// 索引
db.battle_records.createIndex({ player1_id: 1, created_at: -1 }); // 玩家1 历史
db.battle_records.createIndex({ player2_id: 1, created_at: -1 }); // 玩家2 历史
db.battle_records.createIndex({ battle_type: 1, created_at: -1 }); // 按类型统计
db.battle_records.createIndex({ winner_id: 1 });                   // 胜场统计
db.battle_records.createIndex({ created_at: -1 });                 // 时间线
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| battle_type | string | 是 | 对战类型（`pvp_random/pvp_friend/pve/chapter`） |
| player1_id | ObjectId | 是 | 玩家1 ID（发起方） |
| player2_id | ObjectId | 否 | 玩家2 ID（PVP 为真实用户；PVE 为 null） |
| npc_id | string | 否 | NPC 标识（PVE/章节模式时，如 `bot_lv3`） |
| chapter | number | 否 | 章节编号（章节模式时） |
| level | number | 否 | 关卡编号（章节模式时） |
| player1_character | string | 是 | 玩家1 使用的星座角色 |
| player2_character | string | 否 | 玩家2 使用的星座角色 |
| rounds | array | 是 | 回合详情数组（见子文档） |
| total_rounds | number | 是 | 实际回合数 |
| winner_id | ObjectId | 否 | 胜者 ID（PVE 可能为 player1 或 "npc"） |
| win_reason | string | 是 | 胜负原因（`hp_zero/timeout/surrender`） |
| player1_hp_remaining | number | 是 | 玩家1 剩余血量 |
| player2_hp_remaining | number | 否 | 玩家2 剩余血量 |
| rewards | object | 是 | 奖励 `{ coins, experience, rank_score, items: [] }` |
| created_at | Date | 是 | 对战开始时间 |
| ended_at | Date | 是 | 对战结束时间 |

**rounds 子文档结构**：

```js
{
  round_number: 1,           // 第几回合
  attacker: "player1",       // 本轮进攻方
  defender: "player2",       // 本轮防守方

  throwable_id: ObjectId("..."), // 使用的投掷物
  throwable_name: "板砖",         // 冗余，便于展示
  throw_damage: 10,               // 投掷物基础伤害
  attacker_position: 3,           // 攻击方位置（1-5）
  defender_position: 2,           // 防守方位置（1-5）

  hit: true,                      // 是否命中
  actual_damage: 12,              // 实际伤害（含技能加成）
  hit_effect: "砸中冒烟",          // 命中效果

  quiz_triggered: false,          // 是否触发答题
  quiz_id: null,                  // 题库 ID
  quiz_result: null,              // 答题结果（correct/wrong/no_answer）

  defender_skill_used: null,      // 防守方使用的技能
  skill_effect: null,             // 技能效果描述

  attacker_hp_after: 90,          // 进攻方剩余血量
  defender_hp_after: 78           // 防守方剩余血量
}
```

---

### 3.6 ugc_reviews — UGC 审核记录

```js
db.createCollection('ugc_reviews');

// 索引
db.ugc_reviews.createIndex({ throwable_id: 1 }, { unique: true });
db.ugc_reviews.createIndex({ review_status: 1 });
db.ugc_reviews.createIndex({ created_at: -1 });
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| throwable_id | ObjectId | 是 | 关联 throwables._id |
| ai_review | object | 是 | AI 审核结果 |
| ai_review.passed | boolean | 是 | AI 是否放行 |
| ai_review.score | number | 是 | AI 打分（伤害值 25-35） |
| ai_review.flagged_words | array | 否 | 检测到的敏感词列表 |
| ai_review.reason | string | 否 | 拒绝原因 |
| ai_review.model | string | 是 | 审核模型（如 `deepseek-v4-flash`） |
| ai_review.reviewed_at | Date | 是 | AI 审核时间 |
| manual_review | object | 否 | 人工审核信息 |
| manual_review.status | string | 否 | 人工审核状态（`pending/approved/rejected`） |
| manual_review.reviewer_id | ObjectId | 否 | 审核员 ID |
| manual_review.reason | string | 否 | 人工审核备注 |
| manual_review.reviewed_at | Date | 否 | 人工审核时间 |
| reports | array | 是 | 举报记录数组 |
| reports[].reporter_id | ObjectId | 是 | 举报人 ID |
| reports[].reason | string | 是 | 举报原因（`violence/lows vulgar/political/copyright/other`） |
| reports[].description | string | 否 | 举报详细描述 |
| reports[].status | string | 是 | 处理状态（`pending/resolved`） |
| reports[].reported_at | Date | 是 | 举报时间 |
| review_status | string | 是 | 综合审核状态（`pending/approved/rejected`） |
| created_at | Date | 是 | 创建时间 |
| updated_at | Date | 是 | 更新时间 |

---

### 3.7 questions — 题库

```js
db.createCollection('questions');

// 索引
db.questions.createIndex({ type: 1, difficulty: 1 });           // 按类型+难度抽取
db.questions.createIndex({ type: 1, difficulty: 1 }, {           // 随机抽取（后续用 $sample）
  name: 'quiz_random_idx'
});
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| type | string | 是 | 题目类型（`chinese/math`） |
| question | string | 是 | 题目文本 |
| options | array[string] | 是 | 选项列表（4个） |
| answer | number | 是 | 正确答案索引（0-3） |
| difficulty | string | 是 | 难度（`easy/medium/hard`） |
| taunt_phrase | string | 否 | 答对/答错恶搞口号 |
| created_at | Date | 是 | 创建时间 |

---

### 3.8 transactions — 交易流水

```js
db.createCollection('transactions');

// 索引
db.transactions.createIndex({ user_id: 1, created_at: -1 });    // 用户流水查询
db.transactions.createIndex({ type: 1, created_at: -1 });        // 按类型统计
db.transactions.createIndex({ created_at: -1 });                  // 对账
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| user_id | ObjectId | 是 | 用户 ID |
| type | string | 是 | 交易类型（`recharge_coins/recharge_diamonds/purchase_character/purchase_throwable/ugc_sell/ugc_buy/chapter_reward/battle_reward/activity_reward/platform_fee`） |
| currency | string | 是 | 币种（`coins/diamonds/token`） |
| amount | number | 是 | 金额（正=收入，负=支出） |
| balance_after | number | 是 | 交易后余额 |
| related_throwable_id | ObjectId | 否 | 关联投掷物 |
| related_character | string | 否 | 关联角色 |
| related_battle_id | ObjectId | 否 | 关联对战 |
| from_user_id | ObjectId | 否 | 交易对方（UGC 交易） |
| description | string | 是 | 交易描述 |
| created_at | Date | 是 | 交易时间 |

---

### 3.9 chapter_progress — 闯关进度

```js
db.createCollection('chapter_progress');

// 索引
db.chapter_progress.createIndex({ user_id: 1, chapter: 1 }, { unique: true });
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | ObjectId | 是 | 自动生成 |
| user_id | ObjectId | 是 | 用户 ID |
| chapter | number | 是 | 章节编号（1-3） |
| completed_levels | array[number] | 是 | 已完成关卡列表 |
| current_level | number | 是 | 当前挑战关卡，默认 1 |
| highest_stars | object | 否 | 最高星级 `{ level: stars }` |
| completed_at | Date | 否 | 章节完成时间 |
| updated_at | Date | 是 | 更新时间 |

---

### 3.10 防御技能快照（嵌入用户会话）

防御技能不独立建表，在进入对战时从以下配置读取并作为快照存入 battle_records：

```js
// 技能配置常量（代码中定义，不存入 MongoDB）
const DEFENSE_SKILLS = {
  invincible:  { name: "无敌金身", limit: 2, description: "免疫本次伤害（终极狗策划除外）" },
  reflect:     { name: "反弹",     limit: 2, description: "反弹伤害给对方（终极狗策划除外）" },
  feign:       { name: "诈降",     limit: 2, description: "假装投降，伤害减半（终极狗策划除外）" }
};
```

每局开始时各技能 reset 为 2 次；对战中使用次数在 battle_records.rounds 中记录。

---

### 3.11 match_queue — 匹配队列（可选，暂用内存）

PVP 随机匹配先在 Node.js 内存中做简单队列；后续可落库或接 Redis。当前阶段如需持久化：

```js
db.createCollection('match_queue');

// 索引
db.match_queue.createIndex({ status: 1, created_at: 1 });
db.match_queue.createIndex({ user_id: 1 }, { unique: true, partialFilterExpression: { status: "waiting" } });

// 字段：user_id, rank_score, status(waiting/matched/cancelled), created_at
// TTL 索引：30 秒后自动清理超时记录
db.match_queue.createIndex({ created_at: 1 }, { expireAfterSeconds: 30 });
```

---

## 四、集合初始化 —— 系统数据种子

### 4.1 系统投掷物初始化脚本（伪代码）

```js
const systemThrowables = [
  { name:"草鞋",   type:"system", quality:"common", base_damage:8,  hit_rate:75, flight_effect:"旋转飞行", hit_effect:"弹飞落地", unlock_condition:null },
  { name:"板砖",   type:"system", quality:"common", base_damage:10, hit_rate:75, flight_effect:"直线飞行", hit_effect:"砸中冒烟", unlock_condition:null },
  { name:"啤酒瓶", type:"system", quality:"common", base_damage:12, hit_rate:75, flight_effect:"抛物线",   hit_effect:"碎裂喷酒", unlock_condition:null },
  { name:"绿头巾", type:"system", quality:"fine",   base_damage:15, hit_rate:75, flight_effect:"旋转飞行", hit_effect:"戴上绿头巾", unlock_condition:{type:"coins",value:2000} },
  { name:"狗盆",   type:"system", quality:"fine",   base_damage:18, hit_rate:75, flight_effect:"抛物线",   hit_effect:"砸中狗叫",   unlock_condition:{type:"coins",value:3000} },
  { name:"后悔药", type:"system", quality:"rare",   base_damage:18, hit_rate:75, flight_effect:"旋转飞行", hit_effect:"砸中后中毒", unlock_condition:{type:"coins",value:4000} },
  { name:"平底锅", type:"system", quality:"fine",   base_damage:20, hit_rate:75, flight_effect:"直线飞行", hit_effect:"砸中冒金星", unlock_condition:{type:"coins",value:5000} },
  { name:"耐克鲨鱼",type:"system",quality:"rare",   base_damage:22, hit_rate:75, flight_effect:"游动飞行", hit_effect:"砸中咬住不放",unlock_condition:{type:"coins",value:8000} },

  // NPC 投掷物（活跃度解锁）
  { name:"刀盾狗",     type:"npc", quality:"epic", base_damage:18,hit_rate:100,flight_effect:"冲刺飞行",    hit_effect:"砸中狗叫汪汪", taunt_phrase:"狗策划的狗，你敢惹？", unlock_condition:{type:"activity",value:100}, is_limited_per_battle:true },
  { name:"酱板鸭",     type:"npc", quality:"epic", base_damage:20,hit_rate:100,flight_effect:"游动飞行",    hit_effect:"砸中受惊吓表情", taunt_phrase:"不，我是那只酱板鸭！",   unlock_condition:{type:"activity",value:200}, is_limited_per_battle:true },
  { name:"语文老师",   type:"npc", quality:"epic", base_damage:22,hit_rate:100,flight_effect:"火箭发射飞行",hit_effect:"砸中触发答题",   taunt_phrase:"去年没有考今年肯定考", unlock_condition:{type:"activity",value:300}, is_limited_per_battle:true },
  { name:"数学老师",   type:"npc", quality:"epic", base_damage:22,hit_rate:100,flight_effect:"火箭发射飞行",hit_effect:"砸中触发答题",   taunt_phrase:"这是一道送分题",       unlock_condition:{type:"activity",value:400}, is_limited_per_battle:true },
  { name:"终极狗策划", type:"npc", quality:"legendary",base_damage:25,hit_rate:100,flight_effect:"瞬移必中",hit_effect:"砸中狗策划大笑", taunt_phrase:"本策划不讲道理，必中！",unlock_condition:{type:"activity",value:500}, is_limited_per_battle:true },
];

// 批量插入（跳过已存在的）
for (const t of systemThrowables) {
  await db.throwables.updateOne(
    { name: t.name, type: t.type },
    { $setOnInsert: { ...t, review_status:"approved", is_public:true, created_at:new Date(), updated_at:new Date() } },
    { upsert: true }
  );
}
```

---

## 五、API 接口清单

本地开发阶段使用 Express.js 提供 RESTful API，不涉及微信云函数。

### 5.1 用户模块

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/users/login | 微信登录（code → openid，查找或创建用户） |
| GET | /api/users/me | 获取当前用户信息 |
| PUT | /api/users/me | 更新昵称/头像 |
| GET | /api/users/:id/profile | 查看其他用户公开信息（对战用） |

### 5.2 角色模块

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/characters | 获取我的角色列表（含解锁状态） |
| POST | /api/characters/unlock | 解锁角色（金币/闯关） |
| PUT | /api/characters/current | 切换当前使用角色 |
| GET | /api/characters/zodiacs | 获取所有12星座角色定义 |

### 5.3 投掷物模块

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/throwables | 列表（筛选项：type/quality/owner/review_status，分页） |
| GET | /api/throwables/system | 系统投掷物列表 |
| GET | /api/throwables/market | UGC 交易市场（已审核通过的公开 UGC） |
| GET | /api/throwables/:id | 详情 |
| POST | /api/throwables/ugc | 创建 UGC 投掷物（触发 AI 生成 + 审核） |
| POST | /api/throwables/:id/buy | 购买 UGC 投掷物 |

### 5.4 背包模块

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/inventory | 我的背包（分页） |
| POST | /api/inventory/equip | 装备投掷物（选择5个带入下一局） |
| GET | /api/inventory/equipped | 获取当前已装备投掷物 |

### 5.5 对战模块

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/battle/match | 随机匹配加入队列 |
| POST | /api/battle/friend | 好友对战（分享链接/房间号） |
| POST | /api/battle/pve | 发起人机对战 |
| POST | /api/battle/chapter | 发起章节闯关对战 |
| POST | /api/battle/:id/action | 对战动作（移动/投掷/技能/答题） |
| GET | /api/battle/:id/state | 获取对战实时状态 |
| GET | /api/battle/records | 我的对战记录（分页） |
| GET | /api/battle/records/:id | 对战详情 |

### 5.6 UGC 审核模块

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/review/ugc | 提交 UGC 审核（AI 自动审核，<3秒返回） |
| POST | /api/review/report | 举报 UGC 投掷物 |
| GET | /api/review/queue | 人工审核队列（管理端） |

### 5.7 题库模块

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/quiz/random | 随机获取题目（传 type + difficulty） |
| POST | /api/quiz/answer | 提交答案并判分 |

### 5.8 闯关模块

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/chapters | 获取章节列表及我的进度 |
| GET | /api/chapters/:chapter/levels | 获取某章节关卡详情 |
| POST | /api/chapters/:chapter/levels/:level/start | 开始关卡对战 |

### 5.9 排行榜模块

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/rank | 段位排行榜（分页，按 rank_score 降序） |
| GET | /api/rank/monthly | 月度排行榜 |
| GET | /api/rank/me | 我的排名 |

### 5.10 交易模块

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/transactions | 交易流水（分页，筛选币种/类型） |
| POST | /api/transactions/recharge | 充值（微信支付回调） |

### 5.11 WebSocket 事件

实时对战通过 WebSocket 通信，路径：`ws://localhost:3000/ws`。

| 事件名 | 方向 | 说明 |
|--------|------|------|
| auth | C→S | 鉴权（传 token） |
| match_queue | C→S | 加入匹配队列 |
| match_found | S→C | 匹配成功，返回对手信息 |
| battle_start | S→C | 对战开始，初始化回合 |
| action:move | C→S | 玩家移动 `{ position: 1-5 }` |
| action:throw | C→S | 玩家投掷 `{ throwable_id, target_position }` |
| action:skill | C→S | 使用技能 `{ skill_type }` |
| action:answer | C→S | 答题 `{ question_id, answer_index }` |
| round_result | S→C | 回合结算通知 |
| game_over | S→C | 对战结束 `{ winner_id, rewards }` |
| heartbeat | C↔S | 心跳（5s间隔，15s超时断线） |

---

## 六、MongoDB 初始化脚本

```bash
#!/bin/bash
# init-mongo.sh — 初始化 hurl_anything 数据库

mongosh --quiet <<EOF
use hurl_anything;

// 创建集合
db.createCollection('users');
db.createCollection('characters');
db.createCollection('throwables');
db.createCollection('user_inventory');
db.createCollection('battle_records');
db.createCollection('ugc_reviews');
db.createCollection('questions');
db.createCollection('transactions');
db.createCollection('chapter_progress');

// 索引 — users
db.users.createIndex({ openid: 1 }, { unique: true });
db.users.createIndex({ rank_score: -1 });

// 索引 — characters
db.characters.createIndex({ user_id: 1 });
db.characters.createIndex({ user_id: 1, zodiac: 1 }, { unique: true });

// 索引 — throwables
db.throwables.createIndex({ type: 1, quality: 1 });
db.throwables.createIndex({ owner_id: 1 });
db.throwables.createIndex({ review_status: 1 });

// 索引 — user_inventory
db.user_inventory.createIndex({ user_id: 1 });
db.user_inventory.createIndex({ user_id: 1, throwable_id: 1 }, { unique: true });

// 索引 — battle_records
db.battle_records.createIndex({ player1_id: 1, created_at: -1 });
db.battle_records.createIndex({ player2_id: 1, created_at: -1 });
db.battle_records.createIndex({ battle_type: 1, created_at: -1 });
db.battle_records.createIndex({ winner_id: 1 });
db.battle_records.createIndex({ created_at: -1 });

// 索引 — ugc_reviews
db.ugc_reviews.createIndex({ throwable_id: 1 }, { unique: true });
db.ugc_reviews.createIndex({ review_status: 1 });

// 索引 — questions
db.questions.createIndex({ type: 1, difficulty: 1 });

// 索引 — transactions
db.transactions.createIndex({ user_id: 1, created_at: -1 });
db.transactions.createIndex({ type: 1, created_at: -1 });

// 索引 — chapter_progress
db.chapter_progress.createIndex({ user_id: 1, chapter: 1 }, { unique: true });

print("✅ Database hurl_anything initialized with all collections and indexes.");
EOF
```

---

## 七、关键技术决策

### 7.1 为什么用 MongoDB

- JSON 文档模型天然匹配游戏数据的嵌套结构（对战回合、UGC 元数据）
- Schema-less 特性适合快速迭代（MVP 阶段字段频繁变动）
- 嵌入式文档（如 battle_records.rounds）避免多表 JOIN
- MongoDB 8.2 支持事务，关键操作（购买/交易/对战结算）可保证原子性

### 7.2 不建独立表的设计

| 场景 | 方案 | 理由 |
|------|------|------|
| 防御技能 | 代码常量 | 只有3种技能，变动极少，无需 DB 查询 |
| 星座定义 | 代码常量 | 12星座 + 技能固定，前端/后端共享配置 |
| 段位阈值 | 代码常量 | 6个段位，简单映射 rank_score → rank |
| 匹配队列 | 内存数组 | MVP 阶段玩家量小，直接用内存队列 |

### 7.3 并发 & 事务

以下操作使用 MongoDB 事务保证原子性：

- UGC 购买：扣钻石 → 买家背包+1 → 卖家钻石+85% → 平台抽成+15% → sold_count+1
- 对战结算：写 battle_records → 更新 users 金币/经验/段位积分
- 角色解锁：扣金币 → characters 插入记录

### 7.4 伤害计算逻辑（后端计算，不存 DB）

```
实际伤害 = 投掷物基础伤害 × (1 + 品质加成%) × (1 + 角色技能加成%)
         → 上限30%总血量 (30点)
         → 下限5%总血量 (5点)
         → 防御技能介入：无敌金身→0 | 反弹→反弹 | 诈降→减半
         → 终极狗策划：无视防御，必中25点
```

---

## 八、目录结构建议

```
server/
├── src/
│   ├── config/
│   │   └── db.js              # MongoDB 连接 + 数据库名
│   ├── models/
│   │   ├── user.js            # users 集合操作
│   │   ├── character.js
│   │   ├── throwable.js
│   │   ├── inventory.js
│   │   ├── battle.js
│   │   ├── review.js
│   │   ├── question.js
│   │   ├── transaction.js
│   │   └── chapter.js
│   ├── services/
│   │   ├── auth.js            # 微信登录
│   │   ├── battle.js          # 对战逻辑
│   │   ├── ugc.js             # UGC 创作 + AI 调用
│   │   ├── review.js          # 审核服务
│   │   ├── ranking.js         # 排行榜
│   │   └── matchmaking.js     # 匹配服务
│   ├── routes/
│   │   ├── users.js
│   │   ├── characters.js
│   │   ├── throwables.js
│   │   ├── inventory.js
│   │   ├── battle.js
│   │   ├── review.js
│   │   ├── quiz.js
│   │   ├── chapters.js
│   │   ├── rank.js
│   │   └── transactions.js
│   ├── ws/
│   │   └── battle.js          # WebSocket 对战
│   ├── middleware/
│   │   ├── auth.js            # JWT 验证
│   │   └── errorHandler.js
│   ├── constants/
│   │   ├── zodiacs.js         # 12星座定义
│   │   ├── skills.js          # 防御技能定义
│   │   ├── ranks.js           # 段位阈值
│   │   └── throwables.js      # 系统投掷物种子数据
│   └── app.js                 # Express 入口
├── scripts/
│   └── init-mongo.sh          # 数据库初始化脚本
├── package.json
└── .env                       # 环境变量（不入 git）
```

---

## 九、附录：段位映射常量

```js
// src/constants/ranks.js
const RANK_THRESHOLDS = [
  { name: 'bronze',   min: 0,    max: 100,  reward_coins: 0 },
  { name: 'silver',   min: 101,  max: 300,  reward_coins: 100 },
  { name: 'gold',     min: 301,  max: 600,  reward_coins: 200 },
  { name: 'platinum', min: 601,  max: 1000, reward_coins: 500 },
  { name: 'diamond',  min: 1001, max: 1500, reward_coins: 1000 },
  { name: 'master',   min: 1501, max: Infinity, reward_coins: 2000, title: '专属称号' },
];

function getRank(score) {
  return RANK_THRESHOLDS.find(r => score >= r.min && score <= r.max)?.name || 'bronze';
}
```

---

*文档由后端工程师维护，随开发进度更新。关联文档：`PRD.md` / `docs/PRD-supplement.md` / `docs/AI-model-scope.md`*