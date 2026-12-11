// Esquadrão Jet — servidor (Node + ws). Original.
// Salas: cada partida tem campo, modo (todos contra todos ou times) e número de jogadores.
// Vagas sem gente são preenchidas por robôs de nível médio.
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const { MAPS } = require('./maps');
const PORT = process.env.PORT || 3210;
const TICK = 30, DT = 1 / TICK;

const WEAPONS = {
  pistol:  { dmg: 18, rate: 0.32, speed: 1500, spread: 0.03, pellets: 1, ammo: Infinity, life: 0.7 },
  smg:     { dmg: 9,  rate: 0.07, speed: 1500, spread: 0.10, pellets: 1, ammo: 70, life: 0.6 },
  ak:      { dmg: 19, rate: 0.115, speed: 1900, spread: 0.05, pellets: 1, ammo: 40, life: 0.8 },
  rifle:   { dmg: 16, rate: 0.13, speed: 1800, spread: 0.04, pellets: 1, ammo: 45, life: 0.8 },
  shotgun: { dmg: 11, rate: 0.85, speed: 1300, spread: 0.28, pellets: 7, ammo: 12, life: 0.35 },
  sniper:  { dmg: 85, rate: 1.3,  speed: 3000, spread: 0.0,  pellets: 1, ammo: 6, life: 1.2 },
  // especiais: laser é ÚNICO no mapa, infinito, com bateria que recarrega; rojão de fogo é raro, 3 tiros, explosão grande
  laser:   { dmg: 55, rate: 0.12, speed: 5000, spread: 0.0,  pellets: 1, ammo: Infinity, life: 0.4, battery: true },
  rojao:   { dmg: 0,  rate: 1.0,  speed: 950,  spread: 0.0,  pellets: 1, ammo: 3, life: 2.2, rocket: true },
  chamas:  { dmg: 2.5,  rate: 0.05, speed: 620,  spread: 0.14, pellets: 2, ammo: 5 * 32, life: 0.42, flame: true },
};
const FORCA = { pistol: 0, smg: 2, shotgun: 3, rifle: 3, ak: 4, chamas: 4, sniper: 5, rojao: 5, laser: 9 };
const TRILHAS = 5;   // trilhas do jogo (public/music.js): uma sorteada por partida
function sortearTrilha(R) { let t; do { t = Math.floor(Math.random() * TRILHAS); } while (t === R.track && TRILHAS > 1); R.track = t; }
const LASER_SHOT = 0.08, LASER_RECHARGE = 0.45;   // rajada de ~1,5 s; parou, enche de novo em ~2 s
const PW = 26, PH = 44, MAXHP = 100, MAXFUEL = 1;
const LOOT = ['pistol', 'smg', 'ak', 'ak', 'rifle', 'shotgun', 'shotgun', 'sniper', 'grenades', 'grenades', 'grenades', 'chamas', 'rojao'];
const TEAM_COLORS = { A: '#5f8f2f', B: '#d9822b' };
const FFA_COLORS = ['#6b8f3a', '#b5651d', '#3e6e8f', '#8f3e5a', '#c9a227', '#5a8f7b', '#7a5a9f', '#9f4a3a', '#4f7fa0', '#a06a4f'];
const BOT_NAMES = ['Falcão', 'Cobra', 'Lobo', 'Tigre', 'Raio', 'Sombra', 'Gavião', 'Pantera', 'Trovão', 'Coruja', 'Jaguar', 'Fera', 'Onça', 'Tatu'];

const rooms = new Map(); let nextRoom = 1, nextId = 1;

// ---------- sala ----------
function createRoom(cfg) {
  const m = MAPS.find(x => x.id === cfg.arena) || MAPS[0];
  const mode = cfg.mode === 'times' ? 'times' : 'ffa';
  const size = mode === 'times' ? clamp(cfg.size | 0, 1, 5) : clamp(cfg.size | 0, 2, 10);
  const R = { id: nextRoom++, m, mode, size, map: { w: m.w, h: m.h, id: m.id, name: m.name }, rects: m.rects,
    players: new Map(), bullets: [], grenades: [], events: [], pickups: [], score: { A: 0, B: 0 } };
  R.capacity = mode === 'times' ? size * 2 : size;
  R.duration = +process.env.MATCH_SECS || 180; // 3 minutos
  R.left = R.duration; R.inter = 0; R.winner = '';
  R.wait = +process.env.WAIT_SECS || 30;
  sortearTrilha(R);   // sala de espera: dá tempo dos amigos entrarem
  for (let i = 0; i < 9; i++) { const pk = { id: i, alive: false, t: 0 }; R.pickups.push(pk); respawnPickup(R, pk); }
  placeLaser(R);
  rooms.set(R.id, R); return R;
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v || a)); }
function humans(R) { return [...R.players.values()].filter(p => !p.bot); }
function roomInfo(R) {
  return { id: R.id, arena: R.m.id, arenaName: R.m.name, mode: R.mode, size: R.size, humans: humans(R).length,
    capacity: R.capacity, names: humans(R).map(p => p.name), waiting: Math.ceil(R.wait) };
}

