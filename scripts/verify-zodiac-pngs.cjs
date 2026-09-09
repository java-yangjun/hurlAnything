#!/usr/bin/env node
/**
 * 校验小程序包内星座立绘是否存在（CI / 本地均可跑；不依赖微信开发者工具）。
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'miniprogram', 'pkg-zodiac', 'images', 'characters', 'zodiac');
const keys = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces'
];
const genders = ['female', 'male'];
const extras = [
  ['female', 'aquarius_attack.png'],
  ['female', 'aquarius_hit.png'],
  ['female', 'aquarius_win.png']
];

let errors = 0;
for (const g of genders) {
  for (const k of keys) {
    const rel = path.join(g, `${k}.png`);
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) {
      console.error('MISSING', rel);
      errors++;
    }
  }
}
for (const [g, file] of extras) {
  const rel = path.join(g, file);
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    console.error('MISSING', rel);
    errors++;
  }
}

const gd = require('../miniprogram/utils/game-data.js');
console.log('portraitUrlForZodiac sample:', gd.portraitUrlForZodiac('female', 'leo'));
console.log('stagePoseUrlForZodiac sample:', gd.stagePoseUrlForZodiac('female', 'aquarius', 'attack'));

if (errors) {
  console.error(`FAIL: ${errors} missing file(s)`);
  process.exit(1);
}
console.log('OK: all zodiac PNGs present');
