const canvas = document.getElementById('gc');
const ctx = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const CARD_LIST = ['狼人', '女巫', '平民', '预言家', '丘比特', '守卫', '顺手牵羊', '反甲'];
const CARD_MAX = { '狼人': 2, '女巫': 3, '平民': 3, '预言家': 2, '丘比特': 2, '守卫': 2, '顺手牵羊': 2, '反甲': 2 };
const CARD_COLOR = { '狼人': '#5a2020', '女巫': '#3a205a', '平民': '#3a3a3a', '预言家': '#203a5a', '丘比特': '#5a2050', '守卫': '#5a5a20', '顺手牵羊': '#205a30', '反甲': '#202020' };
const MAX_HP = 6;

let screen = 'menu';
let difficulty = 2;
let playerDeck = { '狼人': 1, '女巫': 2, '平民': 2, '预言家': 1, '丘比特': 1, '守卫': 1, '顺手牵羊': 1, '反甲': 1 };
let aiDeck = {};
let aiDeckStyle = '';
let playerAwakenCards = [];
let aiAwakenCards = [];
let round = 1;
let player = null;
let ai = null;
let selectedCard = null;
let selectedMode = null;
let selectedGun = false;
let selectedAwaken = false;
let aiCard = null;
let aiMode = null;
let aiGun = false;
let aiAwaken = false;
let waiting = null;
let logText = [];
let gameOver = false;
let winner = null;
let seerActive = false;
let seerForAI = false;
let rulesScroll = 0;
let firstThiefMode = null;
let firstThiefPlayer = null;

function addLog(t) {
    logText.push(t);
    if (logText.length > 60) logText.shift();
}

function getDeckStyle(deck) {
    if (deck['狼人'] >= 2 && deck['反甲'] >= 2) return '爆发型';
    if (deck['狼人'] + deck['女巫'] >= 4) return '猛攻型';
    if (deck['守卫'] + deck['反甲'] >= 3) return '防守型';
    if (deck['顺手牵羊'] + deck['预言家'] + deck['丘比特'] >= 3) return '控制型';
    if (deck['平民'] + deck['预言家'] >= 3) return '诡计型';
    return '均衡型';
}

function deckToHand(deck) {
    let h = [];
    for (let c in deck) {
        for (let i = 0; i < deck[c]; i++) h.push(c);
    }
    return h;
}

function generateAIDeck() {
    const templates = [
        { '狼人': 2, '女巫': 2, '平民': 1, '预言家': 1, '丘比特': 1, '守卫': 1, '顺手牵羊': 1, '反甲': 1 },
        { '狼人': 1, '女巫': 3, '平民': 1, '预言家': 1, '丘比特': 1, '守卫': 1, '顺手牵羊': 1, '反甲': 1 },
        { '狼人': 1, '女巫': 2, '平民': 2, '预言家': 1, '丘比特': 1, '守卫': 2, '顺手牵羊': 1, '反甲': 0 },
        { '狼人': 2, '女巫': 1, '平民': 2, '预言家': 2, '丘比特': 1, '守卫': 0, '顺手牵羊': 1, '反甲': 1 },
        { '狼人': 2, '女巫': 2, '平民': 0, '预言家': 1, '丘比特': 1, '守卫': 1, '顺手牵羊': 1, '反甲': 2 }
    ];
    return { ...templates[Math.floor(Math.random() * templates.length)] };
}

function canAwaken(who, card) {
    const p = who === 'player' ? player : ai;
    const opp = who === 'player' ? ai : player;
    const list = who === 'player' ? playerAwakenCards : aiAwakenCards;
    if (!p || !list.includes(card)) return false;
    if (p.awakenUsed.includes(card)) return false;
    if (p.awakenCount >= 2) return false;
    switch (card) {
        case '狼人': return p.hp >= 4;
        case '女巫': return opp.hp >= 4 || p.hp === 1;
        case '平民': return round >= 7;
        case '预言家': return p.hp >= 4;
        case '丘比特': return p.lastDamage === 0 || p.hp <= 2;
        case '守卫': return p.hp <= 2;
        case '顺手牵羊': return opp.hp >= 4 || opp.hand.length <= 4;
        case '反甲': return p.hp <= 2;
    }
    return false;
}

