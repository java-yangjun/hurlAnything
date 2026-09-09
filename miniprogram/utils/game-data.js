/** 投掷物目录、星座立绘、段位等 — 客户端单机数据源 */
/** v2.2: 真实武器数据（对齐 product-plan-v2.1.md） */

const WEAPON_IMG_PREFIX = '../../images/weapons';

const DEFAULT_LOADOUT = [
  { id: 'sandals', name: '草鞋', label: '草鞋', damage: 30, img: `${WEAPON_IMG_PREFIX}/weapon_sandals.png`, flightKind: 'straight', effect: null, defaultQty: 5 },
  { id: 'slipper', name: '拖鞋', label: '拖鞋', damage: 35, img: `${WEAPON_IMG_PREFIX}/weapon_slipper.png`, flightKind: 'straight', effect: null, defaultQty: 5 },
  { id: 'brick',  name: '砖块', label: '砖块', damage: 50, img: `${WEAPON_IMG_PREFIX}/weapon_brick.png`,  flightKind: 'straight', effect: null, defaultQty: 3 },
  { id: 'fish',   name: '咸鱼', label: '咸鱼', damage: 40, img: `${WEAPON_IMG_PREFIX}/weapon_fish.png`,   flightKind: 'wavy',   effect: { type: 'hit_debuff', value: -10, desc: '滑溜：降低对方命中率10%' }, defaultQty: 3 },
  { id: 'egg',    name: '鸡蛋', label: '鸡蛋', damage: 20, img: `${WEAPON_IMG_PREFIX}/weapon_egg.png`,    flightKind: 'arc',     effect: null, defaultQty: 5 }
];

/** 商店武器（首版全开放，后续可设购买解锁） */
const SHOP_WEAPONS = [
  { id: 'watermelon', name: '西瓜', label: '西瓜', damage: 60, img: `${WEAPON_IMG_PREFIX}/weapon_watermelon.png`, flightKind: 'arc',     effect: { type: 'knockback', desc: '重击：击退动画' }, defaultQty: 2 },
  { id: 'ice',        name: '冰块', label: '冰块', damage: 45, img: `${WEAPON_IMG_PREFIX}/weapon_ice.png`,        flightKind: 'straight', effect: { type: 'atk_debuff', value: -10, desc: '冰冻：降低对方攻击力10%' }, defaultQty: 2 },
  { id: 'bomb',       name: '炮仗', label: '炮仗', damage: 80, img: `${WEAPON_IMG_PREFIX}/weapon_bomb.png`,       flightKind: 'straight', effect: { type: 'bonus_dmg', value: 20, desc: '爆炸：额外伤害20%' }, defaultQty: 1 }
];

/** 全量静态投掷物 */
const THROWABLE_CATALOG = [...DEFAULT_LOADOUT, ...SHOP_WEAPONS];

/** 中文星座名 -> docs/material/zodiac-final 文件名（无 .png） */
const ZODIAC_NAME_TO_KEY = {
  白羊座: 'aries',
  金牛座: 'taurus',
  双子座: 'gemini',
  巨蟹座: 'cancer',
  狮子座: 'leo',
  处女座: 'virgo',
  天秤座: 'libra',
  天蝎座: 'scorpio',
  射手座: 'sagittarius',
  摩羯座: 'capricorn',
  水瓶座: 'aquarius',
  双鱼座: 'pisces'
};

const ZODIAC_KEY_TO_ICON = {
  aries: '♈', taurus: '♉', gemini: '♊', cancer: '♋',
  leo: '♌', virgo: '♍', libra: '♎', scorpio: '♏',
  sagittarius: '♐', capricorn: '♑', aquarius: '♒', pisces: '♓'
};

const ZODIAC_ASSET_KEYS = Object.keys(ZODIAC_KEY_TO_ICON);

/** 星座属性（对齐 product-plan-v2.1 §2.3） */
const ZODIAC_STATS = {
  aries:      { hp: 900, atk: 70, def: 30, dodge: 0.35, hit: 0.70 },
  taurus:     { hp: 950, atk: 55, def: 38, dodge: 0.30, hit: 0.65 },
  gemini:     { hp: 850, atk: 60, def: 28, dodge: 0.45, hit: 0.68 },
  cancer:     { hp: 950, atk: 55, def: 38, dodge: 0.30, hit: 0.65 },
  leo:        { hp: 880, atk: 75, def: 25, dodge: 0.33, hit: 0.70 },
  virgo:      { hp: 880, atk: 60, def: 30, dodge: 0.35, hit: 0.75 },
  libra:      { hp: 900, atk: 60, def: 32, dodge: 0.38, hit: 0.68 },
  scorpio:    { hp: 880, atk: 75, def: 25, dodge: 0.33, hit: 0.70 },
  sagittarius:{ hp: 870, atk: 65, def: 28, dodge: 0.38, hit: 0.75 },
  capricorn:  { hp: 950, atk: 55, def: 38, dodge: 0.30, hit: 0.65 },
  aquarius:   { hp: 860, atk: 60, def: 30, dodge: 0.42, hit: 0.68 },
  pisces:     { hp: 900, atk: 60, def: 32, dodge: 0.38, hit: 0.68 }
};

/** 星座立绘在分包 pkg-zodiac（主包体积优化） */
const ZODIAC_IMG_PREFIX = '/pkg-zodiac/images/characters/zodiac';

function zodiacAssetKeyFromCharacter(ch) {
  if (!ch) return 'aries';
  if (ch.assetKey) return ch.assetKey;
  if (ch.name && ZODIAC_NAME_TO_KEY[ch.name]) return ZODIAC_NAME_TO_KEY[ch.name];
  return 'aries';
}