function hitRect(R, x, y, w, h) {
  for (const r of R.rects) if (x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]) return r;
  return null;
}
function pointSolid(R, x, y) {
  for (const r of R.rects) if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) return true;
  return false;
}
function los(R, x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 14);
  for (let i = 1; i < n; i++) if (pointSolid(R, x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return false;
  return true;
}
function enemies(R, p) { return [...R.players.values()].filter(q => q !== p && !q.dead && (R.mode !== 'times' || q.team !== p.team)); }

// armas e granadas em lugares aleatórios
function randomSpot(R) {
  const tops = R.rects.filter(r => r[1] > 40 && r[0] > 0 && r[0] + r[2] < R.map.w && r[2] >= 80);
  for (let tries = 0; tries < 60; tries++) {
    const r = tops[Math.floor(Math.random() * tops.length)];
    const x = r[0] + 25 + Math.random() * (r[2] - 50), y = r[1] - 26;
    if (hitRect(R, x - 16, y - 22, 32, 40)) continue;
    if (R.pickups.some(p => p.alive && Math.hypot(p.x - x, p.y - y) < 220)) continue;
    if ([...R.players.values()].some(p => !p.dead && Math.hypot(p.x - x, p.y - y) < 60)) continue;
    return [x, y];
  }
  const r = tops[0]; return [r[0] + r[2] / 2, r[1] - 26];
}
function respawnPickup(R, pk) {
  const [x, y] = randomSpot(R); pk.x = x; pk.y = y; pk.alive = true;
  const has = w => R.pickups.some(p => p !== pk && p.alive && p.w === w);
  let w; do { w = LOOT[Math.floor(Math.random() * LOOT.length)]; } while (w === 'sniper' && has(w));
  pk.w = w;
}

// arma largada no chão (troca ou morte): fica 25 s com a munição que sobrou
function largarPrincipal(R, p, x, y) {
  const w = p.weapon !== 'pistol' ? p.weapon : p.alt ? p.alt.w : null; if (!w) return;
  const ammo = p.weapon === w ? p.ammo : p.alt.ammo;
  if (w === 'laser') { p.weapon = 'laser'; dropLaser(R, p); p.alt = null; return; }
  p.weapon = 'pistol'; p.ammo = Infinity; p.alt = null;
  if (!(ammo > 0)) return;
  R.pickups.push({ id: 1000 + (R.dropId = (R.dropId || 0) + 1), w, x: x ?? p.x + PW / 2, y: y ?? p.y + PH - 20, alive: true, drop: true, ammo, ttl: 25, t: Infinity });
}
// laser único: fica no mapa até alguém pegar; se o dono morrer ou trocar de arma, cai ali mesmo
function placeLaser(R, x, y) {
  let L = R.pickups.find(p => p.w === 'laser');
  if (!L) { L = { id: 99, w: 'laser', special: true }; R.pickups.push(L); }
  if (x === undefined || y > R.map.h - 20 || x < 10 || x > R.map.w - 10) {
    const top = R.m.spawns.reduce((a, b) => (b[1] < a[1] ? b : a)); [x, y] = randomSpot(R);
    if (Math.random() < 0.5) { x = top[0]; y = top[1] - 26; }
  }
  L.x = x; L.y = y; L.alive = true; L.t = Infinity; L.holder = 0;
}
function dropLaser(R, p) {
  if (p.alt && p.alt.w === 'laser') { p.alt = null; p.weapon = 'laser'; }
  if (p.weapon !== 'laser') return;
  p.weapon = 'pistol'; p.ammo = Infinity;
  placeLaser(R, p.x + PW / 2, p.y + PH - 20);
  R.events.push({ t: 'laserdrop', id: p.id });
}

// nasce no ponto mais longe dos inimigos (times: cada lado começa na sua metade)
function spawn(R, p) {
  let pts = R.m.spawns;
  if (R.mode === 'times') {
    const side = pts.filter(s => p.team === 'A' ? s[0] < R.map.w / 2 : s[0] >= R.map.w / 2);
    if (side.length) pts = side;
  }
  const foes = enemies(R, p);
  let best = pts[0], bd = -1;
  for (const s of pts) {
    const d = foes.length ? Math.min(...foes.map(q => Math.hypot(q.x - s[0], q.y - s[1]))) : Math.random() * 1000;
    const score = d + Math.random() * 200;
    if (score > bd) { bd = score; best = s; }
  }
  Object.assign(p, { x: best[0] - PW / 2, y: best[1] - PH, vx: 0, vy: 0, hp: MAXHP, fuel: MAXFUEL, dead: false,
    weapon: 'pistol', ammo: Infinity, alt: null, dual: false, cd: 0, gren: 3, gcd: 0, inv: 1.5, calm: 0, burn: 0, input: { ang: p.team === 'B' ? Math.PI : 0 } });
  if (p.bot) p.ai = newAI();
}
function damage(R, p, dmg, by, how) {
  if (p.dead || p.inv > 0) return;
  const k = R.players.get(by);
  if (R.mode === 'times' && k && k !== p && k.team === p.team) return;   // sem fogo amigo
  p.hp -= dmg; p.hitT = 0.15; p.calm = 0;
  if (p.bot && k && k !== p && p.ai) { p.ai.target = k; p.ai.react = Math.min(p.ai.react, 0.25); }
  if (p.hp <= 0) {
    largarPrincipal(R, p);
    p.dead = true; p.respawn = 3; p.deaths++;
    if (k && k !== p) { k.kills++; k.armas = k.armas || {}; k.armas[k.weapon] = (k.armas[k.weapon] || 0) + 1; if (R.mode === 'times') R.score[k.team]++; }
    else if (k === p) p.kills = Math.max(0, p.kills - 1);
    R.events.push({ t: 'kill', k: k ? k.name : '?', v: p.name, how, kid: k ? k.id : 0, vid: p.id, x: Math.round(p.x + PW / 2), y: Math.round(p.y + PH / 2) });
  }
}

// ---------- navegação dos robôs: caminho na grade (voando com jetpack) ----------
const NG = 32;
function navGrid(R) {
  if (R.m._nav) return R.m._nav;
  const cols = Math.ceil(R.map.w / NG), rows = Math.ceil(R.map.h / NG), free = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * NG + NG / 2 - PW / 2 - 3, y = r * NG + NG / 2 - PH / 2 - 3;
    free[r * cols + c] = hitRect(R, x, y, PW + 6, PH + 6) ? 0 : 1;
  }
  return (R.m._nav = { cols, rows, free });
}
function navCell(N, x, y) {
  let c = Math.max(0, Math.min(N.cols - 1, Math.floor(x / NG))), r = Math.max(0, Math.min(N.rows - 1, Math.floor(y / NG)));
  if (N.free[r * N.cols + c]) return r * N.cols + c;
  for (let d = 1; d < 6; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
    const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= N.rows || cc >= N.cols) continue;
    if (N.free[rr * N.cols + cc]) return rr * N.cols + cc; }
  return -1;
}
function navPath(R, x0, y0, x1, y1) {
  const N = navGrid(R), s = navCell(N, x0, y0), g = navCell(N, x1, y1);
  if (s < 0 || g < 0) return null;
  const prev = new Int32Array(N.cols * N.rows).fill(-1); prev[s] = s; const q = [s]; let h = 0;
  while (h < q.length) { const cur = q[h++]; if (cur === g) break;
    const r = (cur / N.cols) | 0, c = cur % N.cols;
    for (const [dr, dc] of [[0,1],[0,-1],[1,0],[-1,0]]) { const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= N.rows || cc >= N.cols) continue; const n = rr * N.cols + cc;
      if (prev[n] < 0 && N.free[n]) { prev[n] = cur; q.push(n); } } }
  if (prev[g] < 0) return null;
  const path = []; for (let n = g; n !== s; n = prev[n]) path.push(n); path.reverse();
  return path.map(n => [(n % N.cols) * NG + NG / 2, ((n / N.cols) | 0) * NG + NG / 2]);
}