function getThiefOptions(who) {
    const p = who === 'player' ? player : ai;
    const opp = who === 'player' ? ai : player;
    const pThief = p.hand.filter(function(c) { return c === '顺手牵羊'; }).length;
    const oppThief = opp.hand.filter(function(c) { return c === '顺手牵羊'; }).length;
    const diff = p.hand.length - opp.hand.length;

    // 边界修复：最后一张牌
    if (p.hand.length === 1 && pThief === 1) {
        const opts = [];
        if (opp.hand.length > 0) opts.push('牵牌');
        opts.push('牵血');
        return opts;
    }

    // 先手已定，后手跟随
    if (firstThiefMode && firstThiefPlayer !== who) {
        const remaining = (pThief - 1) + oppThief;
        if (firstThiefMode === '牵牌') {
            if (Math.abs(diff + 2) <= remaining * 2) return ['牵牌'];
        } else {
            if (Math.abs(diff) <= remaining * 2) return ['牵血'];
        }
        return [];
    }

    // 先手自由选
    const options = [];
    const remaining = (pThief - 1) + oppThief;
    if (Math.abs(diff + 2) <= remaining * 2) options.push('牵牌');
    if (Math.abs(diff) <= remaining * 2) options.push('牵血');
    return options;
}

function startGame() {
    screen = 'game';
    round = 1;
    gameOver = false;
    winner = null;
    logText = [];
    selectedCard = null;
    selectedMode = null;
    selectedGun = false;
    selectedAwaken = false;
    aiCard = null;
    aiMode = null;
    aiGun = false;
    aiAwaken = false;
    waiting = null;
    seerActive = false;
    seerForAI = false;
    firstThiefMode = null;
    firstThiefPlayer = null;

    player = {
        hp: MAX_HP, hand: deckToHand(playerDeck), gun: false, shield: 0,
        combo: 0, awakenUsed: [], awakenCount: 0, immune: false,
        lastDamage: 0, pendingCupid: null, breakDefense: false
    };
    ai = {
        hp: MAX_HP, hand: deckToHand(aiDeck), gun: false, shield: 0,
        combo: 0, awakenUsed: [], awakenCount: 0, immune: false,
        lastDamage: 0, pendingCupid: null, breakDefense: false
    };

    addLog('=== 游戏开始 ===');
    render();
}

function clickCard(card) {
    if (screen !== 'game' || gameOver || waiting) return;
    selectedCard = card;
    selectedMode = null;
    selectedGun = false;
    selectedAwaken = false;

    if (card === '狼人') { waiting = 'wolf'; render(); return; }
    if (card === '女巫') { waiting = 'mode'; render(); return; }
    if (card === '顺手牵羊') {
        const opts = getThiefOptions('player');
        if (opts.length === 0) {
            addLog('当前不能使用顺手牵羊');
            selectedCard = null;
            render();
            return;
        }
        if (opts.length === 1) {
            selectedMode = opts[0];
            if (canAwaken('player', card)) { waiting = 'awaken'; render(); return; }
            confirmPlayerSelect();
            return;
        }
        waiting = 'mode';
        render();
        return;
    }
    if (canAwaken('player', card)) { waiting = 'awaken'; render(); return; }
    confirmPlayerSelect();
}

function confirmPlayerSelect() {
    if (selectedCard === '顺手牵羊' && selectedMode) {
        if (!firstThiefMode) {
            firstThiefMode = selectedMode;
            firstThiefPlayer = 'player';
        }
    }
    player.hand.splice(player.hand.indexOf(selectedCard), 1);
    waiting = null;
    aiTurn();
}

