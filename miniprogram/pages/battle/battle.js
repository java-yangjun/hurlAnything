// 对战页：丢沙包式回合制攻防轮换 + 帧动画（v2.2 重构）
const app = getApp();
const {
  DEFAULT_LOADOUT,
  SHOP_WEAPONS,
  zodiacAssetKeyFromCharacter,
  portraitUrlForZodiac,
  stagePoseUrlForZodiac,
  getIdleFrameSequence,
  listStagePoseUrls,
  randomPvpOpponentKey,
  ZODIAC_KEY_TO_ICON,
  ZODIAC_STATS
} = require('../../utils/game-data.js');

const ALL_WEAPONS = [...DEFAULT_LOADOUT, ...SHOP_WEAPONS];

const ROUND_TIME = 30;       // 回合超时（秒）
const MAX_ROUNDS = 99;       // 最大回合数（防无限循环）
/** 大乐斗式：玩家回合自动出招前短暂停顿（ms） */
const AUTO_PLAYER_DELAY_MS = 520;
/** Demo 试点：自动战斗优先使用已精修武器 */
const DEMO_WEAPON_ID = 'brick';
/** 待机帧间隔（ms）— 对齐大乐斗 400–600ms/帧 */
const IDLE_FRAME_MS = 520;

// 动画时序（ms）—— 对齐Q宠大乐斗 v2.3
const TIMING = {
  PREPARE: 500,              // P1: 蓄力准备帧（新增）
  ATTACK_POSE: 400,          // P2: 攻击帧释放（原80→400，匹配大乐斗）
  FLIGHT_DURATION: 700,      // P3: 投掷物飞行（原500→700）
  HIT_RESULT: 200,           // P4: 命中判定爆点（原60→200）
  HIT_FLOATER: 700,          // 伤害数字飘字（原520→700）
  ENEMY_HIT_POSE: 1000,      // P5: 对手受击反馈（原560→1000，含Impact→Stagger→Recovery）
  RETURN_IDLE: 600,          // P6: 回到待机帧
  AI_THINK: 900              // AI 思考延迟
};