// ---------- robôs (nível médio) ----------
function newAI() { return { react: 0.5, target: null, retarget: 0, err: 0, errT: 0, strafe: 1, strafeT: 0, wander: null, wanderT: 0,
  jetHold: 0, stuckT: 0, lastX: 0, lastY: 0, escape: 0, escDir: 1, fuelLock: false, path: null, pathT: 0, pi: 0 }; }
// distância que cada arma gosta de manter — curta, para irem pra cima
const PREF = { shotgun: 110, smg: 220, pistol: 250, rifle: 320, sniper: 520, laser: 380, chamas: 150, rojao: 420 };
function botThink(R, b) {
  const ai = b.ai, cx = b.x + PW / 2, cy = b.y + 16, feet = b.y + PH;
  const inp = { l: false, r: false, u: false, fire: false, gren: false, ang: b.input.ang || 0 };
  // alvo: o inimigo mais perto (gente de verdade conta como mais perto: eles caçam o jogador)
  if ((ai.retarget -= DT) <= 0) {
    ai.retarget = 0.5;
    let best = null, bs = 1e9;
    for (const q of enemies(R, b)) {
      const d = Math.hypot(q.x - b.x, q.y - b.y) * (q.bot ? 1 : 0.7) * (los(R, cx, cy, q.x + PW / 2, q.y + 18) ? 1 : 1.5);
      if (d < bs) { bs = d; best = q; }
    }
    if (best !== ai.target) { ai.target = best; ai.react = 0.3 + Math.random() * 0.25; }
  }
  if ((ai.strafeT -= DT) <= 0) { ai.strafeT = 0.4 + Math.random() * 0.8; ai.strafe = Math.random() < 0.5 ? -1 : 1; }
  const T = ai.target && !ai.target.dead && R.players.has(ai.target.id) ? ai.target : null;
  let goalX, goalY, vis = false;
  if (T) {
    const tx = T.x + PW / 2, ty = T.y + 18, d = Math.hypot(tx - cx, ty - cy); vis = los(R, cx, cy, tx, ty);
    const W = WEAPONS[b.weapon];
    if (vis) ai.react -= DT;
    if ((ai.errT -= DT) <= 0) { ai.errT = 0.35; ai.err = (Math.random() - 0.5) * (0.14 + d / 3500); }
    const lead = d / W.speed;
    const want = Math.atan2(ty + (T.vy || 0) * lead * 0.5 - cy, tx + (T.vx || 0) * lead * 0.7 - cx) + ai.err;
    const da = Math.atan2(Math.sin(want - inp.ang), Math.cos(want - inp.ang));
    inp.ang += da * Math.min(1, DT * 8);
    inp.fire = vis && ai.react <= 0 && d < W.speed * W.life * 0.95 && !(W.flame && d > 260) && !(W.rocket && d < 260) && Math.abs(da) < (b.weapon === 'sniper' ? 0.06 : 0.3);
    if (vis && b.gren > 0 && d > 160 && d < 520 && Math.random() < 0.006) inp.gren = true;
    const pref = PREF[b.weapon] || 250;
    if (!vis || d > pref) { goalX = tx; goalY = ty; }                                  // vai pra cima
    else { goalX = cx + ai.strafe * 220; goalY = ty - 40 + (Math.random() < .3 ? -80 : 0); } // de perto: dança e continua atirando
  }
  // só de pistola e arma perto: passa pegando
  const principal = b.weapon !== 'pistol' ? b.weapon : b.alt ? b.alt.w : null;
  const serve = pk => pk.w === 'grenades' ? b.gren < 3 : pk.w === 'pistol' ? !b.dual : !principal || FORCA[pk.w] > FORCA[principal];
  const near = R.pickups.filter(p => p.alive && serve(p)).sort((a, c) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(c.x - cx, c.y - cy))[0];
  if (near && (!T || (!principal && !vis && Math.hypot(near.x - cx, near.y - cy) < 350))) { goalX = near.x; goalY = near.y; }
  if (goalX === undefined) {
    if (!ai.wander || (ai.wanderT -= DT) <= 0) { ai.wander = [80 + Math.random() * (R.map.w - 160), 200 + Math.random() * (R.map.h - 400)]; ai.wanderT = 4; }
    [goalX, goalY] = ai.wander;
  }
  // caminho: se não dá para ir em linha reta, segue a rota da grade (contorna paredes, pilares e tetos)
  const reto = los(R, cx, cy, goalX, goalY) && los(R, cx, b.y + 4, goalX, goalY) && los(R, cx, feet - 6, goalX, goalY);
  if (!reto) {
    if ((ai.pathT -= DT) <= 0 || !ai.path) { ai.pathT = 0.4; ai.path = navPath(R, cx, b.y + PH / 2, goalX, goalY); ai.pi = 0; }
    if (ai.path && ai.path.length) {
      while (ai.pi < ai.path.length - 1 && Math.hypot(ai.path[ai.pi][0] - cx, ai.path[ai.pi][1] - (b.y + PH / 2)) < 28) ai.pi++;
      let k = ai.pi;   // olha alguns pontos à frente enquanto houver linha livre
      while (k + 1 < ai.path.length && k < ai.pi + 4 && los(R, cx, b.y + PH / 2, ai.path[k + 1][0], ai.path[k + 1][1])) k++;
      goalX = ai.path[k][0]; goalY = ai.path[k][1] - PH / 2 + 16;
    }
  } else ai.path = null;
  // preso: sai pro lado oposto voando
  ai.stuckT += DT;
  if (ai.stuckT > 1.2) { const andou = Math.hypot(b.x - ai.lastX, b.y - ai.lastY); ai.lastX = b.x; ai.lastY = b.y; ai.stuckT = 0;
    if (andou < 40 && !(vis && T) && ai.escape <= 0) { ai.escape = 0.8 + Math.random() * 0.5; ai.escDir = Math.random() < 0.5 ? -1 : 1; ai.path = null; ai.pathT = 0; } }
  if (ai.escape > 0) { ai.escape -= DT; goalX = cx + ai.escDir * 300; goalY = cy - 120; }
  const dx = goalX - cx;
  if (dx > 14) inp.r = true; else if (dx < -14) inp.l = true;
  else if (!vis) { if (ai.strafe > 0) inp.r = true; else inp.l = true; }            // nunca fica plantado procurando
  const ahead = inp.r ? 1 : inp.l ? -1 : 0;
  const wallAhead = ahead && hitRect(R, b.x + ahead * 16, b.y - 2, PW, PH - 8);
  // jetpack com controle de combustível (não fica pendurado sem gás)
  if (b.fuel < 0.12) ai.fuelLock = true; else if (b.fuel > 0.45) ai.fuelLock = false;
  const wantUp = goalY < b.y - 20 || (wallAhead && goalY < feet) || (ai.escape > 0);
  if (ai.jetHold > 0) { ai.jetHold -= DT; inp.u = true; }
  else if (wantUp && !ai.fuelLock) { inp.u = true; ai.jetHold = 0.15; }
  if (b.y > R.map.h - 120 && b.vy > 300) inp.u = true;
  return inp;
}