function aiTurn() {
    setTimeout(function() {
        if (ai.hand.length === 0) { settleRound(); return; }
        const hand = [];
        for (let c of ai.hand) { if (!hand.includes(c)) hand.push(c); }
        let best = null;
        let bestScore = -Infinity;
        const rf = { 1: 0.7, 2: 0.5, 3: 0.2, 4: 0.05 }[difficulty] || 0.5;

        for (let card of hand) {
            if (card === '顺手牵羊') {
                const opts = getThiefOptions('ai');
                if (opts.length === 0) continue;
            }
            let score = 0;
            for (let oc of player.hand) {
                let s = 0;
                const aiDmg = card === '狼人' || card === '女巫';
                const oppDmg = oc === '狼人' || oc === '女巫' || oc === '反甲';
                if (aiDmg) s += oc === '反甲' ? -2 : oc === '守卫' ? 0.5 : 2;
                if (card === '守卫') s += oppDmg ? 2 : -1;
                if (card === '反甲') s += oppDmg ? 3 : -2;
                if (card === '顺手牵羊') s += 1.5;
                if (card === '预言家') s += 1.5;
                if (card === '女巫') s += 1;
                if (card === '平民') s -= 0.5;
                if (ai.hp <= 2 && (card === '女巫' || card === '守卫')) s += 2;
                if (player.hp <= 2 && aiDmg) s += 2;
                score += s / player.hand.length;
            }
            if (Math.random() < rf) score += (Math.random() - 0.5) * 10;
            if (score > bestScore) { bestScore = score; best = card; }
        }

        if (!best) {
            for (let c of ai.hand) {
                if (c !== '顺手牵羊') { best = c; break; }
            }
            if (!best) best = ai.hand[0];
        }

        aiCard = best;
        aiMode = null;
        aiGun = false;
        aiAwaken = false;

        if (best === '女巫') aiMode = ai.hp < 6 && ai.hp <= 2 ? '解药' : '毒药';
        if (best === '狼人') aiMode = ai.hp <= 3 && Math.random() < 0.3 ? '自刀' : '攻击';
        if (best === '顺手牵羊') {
            const opts = getThiefOptions('ai');
            aiMode = opts.length === 1 ? opts[0] : (player.hand.length <= 4 ? '牵牌' : '牵血');
            if (!firstThiefMode) {
                firstThiefMode = aiMode;
                firstThiefPlayer = 'ai';
            }
        }

        if (canAwaken('ai', best) && Math.random() < 0.5) {
            ai.awakenUsed.push(best);
            ai.awakenCount++;
            aiAwaken = true;
        }

        if ((best === '狼人' || (best === '女巫' && aiMode === '毒药')) && !ai.gun && Math.random() < 0.3) {
            aiGun = true;
            ai.gun = true;
        }

        ai.hand.splice(ai.hand.indexOf(best), 1);
        settleRound();
    }, 400);
}