Page({
  data: {
    mode: 'pve',
    round: 1,
    roundTime: ROUND_TIME,
    timer: ROUND_TIME,
    phase: 'load',            // load | player_turn | animating | enemy_turn | game_over
    actionLabel: '',          // 当前操作提示
    player: {
      name: '我', hp: 860, maxHp: 860,
      icon: '♒', accent: '#00FA9A',
      portraitUrl: '', stagePortraitUrl: ''
    },
    enemy: {
      name: '对手', hp: 880, maxHp: 880,
      icon: '♌', accent: '#FFD700',
      portraitUrl: '', stagePortraitUrl: ''
    },
    battleLog: [],
    throwables: DEFAULT_LOADOUT,
    selectedThrowable: null,
    isMyTurn: true,
    gameOver: false,
    result: null,

    // 投掷物飞行
    flying: { active: false, icon: '', img: '', weaponId: '', fromLeft: true, flightKind: 'straight' },
    // 伤害飘字
    hitFloater: { show: false, value: 0, strong: false, align: 'enemy' },
    // 战斗气泡
    comic: { show: false, text: '', side: 'left' },
    // 帧动画姿态
    playerPose: 'idle',       // idle | attack | hit | win
    enemyPose: 'idle',
    // 舞台pulse
    stagePulse: false,
    // 关卡
    chapterLevel: 0,
    chapterTitle: '',
    rewardHint: '',
    // 扁平 src（兼容渲染）
    playerBadgeSrc: '',
    enemyBadgeSrc: '',
    playerStageSrc: '',
    enemyStageSrc: '',
    playerStageSrcA: '',
    playerStageSrcB: '',
    playerStageActive: 'a',
    enemyStageSrcA: '',
    enemyStageSrcB: '',
    enemyStageActive: 'a',
    // 武器图标 src
    weaponImages: {},
    /** true：随机武器 + 自动投掷（Q宠大乐斗式）；传参 manual=1 关闭 */
    autoBattle: true
  },

  // 内部状态
  _playerKey: 'aquarius',
  _playerGender: 'female',
  _enemyKey: 'leo',
  _enemyGender: 'female',
  _playerStats: null,
  _enemyStats: null,
  _animating: false,          // 动画锁，防连点
  _idleAnimTimer: null,
  _playerIdleFrames: ['idle'],
  _enemyIdleFrames: ['idle'],
  timerId: null,
  _timerList: [],

  // ── 工具：安全的 setTimeout（便于清理） ──
  _st(cb, ms) {
    const id = setTimeout(() => {
      const idx = this._timerList.indexOf(id);
      if (idx >= 0) this._timerList.splice(idx, 1);
      cb();
    }, ms);
    this._timerList.push(id);
    return id;
  },

  _clearAllTimers() {
    this._timerList.forEach(id => clearTimeout(id));
    this._timerList = [];
  },

  // ── 舞台图：双缓冲交叉淡入，避免硬切闪白 ──
  _setStageSrc(side, url, opts) {
    const options = opts || {};
    const useFade = options.fade !== false;
    const patch = {};
    if (side === 'player') {
      patch.playerStageSrc = url;
      patch['player.stagePortraitUrl'] = url;
      if (!useFade || !this.data.playerStageSrcA) {
        patch.playerStageSrcA = url;
        patch.playerStageSrcB = url;
        patch.playerStageActive = 'a';
      } else if (this.data.playerStageActive === 'a') {
        patch.playerStageSrcB = url;
        patch.playerStageActive = 'b';
      } else {
        patch.playerStageSrcA = url;
        patch.playerStageActive = 'a';
      }
    } else {
      patch.enemyStageSrc = url;
      patch['enemy.stagePortraitUrl'] = url;
      if (!useFade || !this.data.enemyStageSrcA) {
        patch.enemyStageSrcA = url;
        patch.enemyStageSrcB = url;
        patch.enemyStageActive = 'a';
      } else if (this.data.enemyStageActive === 'a') {
        patch.enemyStageSrcB = url;
        patch.enemyStageActive = 'b';
      } else {
        patch.enemyStageSrcA = url;
        patch.enemyStageActive = 'a';
      }
    }
    this.setData(patch);
  },

  _preloadStageImages() {
    const urls = [
      ...listStagePoseUrls(this._playerGender, this._playerKey),
      ...listStagePoseUrls(this._enemyGender, this._enemyKey),
      ...ALL_WEAPONS.map(w => w.img)
    ];
    const seen = new Set();
    urls.forEach(src => {
      if (!src || seen.has(src)) return;
      seen.add(src);
      wx.getImageInfo({
        src,
        fail: () => {}
      });
    });
  },

  // ── 帧动画切换 ──
  _setPose(side, pose) {
    const g = side === 'player' ? this._playerGender : this._enemyGender;
    const k = side === 'player' ? this._playerKey : this._enemyKey;
    const url = stagePoseUrlForZodiac(g, k, pose);
    const patch = {};
    if (side === 'player') {
      patch.playerPose = pose;
    } else {
      patch.enemyPose = pose;
    }
    this.setData(patch);
    const isIdlePose = pose === 'idle' || pose === 'idle1' || pose === 'idle2';
    this._setStageSrc(side, url, { fade: isIdlePose });
  },

  _advanceIdleFrame(side) {
    const g = side === 'player' ? this._playerGender : this._enemyGender;
    const k = side === 'player' ? this._playerKey : this._enemyKey;
    const seq = side === 'player' ? this._playerIdleFrames : this._enemyIdleFrames;
    if (seq.length < 2) return;
    const key = side === 'player' ? '_idleIdxPlayer' : '_idleIdxEnemy';
    this[key] = ((this[key] || 0) + 1) % seq.length;
    const frame = seq[this[key]];
    const url = stagePoseUrlForZodiac(g, k, frame);
    this._setStageSrc(side, url, { fade: true });
  },

  // ── 待机：CSS 呼吸 + 多帧慢循环（仅有多帧差分的角色） ──
  _startIdleAnim() {
    this._stopIdleAnim();
    this._idleIdxPlayer = 0;
    this._idleIdxEnemy = 0;

    const tick = () => {
      if (!this._idleAnimTimer) return;
      if (!this._animating && !this.data.gameOver) {
        if (this.data.playerPose === 'idle' && this._playerIdleFrames.length > 1) {
          this._advanceIdleFrame('player');
        }
        if (this.data.enemyPose === 'idle' && this._enemyIdleFrames.length > 1) {
          this._advanceIdleFrame('enemy');
        }
      }
      this._idleAnimTimer = setTimeout(tick, IDLE_FRAME_MS);
    };
    this._idleAnimTimer = setTimeout(tick, IDLE_FRAME_MS);
  },

  _stopIdleAnim() {
    if (this._idleAnimTimer) {
      clearTimeout(this._idleAnimTimer);
      this._idleAnimTimer = null;
    }
  },

  // ── 伤害飘字 ──
  _showHitFloater(damage, strong, align) {
    this.setData({
      hitFloater: { show: true, value: damage, strong: !!strong, align: align || 'enemy' },
      stagePulse: !!strong
    });
    this._st(() => {
      this.setData({
        hitFloater: { show: false, value: 0, strong: false, align: 'enemy' },
        stagePulse: false
      });
    }, TIMING.HIT_FLOATER);
  },

  // ── 战斗气泡 ──
  _showComic(text, side, duration) {
    this.setData({ comic: { show: true, text, side } });
    this._st(() => {
      this.setData({ comic: { show: false, text: '', side: 'left' } });
    }, duration || 500);
  },

  // ── Canvas 粒子特效 ──
  _particles: [],
  _particleTimer: null,
  _canvasCtx: null,
  _canvasWidth: 0,
  _canvasHeight: 0,
  _canvasReady: false,

  _initCanvas() {
    if (this._canvasReady) return;
    const query = wx.createSelectorQuery().in(this);
    query.select('#hitCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = wx.getSystemInfoSync().pixelRatio;
        canvas.width = res[0].width * dpr;
        canvas.height = res[0].height * dpr;
        ctx.scale(dpr, dpr);
        this._canvasCtx = ctx;
        this._canvasWidth = res[0].width;
        this._canvasHeight = res[0].height;
        this._canvasReady = true;
      });
  },

  _spawnHitParticles(side) {
    if (!this._canvasReady) return;
    const ctx = this._canvasCtx;
    // 粒子爆炸中心（左侧或右侧 30% 处）
    const cx = side === 'player' ? this._canvasWidth * 0.25 : this._canvasWidth * 0.75;
    const cy = this._canvasHeight * 0.5;
    const count = 24;
    const colors = ['#ff4757', '#ff6b35', '#ffd93d', '#fff', '#ffa502', '#ff6348'];

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.8;
      const speed = 2 + Math.random() * 6;
      this._particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        life: 1,
        decay: 0.015 + Math.random() * 0.025,
        size: 2 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
    this._startParticleLoop();
  },

  _spawnMissParticles(side) {
    if (!this._canvasReady) return;
    const ctx = this._canvasCtx;
    const cx = side === 'player' ? this._canvasWidth * 0.25 : this._canvasWidth * 0.75;
    const cy = this._canvasHeight * 0.5;
    const count = 12;
    const colors = ['#aaa', '#ccc', '#fff', '#999'];

    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI;
      const speed = 1 + Math.random() * 3;
      this._particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed * 0.5,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.02 + Math.random() * 0.03,
        size: 1 + Math.random() * 3,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
    this._startParticleLoop();
  },

  _startParticleLoop() {
    if (this._particleTimer) return;
    const animate = () => {
      const ctx = this._canvasCtx;
      ctx.clearRect(0, 0, this._canvasWidth, this._canvasHeight);

      let alive = false;
      for (let i = this._particles.length - 1; i >= 0; i--) {
        const p = this._particles[i];
        p.life -= p.decay;
        if (p.life <= 0) {
          this._particles.splice(i, 1);
          continue;
        }
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15; // gravity
        p.vx *= 0.98;
        p.vy *= 0.98;

        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (alive) {
        this._particleTimer = setTimeout(animate, 16); // ~60fps
      } else {
        this._particleTimer = null;
      }
    };
    animate();
  },

  _clearParticles() {
    if (this._particleTimer) {
      clearTimeout(this._particleTimer);
      this._particleTimer = null;
    }
    this._particles = [];
    if (this._canvasCtx) {
      this._canvasCtx.clearRect(0, 0, this._canvasWidth, this._canvasHeight);
    }
  },

  // ── 日志 ──
  _log(msg) {
    const log = this.data.battleLog.slice(-20);
    log.push(msg);
    this.setData({ battleLog: log });
  },

  // ── 命中判定（概率公式） ──
  _calcHit(attacker, defender, weapon) {
    const baseHit = attacker.hit;
    const dodgeRate = defender.dodge;
    const weaponBonus = (weapon.effect && weapon.effect.type === 'hit_debuff')
      ? weapon.effect.value / 100 : 0;
    // 武器 bonus 可能是负值（鱼降低对方命中），这里是对攻击者的加成
    const hitChance = Math.max(0.05, Math.min(0.95,
      baseHit + weaponBonus - dodgeRate
    ));
    return Math.random() < hitChance;
  },

  // ── 伤害计算 ──
  _calcDamage(attacker, defender, weapon, isHit) {
    if (!isHit) return Math.floor(weapon.damage * 0.35);
    let raw = weapon.damage;
    raw = raw * (1 + (attacker.atk - 50) / 100);
    raw = raw * (1 - (defender.def - 20) / 100);
    // 武器特效倍率
    if (weapon.effect && weapon.effect.type === 'bonus_dmg') {
      raw = raw * (1 + weapon.effect.value / 100);
    }
    return Math.max(3, Math.round(raw));
  },

  // ── 回合制投掷流程（核心 v2.3：加入准备蓄力阶段，对齐大乐斗节奏） ──
  _executeThrow(thrower, target) {
    if (this._animating) return;
    this._animating = true;
    this._stopIdleAnim();

    const isPlayer = thrower === 'player';
    const item = this.data.selectedThrowable;
    const throwerStats = isPlayer ? this._playerStats : this._enemyStats;
    const targetStats = isPlayer ? this._enemyStats : this._playerStats;

    if (!item) { this._animating = false; return; }

    // P1: 蓄力准备帧 (TIMING.PREPARE)
    this._setPose(thrower, 'prepare');
    this._showComic(
      isPlayer ? '蓄力中...' : '对手蓄力...',
      isPlayer ? 'left' : 'right',
      TIMING.PREPARE
    );

    this._st(() => {
      // P2: 攻击帧释放 (TIMING.ATTACK_POSE)
      this._setPose(thrower, 'attack');
      this._showComic('我丢!', isPlayer ? 'left' : 'right', 280);

      // P3: 投掷物飞行 (TIMING.FLIGHT_DURATION)
      this.setData({
        flying: {
          active: true,
          icon: item.label,
          img: item.img || '',
          weaponId: item.id || '',
          fromLeft: isPlayer,
          flightKind: item.flightKind || 'straight'
        }
      });

      this._st(() => {
        // 3. 到达 → 命中判定
        const hit = this._calcHit(throwerStats, targetStats, item);
        const damage = this._calcDamage(throwerStats, targetStats, item, hit);

        // 4. 清除飞行
        this.setData({
          flying: { active: false, icon: '', img: '', weaponId: '', fromLeft: true, flightKind: 'straight' }
        });

        // 5. 结果反馈 (TIMING.HIT_RESULT)
        this._st(() => {
        if (hit) {
          // 命中
          this._setPose(target, 'hit');
          this._showHitFloater(damage, damage > 50, target);
          this._spawnHitParticles(target);  // 命中粒子爆炸
          this._showComic('啪~', isPlayer ? 'right' : 'left', 400);

          // 更新 HP
          const hpKey = target + '.hp';
          const targetHp = target === 'player' ? this.data.player : this.data.enemy;
          const newHp = Math.max(0, targetHp.hp - damage);
          this.setData({ [hpKey]: newHp });

          this._log(
            isPlayer
              ? `命中！${item.label} 造成 ${damage} 点伤害`
              : `对手 ${item.label} 命中！受到 ${damage} 点伤害`
          );

          // HP 归零 → 结束
          if (newHp <= 0) {
            this._st(() => {
              this._setPose(target, 'hit');
              const winner = target === 'player' ? 'enemy' : 'player';
              this._setPose(winner, 'win');
              this._endGame(target === 'player' ? 'lose' : 'win');
            }, TIMING.ENEMY_HIT_POSE);
            return;
          }

          // 受击帧结束 → 回到 idle
          this._st(() => {
            this._setPose(target, 'idle');
          }, TIMING.ENEMY_HIT_POSE);
        } else {
          // 躲避
          this._spawnMissParticles(target);  // 躲避灰色粒子
          this._showComic('MISS!', target, 400);
          this._log(
            isPlayer
              ? `擦过～${item.label} 造成 ${damage} 点伤害（对方躲开了）`
              : `对手 ${item.label} 擦过，受到 ${damage} 点伤害`
          );

          const hpKey = target + '.hp';
          const targetHp = target === 'player' ? this.data.player : this.data.enemy;
          const newHp = Math.max(0, targetHp.hp - damage);
          this.setData({ [hpKey]: newHp });

          if (newHp <= 0) {
            this._st(() => {
              this._endGame(target === 'player' ? 'lose' : 'win');
            }, 200);
            return;
          }
        }

        // 6. 攻击方回到 idle
        this._st(() => {
          this._setPose(thrower, 'idle');
        }, TIMING.RETURN_IDLE);

        // 7. 清除选中 + 切换回合
        this._st(() => {
          this.setData({ selectedThrowable: null });
          this._animating = false;

          if (isPlayer) {
            this._startEnemyTurn();
          } else {
            this._startPlayerTurn();
          }
        }, TIMING.RETURN_IDLE + 100);

      }, TIMING.HIT_RESULT);

    }, TIMING.FLIGHT_DURATION);

    }, TIMING.PREPARE);
  },

  // ── 玩家回合开始 ──
  _startPlayerTurn() {
    if (this.data.gameOver) return;
    const nextRound = this.data.round + 1;
    if (nextRound > MAX_ROUNDS) {
      this._endGame('draw');
      return;
    }
    const auto = this.data.autoBattle;
    this.setData({
      isMyTurn: true,
      round: nextRound,
      timer: ROUND_TIME,
      phase: 'player_turn',
      actionLabel: auto ? '准备出招…' : '你的回合！选择投掷物'
    });
    this._startTimer();
    this._startIdleAnim();
    if (auto) {
      this._st(() => this._autoPlayerThrow(), AUTO_PLAYER_DELAY_MS);
    }
  },

  // ── 对手回合开始 ──
  _startEnemyTurn() {
    if (this.data.gameOver) return;
    this.setData({
      isMyTurn: false,
      timer: ROUND_TIME,
      phase: 'enemy_turn',
      actionLabel: '对手回合...'
    });
    this._startTimer();
    this._startIdleAnim();
    this._st(() => this._aiTurn(), TIMING.AI_THINK);
  },

  // ── AI 回合 ──
  _aiTurn() {
    if (this.data.gameOver || this.data.isMyTurn) return;
    const pick = ALL_WEAPONS[Math.floor(Math.random() * ALL_WEAPONS.length)];
    this.setData({
      selectedThrowable: pick,
      actionLabel: `对手「${pick.label}」`
    });
    this._executeThrow('enemy', 'player');
  },

  // ── 自动战斗：玩家回合随机武器并投掷 ──
  _autoPlayerThrow() {
    if (this.data.gameOver || !this.data.isMyTurn || this._animating) return;
    if (!this.data.autoBattle) return;
    const demoBrick = ALL_WEAPONS.find(w => w.id === DEMO_WEAPON_ID);
    const pick = demoBrick || ALL_WEAPONS[Math.floor(Math.random() * ALL_WEAPONS.length)];
    this.setData({
      selectedThrowable: pick,
      phase: 'animating',
      actionLabel: `我方「${pick.label}」`
    });
    this._executeThrow('player', 'enemy');
  },

  // ── 计时器 ──
  _startTimer() {
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = null;
    if (this.data.autoBattle) {
      return;
    }
    this.timerId = setInterval(() => {
      let t = this.data.timer - 1;
      if (t <= 0) {
        t = ROUND_TIME;
        if (this.data.isMyTurn && !this._animating) {
          // 超时自动随机投掷
          this.setData({ selectedThrowable: ALL_WEAPONS[Math.floor(Math.random() * ALL_WEAPONS.length)] });
          this._executeThrow('player', 'enemy');
        }
      }
      this.setData({ timer: t });
    }, 1000);
  },

  // ── 游戏结束 ──
  _endGame(result) {
    this._stopIdleAnim();
    this._clearAllTimers();
    if (this.timerId) clearInterval(this.timerId);
    this._setPose('player', result === 'win' ? 'win' : 'hit');
    this._setPose('enemy', result === 'lose' ? 'win' : 'hit');
    this.setData({
      gameOver: true,
      result,
      phase: 'game_over',
      isMyTurn: false,
      actionLabel: result === 'win' ? '🎉 胜利！' : result === 'lose' ? '💔 失败' : '🤝 平局',
      rewardHint: result === 'win' ? '获得 10 金币' : ''
    });
  },

  // ── 玩家操作 ──
  selectThrowable(e) {
    if (this.data.autoBattle) return;
    if (!this.data.isMyTurn || this.data.gameOver || this._animating) return;
    const id = e.currentTarget.dataset.id;
    const item = ALL_WEAPONS.find(t => t.id === id);
    if (!item) return;
    this.setData({ selectedThrowable: item });
  },

  throwItem() {
    if (this.data.autoBattle) return;
    if (!this.data.isMyTurn || this.data.gameOver || this._animating) return;
    if (!this.data.selectedThrowable) {
      wx.showToast({ title: '请先选择投掷物', icon: 'none' });
      return;
    }
    this.setData({ phase: 'animating', actionLabel: '' });
    this._executeThrow('player', 'enemy');
  },

  backToLobby() {
    wx.navigateBack();
  },

  // ── 生命周期 ──
  onLoad(options) {
    const mode = options.mode || 'pve';
    const autoBattle = options.manual !== '1';

    // 获取玩家角色
    let ch = app.globalData.currentCharacter;
    if (!ch) {
      try { ch = wx.getStorageSync('currentCharacter') || null; } catch (e) { ch = null; }
    }
    if (!ch) {
      ch = {
        name: '水瓶座桑内', assetKey: 'aquarius', icon: '♒',
        color: '#00FA9A', gender: 'female', displayNick: '瓶瓶桑内'
      };
    }
    if (!ch.gender) ch = { ...ch, gender: 'female' };

    const playerKey = zodiacAssetKeyFromCharacter(ch);
    const playerGender = ch.gender === 'male' ? 'male' : 'female';
    const playerPortrait = portraitUrlForZodiac(playerGender, playerKey);
    const playerStage = stagePoseUrlForZodiac(playerGender, playerKey, 'idle');
    this._playerKey = playerKey;
    this._playerGender = playerGender;
    this._playerStats = ZODIAC_STATS[playerKey] || ZODIAC_STATS['aquarius'];
    this._playerIdleFrames = getIdleFrameSequence(playerGender, playerKey);
    this._enemyIdleFrames = [];

    // 确定对手
    let enemyKey = 'leo';
    let enemyGender = 'female';
    let enemyName = '狮子座AI';
    if (mode === 'pvp') {
      enemyKey = randomPvpOpponentKey(playerKey);
      enemyGender = Math.random() > 0.5 ? 'male' : 'female';
      enemyName = '匹配玩家';
    }
    this._enemyKey = enemyKey;
    this._enemyGender = enemyGender;
    this._enemyStats = ZODIAC_STATS[enemyKey] || ZODIAC_STATS['leo'];
    this._enemyIdleFrames = getIdleFrameSequence(enemyGender, enemyKey);

    const enemyPortrait = portraitUrlForZodiac(enemyGender, enemyKey);
    const enemyStage = stagePoseUrlForZodiac(enemyGender, enemyKey, 'idle');

    // 获取武器配置（直接使用 ALL_WEAPONS）
    const weaponImgMap = {};
    ALL_WEAPONS.forEach(w => { weaponImgMap[w.id] = w.img; });
    const demoBrick = ALL_WEAPONS.find(w => w.id === DEMO_WEAPON_ID) || null;

    const chapterLv = mode === 'chapter'
      ? Math.min(20, Math.max(1, app.globalData.chapterLevel || 1)) : 0;

    this.setData({
      mode,
      autoBattle,
      throwables: ALL_WEAPONS,
      weaponImages: weaponImgMap,
      chapterLevel: chapterLv,
      chapterTitle: mode === 'chapter' ? `闯关 · 第 ${chapterLv} 关` : '',
      player: {
        name: ch.displayNick || ch.name,
        hp: this._playerStats.hp,
        maxHp: this._playerStats.hp,
        icon: ch.icon || ZODIAC_KEY_TO_ICON[playerKey],
        accent: ch.color || '#00FA9A',
        portraitUrl: playerPortrait,
        stagePortraitUrl: playerStage
      },
      enemy: {
        name: enemyName,
        hp: this._enemyStats.hp,
        maxHp: this._enemyStats.hp,
        icon: ZODIAC_KEY_TO_ICON[enemyKey] || '♌',
        accent: '#FFD700',
        portraitUrl: enemyPortrait,
        stagePortraitUrl: enemyStage
      },
      playerBadgeSrc: playerPortrait,
      enemyBadgeSrc: enemyPortrait,
      playerStageSrc: playerStage,
      enemyStageSrc: enemyStage,
      playerStageSrcA: playerStage,
      playerStageSrcB: playerStage,
      playerStageActive: 'a',
      enemyStageSrcA: enemyStage,
      enemyStageSrcB: enemyStage,
      enemyStageActive: 'a',
      playerPose: 'idle',
      enemyPose: 'idle',
      selectedThrowable: demoBrick
    });

    this._preloadStageImages();
    this._startPlayerTurn();
    this._initCanvas();
  },

  onReady() {
    this._initCanvas();  // 二次确保 Canvas 就绪
  },

  onUnload() {
    this._stopIdleAnim();
    this._clearAllTimers();
    this._clearParticles();
    if (this.timerId) clearInterval(this.timerId);
  },

  onShow() {
    // 恢复渲染（从后台回前台）
    const d = this.data;
    const patch = {};
    if (this._playerKey && !d.playerStageSrc) {
      patch.playerBadgeSrc = portraitUrlForZodiac(this._playerGender, this._playerKey);
      patch.playerStageSrc = stagePoseUrlForZodiac(this._playerGender, this._playerKey, 'idle');
    }
    if (this._enemyKey && !d.enemyStageSrc) {
      patch.enemyBadgeSrc = portraitUrlForZodiac(this._enemyGender, this._enemyKey);
      patch.enemyStageSrc = stagePoseUrlForZodiac(this._enemyGender, this._enemyKey, 'idle');
    }
    if (Object.keys(patch).length) this.setData(patch);
  }
});