function portraitUrlForZodiac(gender, assetKey) {
  const g = gender === 'male' ? 'male' : 'female';
  const key = assetKey || 'aries';
  return `${ZODIAC_IMG_PREFIX}/${g}/${key}.png`;
}

/**
 * 对战舞台用帧动画图片。
 * 已在 v2.3 批量生成全部 24 个角色的 attack/hit 帧图。
 * aquarius 额外有 win 和 prepare 帧。
 */
const _POSE_EXTRAS = {
  'female': {
    'aquarius': ['attack', 'hit', 'win', 'prepare', 'idle1', 'idle2'],
    'aries': ['attack', 'hit'],
    'cancer': ['attack', 'hit'],
    'capricorn': ['attack', 'hit'],
    'gemini': ['attack', 'hit'],
    'leo': ['attack', 'hit'],
    'libra': ['attack', 'hit'],
    'pisces': ['attack', 'hit'],
    'sagittarius': ['attack', 'hit'],
    'scorpio': ['attack', 'hit'],
    'taurus': ['attack', 'hit'],
    'virgo': ['attack', 'hit']
  },
  'male': {
    'aquarius': ['attack', 'hit'],
    'aries': ['attack', 'hit'],
    'cancer': ['attack', 'hit'],
    'capricorn': ['attack', 'hit'],
    'gemini': ['attack', 'hit'],
    'leo': ['attack', 'hit'],
    'libra': ['attack', 'hit'],
    'pisces': ['attack', 'hit'],
    'sagittarius': ['attack', 'hit'],
    'scorpio': ['attack', 'hit'],
    'taurus': ['attack', 'hit'],
    'virgo': ['attack', 'hit']
  }
};

function stagePoseUrlForZodiac(gender, assetKey, pose) {
  const g = gender === 'male' ? 'male' : 'female';
  const key = assetKey || 'aries';
  const base = `${ZODIAC_IMG_PREFIX}/${g}/${key}.png`;
  if (!pose || pose === 'idle') return base;
  const extras = (_POSE_EXTRAS[g] && _POSE_EXTRAS[g][key]) || [];
  if (extras.includes(pose)) {
    return `${ZODIAC_IMG_PREFIX}/${g}/${key}_${pose}.png`;
  }
  return base;
}

function hasPoseExtra(gender, assetKey, pose) {
  const g = gender === 'male' ? 'male' : 'female';
  const key = assetKey || 'aries';
  const extras = (_POSE_EXTRAS[g] && _POSE_EXTRAS[g][key]) || [];
  return extras.includes(pose);
}

/** 待机循环帧序列（仅含实际存在的差分帧） */
function getIdleFrameSequence(gender, assetKey) {
  const seq = ['idle', 'idle1', 'idle2'];
  return seq.filter(p => p === 'idle' || hasPoseExtra(gender, assetKey, p));
}

/** 预加载用：该角色所有舞台姿态 URL（去重） */
function listStagePoseUrls(gender, assetKey) {
  const poses = ['idle', 'idle1', 'idle2', 'prepare', 'attack', 'hit', 'win'];
  const seen = new Set();
  const out = [];
  poses.forEach(p => {
    const u = stagePoseUrlForZodiac(gender, assetKey, p);
    if (!seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  });
  return out;
}

function getStaticCatalog() {
  return THROWABLE_CATALOG.map(t => ({ ...t }));
}

function getFullCatalog(customThrowables) {
  const custom = Array.isArray(customThrowables) ? customThrowables : [];
  return [...getStaticCatalog(), ...custom.map(t => ({ ...t, type: t.type || 'UGC' }))];
}

function resolveLoadoutFromIds(ids, customThrowables) {
  const out = [];
  const list = Array.isArray(ids) ? ids : [];
  const defIds = defaultLoadoutIds();
  for (let i = 0; i < 5; i++) {
    const id = list[i] || defIds[i];
    const row = getFullCatalog(customThrowables).find(x => x.id === id);
    if (row) out.push({ ...row });
    else out.push({ ...DEFAULT_LOADOUT[i] });
  }
  return out;
}

function defaultLoadoutIds() {
  return DEFAULT_LOADOUT.map(t => t.id);
}

function defaultOwnedIds() {
  return [...DEFAULT_LOADOUT.map(t => t.id), ...SHOP_WEAPONS.map(t => t.id)];
}

function rankLabelFromScore(score) {
  const s = Number(score) || 0;
  if (s < 300) return '青铜';
  if (s < 600) return '白银';
  if (s < 900) return '黄金';
  if (s < 1200) return '铂金';
  if (s < 1500) return '钻石';
  return '大师';
}

function randomPvpOpponentKey(excludeKey) {
  const pool = ZODIAC_ASSET_KEYS.filter(k => k !== excludeKey);
  const arr = pool.length ? pool : ZODIAC_ASSET_KEYS;
  return arr[Math.floor(Math.random() * arr.length)];
}

module.exports = {
  DEFAULT_LOADOUT,
  SHOP_WEAPONS,
  THROWABLE_CATALOG,
  ZODIAC_NAME_TO_KEY,
  ZODIAC_KEY_TO_ICON,
  ZODIAC_ASSET_KEYS,
  ZODIAC_STATS,
  zodiacAssetKeyFromCharacter,
  portraitUrlForZodiac,
  stagePoseUrlForZodiac,
  hasPoseExtra,
  getIdleFrameSequence,
  listStagePoseUrls,
  getStaticCatalog,
  getFullCatalog,
  resolveLoadoutFromIds,
  defaultLoadoutIds,
  defaultOwnedIds,
  rankLabelFromScore,
  randomPvpOpponentKey
};