function settleRound() {
    const pc = selectedCard, ac = aiCard;
    const pm = selectedMode, am = aiMode;
    const pg = selectedGun, ag = aiGun;
    const pa = selectedAwaken, aa = aiAwaken;

    let dmgP = 0, dmgA = 0, healP = 0, healA = 0;
    let charmP = false, charmA = false;

    if (player.breakDefense) { dmgP += 1; player.breakDefense = false; }
    if (ai.breakDefense) { dmgA += 1; ai.breakDefense = false; }

    if (pc === '平民' && pa) { charmP = true; addLog('你魅惑！'); }
    if (ac === '平民' && aa) { charmA = true; addLog('AI魅惑！'); }

    if (pc === '顺手牵羊' && ac === '顺手牵羊') {
        addLog('双方顺手牵羊作废');
        firstThiefMode = null;
        firstThiefPlayer = null;
    } else if (pc === '顺手牵羊' && pm === '牵牌') {
        if (charmA) { ai.hand.push(pc); }
        else { player.hand.push(ac); addLog('你牵牌获得【' + ac + '】'); }
    } else if (ac === '顺手牵羊' && am === '牵牌') {
        if (charmP) { player.hand.push(ac); }
        else { ai.hand.push(pc); addLog('AI牵牌获得【' + pc + '】'); }
    }

    if (pc === '狼人') {
        if (pm === '自刀') {
            if (charmA) { dmgA += 1; }
            else { dmgP += 1; }
            if (pa) { player.immune = true; }
        } else {
            dmgA += 1;
            if (charmA) { dmgA -= 1; dmgP += 1; }
            if (pa) dmgA += 1;
            if (pg) { dmgA += 1; player.gun = true; }
            if (player.combo >= 2) dmgA += 1;
            if (player.combo >= 3) healP += 1;
            if (player.combo >= 4) { dmgA += 1; ai.breakDefense = true; }
        }
    }
    if (ac === '狼人') {
        if (am === '自刀') {
            if (charmP) { dmgP += 1; }
            else { dmgA += 1; }
            if (aa) { ai.immune = true; }
        } else {
            dmgP += 1;
            if (charmP) { dmgP -= 1; dmgA += 1; }
            if (aa) dmgP += 1;
            if (ag) { dmgP += 1; ai.gun = true; }
            if (ai.combo >= 2) dmgP += 1;
            if (ai.combo >= 3) healA += 1;
            if (ai.combo >= 4) { dmgP += 1; player.breakDefense = true; }
        }
    }

    if (pc === '女巫') {
        if (pm === '毒药') {
            dmgA += 1;
            if (charmA) { dmgA -= 1; dmgP += 1; }
            if (pa && ai.hp >= 4) dmgA += 1;
            if (pg) { dmgA += 1; player.gun = true; }
        } else {
            if (player.hp >= MAX_HP) addLog('满血不能用解药');
            else { healP += 1; if (pa && player.hp === 1) healP += 1; }
        }
    }
    if (ac === '女巫') {
        if (am === '毒药') {
            dmgP += 1;
            if (charmP) { dmgP -= 1; dmgA += 1; }
            if (aa && player.hp >= 4) dmgP += 1;
            if (ag) { dmgP += 1; ai.gun = true; }
        } else {
            if (ai.hp >= MAX_HP) addLog('AI满血不能用解药');
            else { healA += 1; if (aa && ai.hp === 1) healA += 1; }
        }
    }

    if (pc === '守卫') {
        const b = Math.min(pa && player.hp <= 2 ? 2 : 1, dmgP);
        dmgP -= b;
    }
    if (ac === '守卫') {
        const b = Math.min(aa && ai.hp <= 2 ? 2 : 1, dmgA);
        dmgA -= b;
    }

    if (pc === '反甲' && dmgP > 0) {
        const r = Math.min(dmgP, pa && player.hp <= 2 ? 2 : 1);
        dmgP -= r; dmgA += r;
    }
    if (ac === '反甲' && dmgA > 0) {
        const r = Math.min(dmgA, aa && ai.hp <= 2 ? 2 : 1);
        dmgA -= r; dmgP += r;
    }

    if (pc === '顺手牵羊' && pm === '牵血' && ac !== '顺手牵羊') {
        if (dmgP === 0) { healP += 1; dmgA += 1; if (pa && ai.hp >= 4) dmgA += 1; addLog('你牵血成功'); }
        else addLog('你牵血失败');
    }
    if (ac === '顺手牵羊' && am === '牵血' && pc !== '顺手牵羊') {
        if (dmgA === 0) { healA += 1; dmgP += 1; if (aa && player.hp >= 4) dmgP += 1; addLog('AI牵血成功'); }
        else addLog('AI牵血失败');
    }

    if (player.shield > 0 && dmgP > 0) { const b = Math.min(player.shield, dmgP); dmgP -= b; player.shield -= b; }
    if (ai.shield > 0 && dmgA > 0) { const b = Math.min(ai.shield, dmgA); dmgA -= b; ai.shield -= b; }

    if (player.immune && dmgP > 0) { dmgP = 0; player.immune = false; }
    if (ai.immune && dmgA > 0) { dmgA = 0; ai.immune = false; }

    dmgP = Math.min(dmgP, 2);
    dmgA = Math.min(dmgA, 2);

    player.hp -= dmgP; ai.hp -= dmgA;
    player.hp += healP; ai.hp += healA;
    player.hp = Math.max(0, Math.min(player.hp, MAX_HP));
    ai.hp = Math.max(0, Math.min(ai.hp, MAX_HP));

    if (dmgP > 0) addLog('你受' + dmgP + '伤 HP=' + player.hp);
    if (dmgA > 0) addLog('AI受' + dmgA + '伤 HP=' + ai.hp);
    if (healP > 0) addLog('你回' + healP + '血');
    if (healA > 0) addLog('AI回' + healA + '血');

    player.lastDamage = dmgP;
    ai.lastDamage = dmgA;

    const pDmgCard = pc === '狼人' || (pc === '女巫' && pm === '毒药');
    const aDmgCard = ac === '狼人' || (ac === '女巫' && am === '毒药');
    if (dmgA > 0 && pDmgCard) player.combo++; else player.combo = 0;
    if (dmgP > 0 && aDmgCard) ai.combo++; else ai.combo = 0;

    if (pc === '丘比特') {
        if (pa && player.lastDamage === 0) { player.pendingCupid = -2; }
        else { player.pendingCupid = dmgP; }
    }
    if (ac === '丘比特') {
        if (aa && ai.lastDamage === 0) { ai.pendingCupid = -2; }
        else { ai.pendingCupid = dmgA; }
    }

    if (pc === '预言家' && ac === '预言家') { seerActive = false; }
    else if (pc === '预言家') { seerActive = true; seerForAI = false; }
    else if (ac === '预言家') { seerActive = true; seerForAI = true; }
    else { seerActive = false; }

    if (player.hp < 0) { gameOver = true; winner = 'ai'; }
    else if (ai.hp < 0) { gameOver = true; winner = 'player'; }
    else if (player.hand.length === 0 && ai.hand.length === 0) {
        gameOver = true;
        winner = player.hp > ai.hp ? 'player' : ai.hp > player.hp ? 'ai' : 'draw';
    }

    if (gameOver) { screen = 'over'; render(); return; }

    round++;
    selectedCard = null; aiCard = null;
    selectedMode = null; aiMode = null;
    selectedGun = false; aiGun = false;
    selectedAwaken = false; aiAwaken = false;
    render();
}