// ---------- física ----------
function stepPlayer(R, p) {
  if (p.dead) { if ((p.respawn -= DT) <= 0) spawn(R, p); return; }
  if (p.bot) p.input = botThink(R, p);
  const i = p.input;
  // vida volta aos poucos depois de 4 s sem levar dano
  p.calm = (p.calm || 0) + DT;
  if (p.calm > 4 && p.hp < MAXHP) p.hp = Math.min(MAXHP, p.hp + 12 * DT);
  if (p.burn > 0) { p.burn -= DT; damage(R, p, 38 * DT, p.burnBy, 'lança-chamas (queimado)'); if (p.dead) return; }
  p.inv = Math.max(0, p.inv - DT); p.cd -= DT; p.gcd -= DT; p.hitT = Math.max(0, (p.hitT || 0) - DT);
  const dir = Math.max(-1, Math.min(1, (i.r ? 1 : 0) - (i.l ? 1 : 0) + (i.mx || 0)));
  p.vx += (dir * 330 - p.vx) * Math.min(1, (p.ground ? 14 : 5) * DT);
  p.vy += 1500 * DT;
  p.jet = false;
  if (i.u > 0 && p.fuel > 0) { p.vy -= 2700 * Math.min(1, i.u) * DT; p.fuel -= DT * 0.55; p.jet = true; if (p.vy < -520) p.vy = -520; }
  else if (p.ground) p.fuel = Math.min(MAXFUEL, p.fuel + DT * 0.9);
  else p.fuel = Math.min(MAXFUEL, p.fuel + DT * 0.12);
  if (p.vy > 900) p.vy = 900;
  p.x += p.vx * DT; let r = hitRect(R, p.x, p.y, PW, PH);
  if (r) { p.x = p.vx > 0 ? r[0] - PW - 0.01 : r[0] + r[2] + 0.01; p.vx = 0; }
  p.y += p.vy * DT; p.ground = false; r = hitRect(R, p.x, p.y, PW, PH);
  if (r) { if (p.vy > 0) { p.y = r[1] - PH - 0.01; p.ground = true; } else p.y = r[1] + r[3] + 0.01; p.vy = 0; }
  const W = WEAPONS[p.weapon];
  if (W.battery) {   // bateria do laser: gasta atirando, recarrega sozinha; zerou = espera encher até a metade
    p.lastShot = (p.lastShot || 0) + DT;
    if (p.lastShot > 0.35) p.bat = Math.min(1, (p.bat ?? 1) + LASER_RECHARGE * DT);
    if (p.lock && p.bat >= 0.5) p.lock = false;
  }
  if (i.fire && p.cd <= 0 && !(W.battery && (p.lock || (p.bat ?? 1) < LASER_SHOT))) {
    p.cd = W.rate * (p.weapon === 'pistol' && p.dual ? 0.55 : 1);
    if (W.battery) { p.bat = (p.bat ?? 1) - LASER_SHOT; p.lastShot = 0; if (p.bat < LASER_SHOT) { p.lock = true; R.events.push({ t: 'overheat', id: p.id }); } }
    const cx = p.x + PW / 2, cy = p.y + 16;
    for (let k = 0; k < W.pellets; k++) {
      const a = i.ang + (Math.random() - 0.5) * W.spread * 2;
      R.bullets.push({ x: cx + Math.cos(a) * 26, y: cy + Math.sin(a) * 26, vx: Math.cos(a) * W.speed, vy: Math.sin(a) * W.speed,
        o: p.id, dmg: W.dmg, life: W.life, w: p.weapon, rocket: !!W.rocket, flame: !!W.flame, hit: W.flame ? new Set() : null });
    }
    if (!W.flame || (p.fs = (p.fs || 0) + 1) % 4 === 1) R.events.push({ t: 'shot', w: p.weapon, x: cx, y: cy, id: p.id });
    if (W.flame) p.ammo--;
    if (p.ammo !== Infinity && (W.flame ? p.ammo : --p.ammo) <= 0) { p.weapon = 'pistol'; p.ammo = Infinity; p.alt = null; }
  }
  // granada: humano joga quando solta o G (gid muda), com a força carregada; robô joga com força média
  let throwPow = -1;
  if (p.bot) { if (i.gren) throwPow = 0.45 + Math.random() * 0.4; }
  else if (i.gid !== undefined && i.gid !== p.lastGid) { p.lastGid = i.gid; throwPow = Math.max(0, Math.min(1, i.gp || 0)); }
  if (throwPow >= 0 && p.gren > 0 && p.gcd <= 0) {
    p.gren--; p.gcd = 0.6;
    const speed = 380 + throwPow * 820;   // toque: ~380 (perto) · carga cheia: ~1200 (longe)
    R.events.push({ t: 'throw', id: p.id, x: p.x, y: p.y });
    R.grenades.push({ x: p.x + PW / 2, y: p.y + 14, vx: Math.cos(i.ang) * speed + p.vx * 0.5, vy: Math.sin(i.ang) * speed + p.vy * 0.3, o: p.id, fuse: 2.2 });
  }
  // trocar de arma (Q / △): em cima de uma arma do chão, troca pela dela; senão alterna entre a principal e a pistola
  const querTrocar = !p.bot && i.sw !== undefined && i.sw !== p.lastSw; if (querTrocar) p.lastSw = i.sw;
  let pegouTroca = false;
  for (const pk of R.pickups) {
    if (!pk.alive) continue;
    if (Math.abs(p.x + PW / 2 - pk.x) < 30 && Math.abs(p.y + PH / 2 - pk.y) < 40) {
      const principal = p.weapon !== 'pistol' ? p.weapon : p.alt ? p.alt.w : null;
      let pega = false;
      if (pk.w === 'grenades') { if (p.gren >= 3) continue; pega = true; p.gren = 3; }
      else if (pk.w === 'pistol') { if (p.dual) continue; pega = true; p.dual = true; }
      else if (pk.w === principal) {   // mesma arma: só recarrega se estiver faltando
        const cheio = WEAPONS[pk.w].ammo; const atual = p.weapon === pk.w ? p.ammo : p.alt.ammo;
        if (pk.w === 'laser' || atual >= cheio) continue; pega = true; if (p.weapon === pk.w) p.ammo = cheio; else p.alt.ammo = cheio;
      }
      else if (!principal || (!pegouTroca && (querTrocar || (p.bot && FORCA[pk.w] > FORCA[principal])))) {   // sem arma principal: pega; com arma: só se apertar trocar
        if (principal) largarPrincipal(R, p, pk.x, pk.y);
        pega = true; pegouTroca = true; p.alt = null; p.weapon = pk.w;
        p.ammo = pk.ammo !== undefined ? pk.ammo : WEAPONS[pk.w].ammo;
        if (pk.w === 'laser') { pk.holder = p.id; p.ammo = Infinity; p.bat = 1; p.lock = false; }
      }
      if (!pega) continue;
      pk.alive = false; pk.t = pk.drop ? Infinity : pk.w === 'laser' ? Infinity : 8 + Math.random() * 8; if (pk.drop) pk.gone = true;
      R.events.push({ t: 'pick', id: p.id, w: pk.w });
    }
  }
  if (querTrocar && !pegouTroca) {
    if (p.weapon !== 'pistol') { p.alt = { w: p.weapon, ammo: p.ammo }; p.weapon = 'pistol'; p.ammo = Infinity; }
    else if (p.alt) { p.weapon = p.alt.w; p.ammo = p.alt.ammo; p.alt = null; }
  }
  if (p.y > R.map.h + 200) damage(R, p, 999, p.id, 'queda');
}
function stepBullets(R) {
  const out = [];
  for (const b of R.bullets) {
    let alive = true;
    for (let s = 0; s < 4 && alive; s++) {
      b.x += b.vx * DT / 4; b.y += b.vy * DT / 4;
      if (b.flame) { b.vx *= 0.985; b.vy = b.vy * 0.985 - 30 * DT; }
      if (pointSolid(R, b.x, b.y)) { alive = false; if (b.flame) break; if (b.rocket) blast(R, b.x - b.vx * DT / 4, b.y - b.vy * DT / 4, b.o, 'rojão'); else R.events.push({ t: 'spark', x: b.x, y: b.y }); break; }
      for (const p of R.players.values()) {
        if (p.dead || p.id === b.o) continue;
        const o = R.players.get(b.o);
        if (R.mode === 'times' && o && o.team === p.team) continue;   // bala passa pelo colega
        if (b.x > p.x && b.x < p.x + PW && b.y > p.y && b.y < p.y + PH) {
          if (b.rocket) { blast(R, b.x, b.y, b.o, 'rojão (em cheio)'); alive = false; break; }
          if (b.flame) { if (!b.hit.has(p.id)) { b.hit.add(p.id); damage(R, p, b.dmg, b.o, 'lança-chamas'); p.burn = 3; p.burnBy = b.o; } continue; }
          const head = b.y < p.y + 12;
          damage(R, p, b.dmg * (head ? 1.6 : 1), b.o, b.w + (head ? ' (cabeça)' : ''));
          R.events.push({ t: 'blood', x: b.x, y: b.y, v: p.id, o: b.o }); alive = false; break;
        }
      }
    }
    if (alive && (b.life -= DT) <= 0 && b.rocket) { blast(R, b.x, b.y, b.o, 'rojão'); alive = false; }
    if (alive && b.life > 0) out.push(b);
  }
  R.bullets = out;
}
// explosão de fogo do rojão: área bem maior que a granada
function blast(R, x, y, o, how) {
  R.events.push({ t: 'boom', x, y, f: 1 });
  const O = R.players.get(o);
  for (const p of R.players.values()) {
    if (R.mode === 'times' && O && O !== p && O.team === p.team) continue;
    const d = Math.hypot(p.x + PW / 2 - x, p.y + PH / 2 - y);
    if (d < 250) { damage(R, p, (p.id === o ? 0.5 : 1) * (115 * (1 - d / 250) + 20), o, how); p.vx += (p.x + PW / 2 - x) * 5; p.vy -= 380; }
  }
}
function explode(R, g) {
  R.events.push({ t: 'boom', x: g.x, y: g.y });
  for (const p of R.players.values()) {
    const d = Math.hypot(p.x + PW / 2 - g.x, p.y + PH / 2 - g.y);
    const o = R.players.get(g.o);
    if (R.mode === 'times' && o && o !== p && o.team === p.team) continue;
    if (d < 150) { damage(R, p, 95 * (1 - d / 150) + 10, g.o, g.direct === p.id ? 'granada (em cheio)' : 'granada'); p.vx += (p.x + PW / 2 - g.x) * 4; p.vy -= 300; }
  }
}
function stepGrenades(R) {
  const out = [];
  for (const g of R.grenades) {
    g.vy += 1300 * DT; g.age = (g.age || 0) + DT;
    let hit = false;
    for (let s = 0; s < 4 && !hit; s++) {
      g.x += g.vx * DT / 4; g.y += g.vy * DT / 4;
      if (pointSolid(R, g.x, g.y)) { hit = true; break; }
      const o = R.players.get(g.o);
      for (const p of R.players.values()) {
        if (p.dead || (p.id === g.o && g.age < 0.35)) continue;
        if (R.mode === 'times' && o && o !== p && o.team === p.team) continue;
        if (g.x > p.x - 4 && g.x < p.x + PW + 4 && g.y > p.y - 4 && g.y < p.y + PH + 4) { hit = true; g.direct = p.id; damage(R, p, 25, g.o, 'granada (em cheio)'); break; }
      }
    }
    if (hit || g.y > R.map.h + 100 || (g.fuse -= DT) <= 0) explode(R, g); else out.push(g);
  }
  R.grenades = out;
}

