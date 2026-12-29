/* 中文 for TT Honk Honk (嘀嘀让一让): the words on the page, the toasts, the canvas text (the EXIT sign and the 3D bursts)
   and the ? panel (Kit.lang, from kit/lang.js). Simple words: Tommy is 5. The kids' and friends' names and the game's own
   name stay English; the cars' 中文 names are in js/cars.js. */
(function () {
  const L = Kit.lang;
  L.keep(['TT Honk Honk', 'TT', 'Honk Honk', 'TEDDY', 'TOMMY', 'FOXY', 'FROGGY', 'Teddy', 'Tommy', 'Esc', 'Enter', 'Space', 'Backspace', 'W A S D', 'VS']);

  L.add({
    // home
    'HONK HONK! LET ME OUT!': '嘀嘀！请让一让！',
    PUZZLES: '闯关', 'Puzzles': '闯关', 'Puzzles (1)': '闯关 (1)', RACE: '比赛', 'Race': '比赛', 'Race (2)': '比赛 (2)',
    'Players': '几个人玩', 'Who are you?': '你是谁？', 'Level': '难度',
    // the level picker
    'Home': '主页', 'Levels': '选关', 'Next level': '下一关', 'Play again': '再玩一次', 'Keep playing': '继续玩', 'Start again': '重新开始',
    'Start again (R)': '重新开始 (R)', 'Undo': '撤回', 'Undo (U)': '撤回 (U)', 'Next round': '下一局',
    // while playing
    'MOVES': '步数', 'Pause': '暂停', 'Pause (P)': '暂停 (P)', 'Sound (M)': '声音 (M)', 'Sound on or off': '声音 开 / 关',
    'Call your brother': '叫兄弟来帮忙', 'High five!': '击掌！', 'High five! (T)': '击掌！(T)', 'HIGH FIVE! 🙌': '击掌！🙌',
    'TEAM TT DID IT!': 'TT 兄弟成功啦！', 'FEWEST': '最少步数', 'PERFECT! THE FEWEST MOVES!': '完美！用了最少的步数！',
    'NEW RECORD!': '新纪录！', 'YOUR RECORD': '你的纪录',
    // canvas text
    'EXIT': '出口', 'NICE!': '真棒！',
    // the ? panel (js/keys.js)
    '1 player · left car park': '单人 · 左边的停车场', 'right car park (2 players racing)': '右边的停车场（双人比赛）',
    'move the yellow square': '移动黄色方框', 'get in the car · get out': '上车 · 下车',
    'drive the car you are in': '开动这辆车', 'undo a move': '撤回一步',
    'call your brother (2 players: high five)': '叫兄弟来帮忙（双人：击掌）', 'start this level again': '这一关重新开始',
    'menu: PUZZLES · RACE': '菜单：闯关 · 比赛', 'menu: Teddy or Tommy · 1 or 2 players · level': '菜单：Teddy 还是 Tommy · 单人或双人 · 难度',
    'Cars only drive forward and back. Clear the way so the little red car can drive out of the gate at the bottom. One move = one car driving as far as you like. In 1 player both sets of keys work.':
      '车只能往前开、往后倒。把路让出来，让小红车从下面的出口开出去。一辆车开多远都只算一步。单人时两套按键都能用。',
    "Drag a car, or tap it: it drives by itself, or shows where it can go. Tap your brother's face (bottom right) for a tip.":
      '拖动小车，或者点一下：它会自己开过去，或者告诉你能去哪儿。点右下角兄弟的头像，他会教你一步。',
    'Space or F': '空格或 F', 'U or Z': 'U 或 Z', 'P or Esc · M': 'P 或 Esc · M',
  });

  const TREAT = { 'ICE CREAM': '冰淇淋', WATER: '水', 'JUICE BOX': '果汁', COOKIE: '饼干', WATERMELON: '西瓜', BANANA: '香蕉' };
  L.rule(/^LEVEL (\d+)$/, '第 $1 关');
  L.rule(/^Level (\d+)$/, '第 $1 关');
  L.rule(/^Call (\S+) \(T\)$/, '叫 $1 (T)');
  L.rule(/^(\S+)'S HERE!$/, '$1 来啦！');
  L.rule(/^(\S+)'S TURN!$/, '轮到 $1！');
  L.rule(/^YOU DID IT, (\S+)!$/, '$1，小红车开出去啦！');
  L.rule(/^(\S+) IS OUT FIRST!$/, '$1 先开出去啦！');
  L.rule(/^(\S+) WINS THE RACE!$/, '$1 赢得比赛！');
  // the tip names the car
  const CAR = Object.fromEntries(HH.carNames.map((c) => [c.en, c.zh]));
  L.rule(/^(\S+) SAYS: MOVE THE (.+)!$/, (m, who, car) => `${who} 说：开走${CAR[car] || '这辆车'}！`);
  L.rule(/^(\S+) (ICE CREAM|WATER|JUICE BOX|COOKIE|WATERMELON|BANANA) FROM (\S+)!$/, (m, emoji, item, who) => `${emoji} ${who} 给你${TREAT[item]}！`);
})();