function render() {
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (screen === 'menu') drawMenu();
    else if (screen === 'difficulty') drawDifficulty();
    else if (screen === 'deck') drawDeck();
    else if (screen === 'awaken') drawAwaken();
    else if (screen === 'game') drawGame();
    else if (screen === 'rules') drawRules();
    else if (screen === 'over') drawOver();
}

function drawBtn(x, y, w, h, text, color) {
    ctx.fillStyle = color || '#4a4a5e';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#888';
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = Math.floor(h * 0.4) + 'px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText(text, x + w / 2, y + h / 2 + h * 0.15);
}

function drawMenu() {
    ctx.fillStyle = '#c9a0ff';
    ctx.font = 'bold 50px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('暗夜牌局', canvas.width / 2, canvas.height * 0.25);
    drawBtn(canvas.width / 2 - 150, canvas.height * 0.4, 300, 60, '人机对战', '#5a3a7a');
    drawBtn(canvas.width / 2 - 150, canvas.height * 0.52, 300, 60, '游戏规则', '#3a3a5a');
}

function drawDifficulty() {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('选择AI难度', canvas.width / 2, canvas.height * 0.15);
    const names = ['新手', '普通', '困难', '大师'];
    const colors = ['#3a5a3a', '#5a5a3a', '#5a3a3a', '#7a3a3a'];
    for (let i = 0; i < 4; i++) {
        drawBtn(canvas.width / 2 - 150, canvas.height * (0.25 + i * 0.1), 300, 50, names[i], colors[i]);
    }
    drawBtn(canvas.width / 2 - 70, canvas.height * 0.72, 140, 40, '返回', '#333');
}

function drawDeck() {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('配置卡组', canvas.width / 2, 35);
    const cw = Math.min(canvas.width * 0.16, 150), ch = 38;
    const startX = (canvas.width - cw * 4) / 2;
    for (let i = 0; i < CARD_LIST.length; i++) {
        const c = CARD_LIST[i];
        const x = startX + (i % 4) * cw;
        const y = 70 + Math.floor(i / 4) * 52;
        ctx.fillStyle = CARD_COLOR[c];
        ctx.fillRect(x, y, cw, ch);
        ctx.fillStyle = '#fff';
        ctx.font = '13px "Microsoft YaHei"';
        ctx.textAlign = 'center';
        ctx.fillText(c + ':' + playerDeck[c], x + cw / 2 - 20, y + 24);
        drawBtn(x + cw - 55, y + 4, 24, 28, '-', '#555');
        drawBtn(x + cw - 28, y + 4, 24, 28, '+', '#555');
    }
    const total = Object.values(playerDeck).reduce(function(a, b) { return a + b; }, 0);
    ctx.fillStyle = total === 10 ? '#0f0' : '#f00';
    ctx.font = 'bold 20px "Microsoft YaHei"';
    ctx.fillText('总数:' + total + '/10  风格:' + (total === 10 ? getDeckStyle(playerDeck) : '-'), canvas.width / 2, 190);
    ctx.fillStyle = '#ff8888';
    ctx.font = '15px "Microsoft YaHei"';
    ctx.fillText('AI风格:' + aiDeckStyle, canvas.width / 2, 220);
    drawBtn(canvas.width / 2 - 110, canvas.height - 90, 220, 50, '选觉醒卡', total === 10 ? '#4a7a3a' : '#555');
}