// ---------- vagas: humanos entram, robôs completam ----------
function teamCount(R, team, bot) { return [...R.players.values()].filter(p => p.team === team && (bot === undefined || !!p.bot === bot)).length; }
// ---------- visual do boneco ----------
const HEX = /^#[0-9a-f]{6}$/i;
const LOOK_LIMITS = [4, 0, 0, 0, 5, 0, 5, 4, 2, 5]; // suit, c1, c2, skin, hair, hairC, head, eyes, cape, emb
function cleanLook(str) {
  const a = String(str || '').split(',').slice(0, 10);
  if (a.length < 10) return '';
  return a.map((v, i) => LOOK_LIMITS[i] ? String(Math.max(0, Math.min(LOOK_LIMITS[i] - 1, v | 0))) : (HEX.test(v) ? v : '#888888')).join(',');
}
const BOT_PALETTE = ['#e23b3b','#2f7de1','#f2c12e','#9b4de0','#1fb5a4','#ff7a1a','#e84a9b','#6fcf3c','#ffffff','#222222','#3a4fb8','#b8322a'];
const SKINS = ['#f1c9a5','#d9a47a','#c99067','#a56d45','#7a4b2c','#5a3520'];
const HAIRS = ['#1b1410','#3b2a1e','#7a4a22','#d8b262','#b5341f','#e8e3d8','#2f6fd8'];
const pick = a => a[Math.random() * a.length | 0];
function botLook(R) {
  const used = new Set([...R.players.values()].map(p => (p.look || '').split(',')[1]));
  const free = BOT_PALETTE.filter(c => !used.has(c));
  const c1 = free.length ? pick(free) : pick(BOT_PALETTE);
  let c2 = pick(BOT_PALETTE); while (c2 === c1) c2 = pick(BOT_PALETTE);
  const suit = Math.random() * 4 | 0;
  const head = suit === 2 ? 4 : suit === 0 ? 1 : pick([0, 2, 3, 1]);
  return [suit, c1, c2, pick(SKINS), 1 + (Math.random() * 4 | 0), pick(HAIRS), head, suit === 3 ? 2 : pick([0, 1, 2, 3]), suit === 1 ? 1 : 0, suit === 1 ? 1 + (Math.random() * 4 | 0) : 0].join(',');
}