function drawAwaken() {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('选2张觉醒卡', canvas.width / 2, 35);
    const cw = Math.min(canvas.width * 0.38, 330), ch = 48;
    const startX = (canvas.width - cw * 2) / 2;
    for (let i = 0; i < CARD_LIST.length; i++) {
        const c = CARD_LIST[i];
        const x = startX + (i % 2) * cw;
        const y = 60 + Math.floor(i / 2) * 58;
        const sel = playerAwakenCards.includes(c);
        ctx.fillStyle = sel ? '#ffd700' : '#2a2a3a';
        ctx.fillRect(x, y, cw, ch);
        ctx.strokeStyle = sel ? '#fff' : '#555';
        ctx.lineWidth = sel ? 2 : 1;
        ctx.strokeRect(x, y, cw, ch);
        ctx.fillStyle = sel ? '#000' : '#fff';
        ctx.font = 'bold 16px "Microsoft YaHei"';
        ctx.textAlign = 'center';
        ctx.fillText((sel ? '✓ ' : '') + c, x + cw / 2, y + 30);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px "Microsoft YaHei"';
    ctx.fillText('已选:' + playerAwakenCards.length + '/2', canvas.width / 2, canvas.height - 100);
    drawBtn(canvas.width / 2 - 120, canvas.height - 70, 240, 55, '开始游戏', playerAwakenCards.length === 2 ? '#4a7a3a' : '#555');
}

function drawGame() {
    const cw = Math.min(canvas.width * 0.07, 65), ch = cw * 1.25, gap = 4;
    const perRow = Math.max(1, Math.floor((canvas.width - 40) / (cw + gap)));

    ctx.fillStyle = '#3a2a2a';
    ctx.fillRect(10, 5, 200, 28);
    ctx.fillStyle = ai.hp <= 2 ? '#f44' : '#fff';
    ctx.font = 'bold 13px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    ctx.fillText('AI HP:' + ai.hp + '/6 盾:' + ai.shield, 18, 24);

    for (let i = 0; i < ai.hand.length; i++) {
        const cx = 10 + (i % perRow) * (cw + gap);
        const cy = 40 + Math.floor(i / perRow) * (ch + 3);
        ctx.fillStyle = '#1a1a2a';
        ctx.fillRect(cx, cy, cw, ch);
        ctx.strokeStyle = '#444';
        ctx.strokeRect(cx, cy, cw, ch);
        ctx.fillStyle = '#555';
        ctx.font = '20px "Microsoft YaHei"';
        ctx.textAlign = 'center';
        ctx.fillText('?', cx + cw / 2, cy + ch / 2 + 7);
    }

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('第' + round + '轮', canvas.width / 2, canvas.height / 2 - 20);
    ctx.fillStyle = '#ffd700';
    ctx.font = '14px "Microsoft YaHei"';
    ctx.fillText('觉醒剩余:' + (2 - player.awakenCount) + '次', canvas.width / 2, canvas.height / 2 + 5);
    if (player.combo >= 2) {
        ctx.fillStyle = '#f60';
        ctx.fillText('连击:' + player.combo, canvas.width / 2, canvas.height / 2 + 30);
    }
    if (seerActive) {
        ctx.fillStyle = '#0bf';
        ctx.fillText(seerForAI ? 'AI预言家生效' : '你预言家生效', canvas.width / 2, canvas.height / 2 + 55);
    }

    const py = canvas.height - 30;
    for (let i = 0; i < player.hand.length; i++) {
        const c = player.hand[i];
        const cx = 10 + (i % perRow) * (cw + gap);
        const cy = py - 10 - Math.floor(i / perRow) * (ch + 3) - ch;
        const sel = selectedCard === c;
        const aw = canAwaken('player', c);
        ctx.fillStyle = sel ? '#ffcc00' : CARD_COLOR[c];
        ctx.fillRect(cx, cy, cw, ch);
        ctx.strokeStyle = aw ? '#ffd700' : sel ? '#fff' : '#666';
        ctx.lineWidth = aw ? 3 : sel ? 2 : 1;
        ctx.strokeRect(cx, cy, cw, ch);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px "Microsoft YaHei"';
        ctx.textAlign = 'center';
        ctx.fillText(c, cx + cw / 2, cy + ch / 2 + 4);
        if (aw) { ctx.fillStyle = '#ffd700'; ctx.fillText('✨', cx + cw / 2, cy + 14); }
    }

    ctx.fillStyle = '#2a3a2a';
    ctx.fillRect(10, py, 200, 28);
    ctx.fillStyle = player.hp <= 2 ? '#f44' : '#fff';
    ctx.textAlign = 'left';
    ctx.fillText('你 HP:' + player.hp + '/6 盾:' + player.shield, 18, py + 20);

    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(canvas.width - 210, 10, 200, 120);
    ctx.fillStyle = '#ccc';
    ctx.font = '10px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    const showLogs = logText.slice(-10);
    for (let i = 0; i < showLogs.length; i++) {
        ctx.fillText(showLogs[i], canvas.width - 205, 25 + i * 12);
    }

    if (waiting === 'wolf') {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawBtn(canvas.width / 2 - 80, canvas.height / 2 - 40, 160, 50, '攻击', '#5a3a7a');
        drawBtn(canvas.width / 2 - 80, canvas.height / 2 + 20, 160, 50, '自刀', '#5a3a7a');
    }
    if (waiting === 'mode') {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const modes = selectedCard === '女巫' ? ['毒药', '解药'] : getThiefOptions('player');
        for (let i = 0; i < modes.length; i++) {
            drawBtn(canvas.width / 2 - 80, canvas.height / 2 - 40 + i * 70, 160, 50, modes[i], '#5a3a7a');
        }
    }
    if (waiting === 'awaken') {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 20px "Microsoft YaHei"';
        ctx.textAlign = 'center';
        ctx.fillText('触发觉醒？', canvas.width / 2, canvas.height / 2 - 30);
        drawBtn(canvas.width / 2 - 130, canvas.height / 2, 120, 45, '觉醒', '#ffd700');
        drawBtn(canvas.width / 2 + 10, canvas.height / 2, 120, 45, '不用', '#555');
    }
}

function drawRules() {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('游戏规则（滚轮）', canvas.width / 2, 30);
    const rules = [
        '【基本】每人10张牌，同时出牌，HP上限6，HP<0判负',
        '狼人：攻击1伤或自刀1伤',
        '女巫：毒药1伤或解药回1血',
        '平民：无效果',
        '预言家：下轮对方选牌后公开',
        '丘比特：记录伤害下轮复制',
        '守卫：抵挡1点',
        '顺手牵羊：牵血或牵牌，先手为大',
        '反甲：免疫并反弹',
        '【觉醒】每局限2次每种限1次',
        '【连击】连续伤害有加成'
    ];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 50, canvas.width, canvas.height - 80);
    ctx.clip();
    ctx.font = '13px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    for (let i = 0; i < rules.length; i++) {
        ctx.fillStyle = rules[i].startsWith('【') ? '#ffd700' : '#ccc';
        ctx.fillText(rules[i], 20, 70 - rulesScroll + i * 20);
    }
    ctx.restore();
    drawBtn(canvas.width / 2 - 50, canvas.height - 40, 100, 30, '返回', '#333');
}