function addPlayer(R, base) {
  const p = Object.assign({ id: nextId++, kills: 0, deaths: 0, input: { ang: 0 } }, base);
  if (!p.look) p.look = botLook(R);
  if (R.mode === 'times') {
    if (!p.team) {
      const ha = teamCount(R, 'A', false), hb = teamCount(R, 'B', false);
      p.team = ha < hb ? 'A' : hb < ha ? 'B' : (teamCount(R, 'A') <= teamCount(R, 'B') ? 'A' : 'B');
    }
    p.color = TEAM_COLORS[p.team];
  } else { p.team = ''; p.color = FFA_COLORS[p.id % FFA_COLORS.length]; }
  spawn(R, p); R.players.set(p.id, p); return p;
}
function balance(R) {
  const usedNames = new Set([...R.players.values()].map(p => p.name));
  const freeName = () => (BOT_NAMES.find(n => !usedNames.has(n + ' [BOT]')) || 'Robô') + ' [BOT]';
  const teams = R.mode === 'times' ? ['A', 'B'] : [''];
  const per = R.mode === 'times' ? R.size : R.size;
  for (const t of teams) {
    let total = teamCount(R, t);
    while (total > per) {                       // tira robô quando entra gente
      const bot = [...R.players.values()].find(p => p.bot && p.team === t);
      if (!bot) break; dropLaser(R, bot); R.players.delete(bot.id); total--;
    }
    while (total < per) { const n = freeName(); usedNames.add(n); addPlayer(R, { bot: true, name: n, team: t || undefined }); total++; }
  }
}
function canJoin(R) {
  if (R.mode === 'times') return teamCount(R, 'A', false) < R.size || teamCount(R, 'B', false) < R.size;
  return humans(R).length < R.size;
}