function drawOver() {
    ctx.fillStyle = winner === 'player' ? '#ffd700' : winner === 'ai' ? '#f44' : '#48f';
    ctx.font = 'bold 50px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText(winner === 'player' ? 'YOU WIN！' : winner === 'ai' ? '很遗憾' : '平局', canvas.width / 2, canvas.height / 2 - 20);
    ctx.fillStyle = '#888';
    ctx.font = '14px "Microsoft YaHei"';
    ctx.fillText('点击返回', canvas.width / 2, canvas.height / 2 + 40);
}

canvas.addEventListener('click', function(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    function inBtn(bx, by, bw, bh) {
        return x > bx && x < bx + bw && y > by && y < by + bh;
    }

    if (screen === 'menu') {
        if (inBtn(canvas.width / 2 - 150, canvas.height * 0.4, 300, 60)) { screen = 'difficulty'; render(); }
        else if (inBtn(canvas.width / 2 - 150, canvas.height * 0.52, 300, 60)) { rulesScroll = 0; screen = 'rules'; render(); }
        return;
    }
    if (screen === 'difficulty') {
        for (let i = 0; i < 4; i++) {
            if (inBtn(canvas.width / 2 - 150, canvas.height * (0.25 + i * 0.1), 300, 50)) {
                difficulty = i + 1;
                aiDeck = generateAIDeck();
                aiDeckStyle = getDeckStyle(aiDeck);
                playerAwakenCards = [];
                screen = 'deck';
                render();
            }
        }
        if (inBtn(canvas.width / 2 - 70, canvas.height * 0.72, 140, 40)) { screen = 'menu'; render(); }
        return;
    }
    if (screen === 'deck') {
        const cw = Math.min(canvas.width * 0.16, 150), ch = 38;
        const startX = (canvas.width - cw * 4) / 2;
        for (let i = 0; i < CARD_LIST.length; i++) {
            const c = CARD_LIST[i];
            const bx = startX + (i % 4) * cw;
            const by = 70 + Math.floor(i / 4) * 52;
            if (inBtn(bx + cw - 55, by + 4, 24, 28)) {
                if (playerDeck[c] > 0) { playerDeck[c]--; render(); }
            }
            if (inBtn(bx + cw - 28, by + 4, 24, 28)) {
                if (playerDeck[c] < CARD_MAX[c]) { playerDeck[c]++; render(); }
            }
        }
        const total = Object.values(playerDeck).reduce(function(a, b) { return a + b; }, 0);
        if (total === 10 && inBtn(canvas.width / 2 - 110, canvas.height - 90, 220, 50)) { screen = 'awaken'; render(); }
        return;
    }
    if (screen === 'awaken') {
        const cw = Math.min(canvas.width * 0.38, 330), ch = 48;
        const startX = (canvas.width - cw * 2) / 2;
        for (let i = 0; i < CARD_LIST.length; i++) {
            const c = CARD_LIST[i];
            const bx = startX + (i % 2) * cw;
            const by = 60 + Math.floor(i / 2) * 58;
            if (inBtn(bx, by, cw, ch)) {
                const idx = playerAwakenCards.indexOf(c);
                if (idx !== -1) playerAwakenCards.splice(idx, 1);
                else if (playerAwakenCards.length < 2) playerAwakenCards.push(c);
                render();
            }
        }
        if (playerAwakenCards.length === 2 && inBtn(canvas.width / 2 - 120, canvas.height - 70, 240, 55)) {
            aiAwakenCards = [];
            const pool = ['狼人', '女巫', '平民', '预言家', '丘比特', '守卫', '顺手牵羊', '反甲'];
            for (let i = 0; i < 2; i++) {
                const idx = Math.floor(Math.random() * pool.length);
                aiAwakenCards.push(pool.splice(idx, 1)[0]);
            }
            startGame();
        }
        return;
    }
    if (screen === 'rules') {
        if (inBtn(canvas.width / 2 - 50, canvas.height - 40, 100, 30)) { screen = 'menu'; render(); }
        return;
    }
    if (screen === 'over') { screen = 'menu'; render(); return; }
    if (screen === 'game') {
        if (waiting === 'wolf') {
            if (inBtn(canvas.width / 2 - 80, canvas.height / 2 - 40, 160, 50)) {
                selectedMode = '攻击'; waiting = null;
                if (canAwaken('player', selectedCard)) { waiting = 'awaken'; render(); }
                else { confirmPlayerSelect(); }
            } else if (inBtn(canvas.width / 2 - 80, canvas.height / 2 + 20, 160, 50)) {
                selectedMode = '自刀'; waiting = null;
                if (canAwaken('player', selectedCard)) { waiting = 'awaken'; render(); }
                else { confirmPlayerSelect(); }
            }
            return;
        }
        if (waiting === 'mode') {
            const modes = selectedCard === '女巫' ? ['毒药', '解药'] : getThiefOptions('player');
            for (let i = 0; i < modes.length; i++) {
                if (inBtn(canvas.width / 2 - 80, canvas.height / 2 - 40 + i * 70, 160, 50)) {
                    selectedMode = modes[i]; waiting = null;
                    if (canAwaken('player', selectedCard)) { waiting = 'awaken'; render(); }
                    else { confirmPlayerSelect(); }
                }
            }
            return;
        }
        if (waiting === 'awaken') {
            if (inBtn(canvas.width / 2 - 130, canvas.height / 2, 120, 45)) {
                selectedAwaken = true;
                player.awakenUsed.push(selectedCard);
                player.awakenCount++;
                waiting = null;
                confirmPlayerSelect();
            } else if (inBtn(canvas.width / 2 + 10, canvas.height / 2, 120, 45)) {
                waiting = null;
                confirmPlayerSelect();
            }
            return;
        }
        const cw = Math.min(canvas.width * 0.07, 65), ch = cw * 1.25, gap = 4;
        const perRow = Math.max(1, Math.floor((canvas.width - 40) / (cw + gap)));
        const py = canvas.height - 30;
        for (let i = 0; i < player.hand.length; i++) {
            const cx = 10 + (i % perRow) * (cw + gap);
            const cy = py - 10 - Math.floor(i / perRow) * (ch + 3) - ch;
            if (x > cx && x < cx + cw && y > cy && y < cy + ch) {
                clickCard(player.hand[i]);
                return;
            }
        }
    }
});

canvas.addEventListener('wheel', function(e) {
    e.preventDefault();
    if (screen === 'rules') {
        rulesScroll = Math.max(0, Math.min(rulesScroll + e.deltaY, 150));
        render();
    }
});

render();