// ---------- fim de partida e troca de campo ----------
function endMatch(R) {
  if (R.mode === 'times') {
    R.winner = R.score.A > R.score.B ? 'Time VERDE' : R.score.B > R.score.A ? 'Time LARANJA' : 'Empate';
  } else {
    const best = [...R.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)[0];
    R.winner = best ? best.name : '';
  }
  R.rodada = (R.rodada || 0) + 1; R.serie = R.serie || {};
  if (R.winner && R.winner !== 'Empate') R.serie[R.winner] = (R.serie[R.winner] || 0) + 1;
  R.inter = VOTO_SECS; R.votos = new Set(); R.bullets = []; R.grenades = [];
  R.events.push({ t: 'end', w: R.winner });
}
function nextArena(R) {   // revanche: outro mapa, sorteado
  const outros = MAPS.filter(m => m !== R.m); R.m = outros[Math.floor(Math.random() * outros.length)];
  R.map = { w: R.m.w, h: R.m.h, id: R.m.id, name: R.m.name }; R.rects = R.m.rects;
  R.score = { A: 0, B: 0 }; R.left = R.duration; R.winner = ''; sortearTrilha(R);
  R.pickups = R.pickups.filter(pk => !pk.drop);
  for (const pk of R.pickups) if (!pk.special) respawnPickup(R, pk);
  for (const p of R.players.values()) { p.kills = 0; p.deaths = 0; p.armas = {}; spawn(R, p); }
  placeLaser(R);
  const msg = JSON.stringify({ t: 'map', map: R.map, rects: R.rects, room: roomInfo(R), music: R.track });
  for (const p of R.players.values()) if (!p.bot && p.ws.readyState === 1) p.ws.send(msg);
}

function armaTop(p) { let m = '', n = 0; for (const w in p.armas || {}) if (p.armas[w] > n) { n = p.armas[w]; m = w; } return m; }
function despedir(R, p) {   // manda de volta para a tela inicial
  if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify({ t: 'bye' }));
}
const VOTO_SECS = 20;

// ---------- laço ----------
function tickRoom(R) {
  if (R.wait > 0) {   // esperando jogadores: ninguém se mexe, o relógio da partida não corre
    if (humans(R).length >= R.capacity) R.wait = Math.min(R.wait, 3);
    if ((R.wait -= DT) <= 0) { R.wait = 0; R.left = R.duration; for (const p of R.players.values()) spawn(R, p); R.events.push({ t: 'go' }); }
  }
  if (R.inter > 0) {   // fim da rodada: cada um escolhe Revanche ou Sair
    const hs = humans(R), todos = hs.length && hs.every(p => R.votos.has(p.id));
    if ((R.inter -= DT) <= 0 || todos) {
      R.inter = 0;
      if (R.votos.size) { for (const p of hs) if (!R.votos.has(p.id)) despedir(R, p); nextArena(R); R.events.push({ t: 'go' }); }
      else { for (const p of hs) despedir(R, p); rooms.delete(R.id); return; }
    }
  }
  else if (R.wait <= 0) { if ((R.left -= DT) <= 0) endMatch(R); }
  if (R.inter <= 0 && R.wait <= 0) for (const p of R.players.values()) stepPlayer(R, p);
  stepBullets(R); stepGrenades(R);
  for (const pk of R.pickups) { if (pk.drop && pk.alive && (pk.ttl -= DT) <= 0) pk.gone = true; else if (!pk.drop && !pk.alive && (pk.t -= DT) <= 0) respawnPickup(R, pk); }
  if (R.pickups.some(pk => pk.gone)) R.pickups = R.pickups.filter(pk => !pk.gone);
  const snap = JSON.stringify({
    t: 'state',
    p: [...R.players.values()].map(p => [p.id, Math.round(p.x), Math.round(p.y), +p.input.ang.toFixed(2), p.hp | 0,
      +p.fuel.toFixed(2), p.dead ? 1 : 0, p.jet ? 1 : 0, p.weapon, p.weapon === 'laser' ? Math.round((p.bat ?? 1) * 100) + (p.lock ? 1000 : 0) : p.ammo === Infinity ? -1 : p.weapon === 'chamas' ? Math.ceil(p.ammo / 32) : p.ammo, p.gren, p.kills, p.deaths,
      p.inv > 0 ? 1 : 0, p.burn > 0 ? 2 : p.hitT > 0 ? 1 : 0, p.dead ? Math.ceil(p.respawn) : 0, p.color, p.name, p.team, p.bot ? 1 : 0, p.look, p.alt ? p.alt.w : '', p.dual ? 1 : 0, armaTop(p)]),
    b: R.bullets.map(b => [Math.round(b.x), Math.round(b.y), Math.round(b.vx / 60), Math.round(b.vy / 60), b.w === 'laser' ? 1 : b.rocket ? 2 : b.flame ? 3 : 0, b.flame ? +(0.42 - b.life).toFixed(2) : 0]),
    g: R.grenades.map(g => [Math.round(g.x), Math.round(g.y)]),
    k: R.pickups.filter(p => p.alive).map(p => [p.id, p.x, p.y, p.w]),
    e: R.events, s: R.score, r: Math.max(0, Math.ceil(R.left)), im: Math.ceil(R.inter), w: R.winner, wt: Math.ceil(R.wait), host: R.host, rod: R.rodada || 0, serie: R.serie || {}, votos: R.votos ? [...R.votos] : [], hum: humans(R).map(p => p.name), cap: R.capacity,
  });
  R.events = [];
  for (const p of R.players.values()) if (!p.bot && p.ws.readyState === 1) p.ws.send(snap);
}
setInterval(() => { for (const R of rooms.values()) tickRoom(R); }, 1000 / TICK);

// ---------- rede ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  if (req.url === '/salas') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ salas: [...rooms.values()].filter(canJoin).map(roomInfo), campos: MAPS.map(m => ({ id: m.id, name: m.name })) }));
  }
  const f = path.join(__dirname, 'public', req.url === '/' ? 'index.html' : path.normalize(req.url.split('?')[0]).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('nao encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(data);
  });
});
const wss = new WebSocketServer({ server });
wss.on('connection', ws => {
  let p = null, R = null;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join' && !p) {
      const name = String(m.name || 'Operador').replace(/[<>]/g, '').slice(0, 14) || 'Operador';
      if (m.room) { R = rooms.get(m.room | 0); if (!R || !canJoin(R)) { ws.send(JSON.stringify({ t: 'full' })); R = null; return; } }
      else R = createRoom(m.create || {});
      p = addPlayer(R, { ws, name, bot: false, look: cleanLook(m.look) });
      if (!R.host || !R.players.has(R.host) || R.players.get(R.host).bot) R.host = p.id;
      balance(R);
      ws.send(JSON.stringify({ t: 'hello', id: p.id, map: R.map, rects: R.rects, room: roomInfo(R), music: R.track }));
      R.events.push({ t: 'join', n: name });
    } else if (m.t === 'revanche' && p && R && R.inter > 0) { R.votos.add(p.id);
    } else if (m.t === 'start' && p && R && R.host === p.id && R.wait > 0) { R.wait = Math.min(R.wait, 3);
    } else if (m.t === 'in' && p) {
      p.input = { l: !!m.l, r: !!m.r, mx: Math.max(-1, Math.min(1, Number(m.mx) || 0)), u: Math.max(0, Math.min(1, Number(m.u) || 0)), fire: !!m.f, gid: m.gid | 0, gp: Number(m.gp) || 0, ang: Number(m.a) || 0, sw: m.sw | 0 };
      if (p.lastSw === undefined) p.lastSw = m.sw | 0;
      if (p.lastGid === undefined) p.lastGid = m.gid | 0;
    }
  });
  ws.on('close', () => {
    if (!p || !R) return;
    dropLaser(R, p); R.players.delete(p.id); R.events.push({ t: 'leave', n: p.name });
    if (!humans(R).length) rooms.delete(R.id); else { balance(R); if (R.host === p.id) R.host = humans(R)[0].id; }
  });
});
server.listen(PORT, () => console.log(`Esquadrão Jet rodando em http://localhost:${PORT}`));
