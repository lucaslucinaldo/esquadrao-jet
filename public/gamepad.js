// Controle (PS5, PS4, Xbox) pela Gamepad API do navegador.
// Padrão: analógico esquerdo anda (para cima = jetpack), analógico direito mira, R2 ou ✕ atira,
// L2 ou L1 jetpack, R1 granada (segura = carrega), touchpad placar, △ som, Options sair.
// Os botões podem ser trocados na tela "🎮 Controle".
const PAD = { on:false, mx:0, jet:0, fire:false, gren:false, ang:0, aimX:1, aimY:0, aimMag:1, usando:false, nome:'' };
(function(){
  const DZ = 0.18;
  const dz = v => Math.abs(v) < DZ ? 0 : (v - Math.sign(v)*DZ) / (1-DZ);

  // ---------- leitura no formato padrão, seja qual for o controle ----------
  // nomes dos botões no formato padrão (Gamepad API "standard")
  const NOMES_PS = ['✕','◯','▢','△','L1','R1','L2','R2','Create','Options','L3','R3','↑','↓','←','→','PS','Touchpad'];
  const NOMES_XB = ['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→','Xbox','—'];
  const ehXbox = id => /xbox|045e|xinput/i.test(id||'');
  PAD.nomeBotao = i => (ehXbox(PAD.nome) ? NOMES_XB : NOMES_PS)[i] || ('Botão '+i);

  function ler(g){
    const b = i => { const x = g.buttons[i]; return x ? (typeof x === 'object' ? x.value : x) : 0; };
    if (g.mapping === 'standard') {
      return { bt: Array.from({length: Math.max(18, g.buttons.length)}, (_, i) => b(i)), lx: g.axes[0]||0, ly: g.axes[1]||0, rx: g.axes[2]||0, ry: g.axes[3]||0 };
    }
    // sem mapa padrão (DualSense/DualShock em alguns navegadores do Mac): converte
    const sony = /054c|sony|dualsense|dualshock|wireless controller/i.test(g.id||'');
    const ax = i => g.axes[i] || 0, trig = i => g.axes.length > i ? (ax(i) + 1) / 2 : 0;
    const bt = new Array(18).fill(0);
    if (sony) {
      bt[0]=b(1); bt[1]=b(2); bt[2]=b(0); bt[3]=b(3); bt[4]=b(4); bt[5]=b(5);
      bt[6]=Math.max(b(6), trig(3)); bt[7]=Math.max(b(7), trig(4)); bt[8]=b(8); bt[9]=b(9); bt[10]=b(10); bt[11]=b(11); bt[16]=b(12); bt[17]=b(13);
      const hat = g.axes.length > 9 ? ax(9) : 9;   // direcional como "hat" (-1 cima … 1)
      if (hat < 1.1) { const d = Math.round((hat + 1) / 2 * 7); bt[12] = [0,1,7].includes(d)?1:0; bt[15] = [1,2,3].includes(d)?1:0; bt[13] = [3,4,5].includes(d)?1:0; bt[14] = [5,6,7].includes(d)?1:0; }
      return { bt, lx: ax(0), ly: ax(1), rx: ax(2), ry: ax(5) };
    }
    for (let i = 0; i < Math.min(18, g.buttons.length); i++) bt[i] = b(i);
    return { bt, lx: ax(0), ly: ax(1), rx: ax(g.axes.length >= 5 ? 3 : 2), ry: ax(g.axes.length >= 5 ? 4 : 3) };
  }

  // ---------- botões configuráveis ----------
  const ACOES = [
    ['fire',  'Atirar',            [7, 0]],
    ['jet',   'Jetpack',           [6, 4, 2]],
    ['gren',  'Granada (segure)',  [5, 1]],
    ['board', 'Placar',            [17, 10]],
    ['troca', 'Trocar arma',       [3]],
    ['som',   'Som',               [11]],
    ['sair',  'Sair / pausa',      [9, 8]],
  ];
  const PADRAO = Object.fromEntries(ACOES.map(a => [a[0], a[2]]));
  let MAPA; try { MAPA = Object.assign({}, PADRAO, JSON.parse(localStorage.padMapa3 || '{}')); } catch { MAPA = { ...PADRAO }; }
  const salvar = () => { localStorage.padMapa3 = JSON.stringify(MAPA); };
  const val = (e, acao) => Math.max(0, ...MAPA[acao].map(i => e.bt[i] || 0));

  const pega = () => { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected) return g; return null; };
  const prev = {};
  const pressionou = (chave, v) => { const ant = prev[chave]; prev[chave] = v; return v && !ant; };

  addEventListener('gamepadconnected', e => { PAD.nome = e.gamepad.id; avisar('🎮 Controle conectado'); });
  addEventListener('gamepaddisconnected', () => { PAD.on=false; PAD.usando=false; avisar('Controle desconectado'); });
  // o mouse só toma o lugar do controle se for mexido de verdade (tremidinha do trackpad não conta)
  let mAcum = 0, mUlt = null;
  addEventListener('mousemove', e => { if (!PAD.usando) return; if (mUlt) mAcum += Math.hypot(e.clientX-mUlt[0], e.clientY-mUlt[1]); mUlt = [e.clientX, e.clientY]; if (mAcum > 60) { PAD.usando = false; mAcum = 0; } });
  addEventListener('mousedown', () => { PAD.usando = false; });
  addEventListener('keydown', e => { if (!['Escape','Tab'].includes(e.code)) PAD.usando = false; });

  function avisar(txt){ let el = document.getElementById('padAviso');
    if (!el){ el = document.createElement('div'); el.id='padAviso'; document.body.appendChild(el); }
    el.textContent = txt; el.classList.add('vis'); clearTimeout(el._t); el._t = setTimeout(()=>el.classList.remove('vis'), 2200); }

  PAD.vibrar = (forte, fraco, ms) => { const g = pega(); if (!g || !PAD.usando) return;
    const va = g.vibrationActuator; if (va && va.playEffect) va.playEffect('dual-rumble', {duration:ms, strongMagnitude:forte, weakMagnitude:fraco}).catch(()=>{}); };

  // ---------- tela "🎮 Controle" ----------
  const cfg = document.createElement('div'); cfg.id = 'padCfg';
  cfg.innerHTML = `<div class="padCard"><b>🎮 Controle</b><p class="padSub" id="padNome">Conecte o controle e aperte qualquer botão.</p>
    <div class="padTeste"><div><canvas id="padStickL" width="90" height="90"></canvas><span>Andar</span></div><div><canvas id="padStickR" width="90" height="90"></canvas><span>Mirar</span></div></div>
    <div class="padLinha"><span>Atirar empurrando o analógico direito até o fim</span><button id="padAuto"></button></div>
    <div id="padLista"></div>
    <div class="padRodape"><button id="padPadrao">Restaurar padrão</button><button id="padFechar" class="padOk">Pronto</button></div>
    <small>Para trocar: clique em <b>Trocar</b> e aperte o botão do controle.</small></div>`;
  document.body.appendChild(cfg);
  let esperando = null;   // ação esperando um botão novo
  function montarLista(){
    document.getElementById('padLista').innerHTML = ACOES.map(([k, nome]) =>
      `<div class="padLinha"><span>${nome}</span><b>${esperando===k ? 'aperte um botão…' : (MAPA[k].map(PAD.nomeBotao).join(' ou ') || 'nenhum')}</b><button data-k="${k}">Trocar</button></div>`).join('');
    document.querySelectorAll('#padLista button').forEach(b => b.onclick = () => { esperando = b.dataset.k; montarLista(); });
  }
  const btAuto = () => { document.getElementById('padAuto').textContent = localStorage.padAutoTiro !== '0' ? 'Ligado' : 'Desligado'; };
  PAD.abrirConfig = () => { cfg.style.display = 'flex'; esperando = null; montarLista(); btAuto(); };
  document.getElementById('padAuto').onclick = () => { localStorage.padAutoTiro = localStorage.padAutoTiro !== '0' ? '0' : '1'; btAuto(); };
  document.getElementById('padFechar').onclick = () => { cfg.style.display = 'none'; esperando = null; };
  document.getElementById('padPadrao').onclick = () => { MAPA = { ...PADRAO }; salvar(); montarLista(); localStorage.padAutoTiro = '1'; btAuto(); };
  function desenharStick(id, x, y){ const c = document.getElementById(id).getContext('2d');
    c.clearRect(0,0,90,90); c.strokeStyle='#4a5a38'; c.lineWidth=3; c.beginPath(); c.arc(45,45,38,0,6.28); c.stroke();
    c.fillStyle = Math.hypot(x,y) > DZ ? '#e9f59a' : '#7d8a68'; c.beginPath(); c.arc(45+x*32, 45+y*32, 10, 0, 6.28); c.fill(); }
  let antesCfg = [];
  function telaConfig(e){
    document.getElementById('padNome').textContent = PAD.nome ? '✔ ' + PAD.nome.replace(/\(.*?\)/g,'').trim().slice(0,48) : 'Conecte o controle e aperte qualquer botão.';
    desenharStick('padStickL', e.lx, e.ly); desenharStick('padStickR', e.rx, e.ry);
    if (esperando) { for (let i = 0; i < e.bt.length; i++) if (e.bt[i] > .6 && !(antesCfg[i] > .6)) { for (const k in MAPA) MAPA[k] = MAPA[k].filter(x => x !== i); MAPA[esperando] = [i]; salvar(); esperando = null; montarLista(); break; } }
    antesCfg = e.bt.slice();
  }

  // ---------- navegação nas telas do começo ----------
  let foco = null;
  function raizMenu(){
    if (cfg.style.display === 'flex') return cfg;
    const s = document.getElementById('sairBox'); if (s.style.display === 'flex') return s;
    const st = document.getElementById('startBtn'); if (st && st.style.display === 'block') return null;
    const ent = document.getElementById('entrada'); return ent.style.display === 'none' ? null : ent;
  }
  function alvos(){ const r = raizMenu(); if (!r) return [];
    return [...r.querySelectorAll('button, .campo, .opt, .anel, input')].filter(el => el.offsetParent !== null && el.getBoundingClientRect().width > 0); }
  function focar(el){ if (foco) foco.classList.remove('padfoco'); foco = el; if (el){ el.classList.add('padfoco'); el.scrollIntoView({block:'nearest', behavior:'smooth'}); } }
  function mover(dx, dy){
    const lista = alvos(); if (!lista.length) return;
    if (!foco || !lista.includes(foco)) return focar(lista[0]);
    const a = foco.getBoundingClientRect(), ax = a.left+a.width/2, ay = a.top+a.height/2;
    let melhor = null, nota = 1e9;
    for (const el of lista){ if (el===foco) continue; const b = el.getBoundingClientRect(), bx = b.left+b.width/2, by = b.top+b.height/2;
      const px = bx-ax, py = by-ay, frente = px*dx + py*dy; if (frente <= 4) continue;
      const lado = Math.abs(px*dy) + Math.abs(py*dx), n = frente + lado*2.5; if (n < nota){ nota = n; melhor = el; } }
    if (melhor) focar(melhor);
  }
  let repete = 0;
  function menu(e){
    if (cfg.style.display === 'flex') { telaConfig(e); if (esperando) return; }
    const ax = dz(e.lx), ay = dz(e.ly);
    const dx = e.bt[15]>.5 ? 1 : e.bt[14]>.5 ? -1 : Math.abs(ax)>.5 ? Math.sign(ax) : 0;
    const dy = e.bt[13]>.5 ? 1 : e.bt[12]>.5 ? -1 : Math.abs(ay)>.5 ? Math.sign(ay) : 0;
    const agora = performance.now();
    if (dx || dy){ if (agora > repete){ PAD.usando = true; mover(dy ? 0 : dx, dy); repete = agora + (repete ? 170 : 300); } } else repete = 0;
    if (pressionou('m0', e.bt[0] > .5)){ PAD.usando = true; if (!foco || !alvos().includes(foco)) mover(0,1); else if (foco.tagName==='INPUT') foco.focus(); else foco.click(); }
    if (pressionou('m9', e.bt[9] > .5 || e.bt[8] > .5) && document.getElementById('sairBox').style.display==='flex') document.getElementById('ficar').click();
    if (pressionou('m1', e.bt[1] > .5)){ if (document.getElementById('sairBox').style.display==='flex') document.getElementById('ficar').click(); else if (cfg.style.display==='flex') document.getElementById('padFechar').click(); }
  }

  // ---------- partida ----------
  function partida(e){
    const lx = dz(e.lx), ly = dz(e.ly), rx = dz(e.rx), ry = dz(e.ry);
    const dpad = e.bt[15]>.5 ? 1 : e.bt[14]>.5 ? -1 : 0;
    const jetB = val(e, 'jet'), fire = val(e, 'fire'), gren = val(e, 'gren');
    const algo = Math.abs(lx) > 0 || Math.abs(ly) > 0 || Math.hypot(rx,ry) > 0 || jetB > .1 || fire > .2 || gren > .5 || dpad || e.bt[12] > .5;
    if (algo) PAD.usando = true;
    // sala de espera: o dono começa com ✕ ou Options
    const st = document.getElementById('startBtn');
    const pb = document.getElementById('posterBox');
    if (pb && pb.style.display === 'flex') { if (pressionou('pb0', e.bt[0] > .5 || e.bt[9] > .5)) document.getElementById('posterOk').click(); return; }
    const rv = document.getElementById('fimBox');
    if (rv && rv.style.display === 'flex') { if (pressionou('rv0', e.bt[0] > .5)) document.getElementById('revBtn').click(); if (pressionou('rv1', e.bt[1] > .5 || e.bt[9] > .5)) document.getElementById('fimSair').click(); PAD.mx = 0; PAD.jet = 0; PAD.fire = false; PAD.gren = false; return; }
    if (st && st.style.display === 'block') { if (pressionou('st', e.bt[0] > .5 || e.bt[9] > .5)) st.click(); PAD.mx = 0; PAD.jet = 0; PAD.fire = false; PAD.gren = false; return; }
    PAD.mx = dpad || lx;
    // jetpack: botão (gatilho dosa a força) ou analógico esquerdo para cima / direcional para cima
    const subir = Math.max(ly < -0.45 ? Math.min(1, (-ly - 0.45) / 0.4 + 0.5) : 0, e.bt[12] > .5 ? 1 : 0);
    PAD.jet = Math.max(jetB > .08 ? .4 + jetB*.6 : 0, subir);
    PAD.autoTiro = localStorage.padAutoTiro !== '0';
    PAD.fire = fire > .3 || (PAD.autoTiro && Math.hypot(rx, ry) > .75);
    PAD.gren = gren > .5;
    const mag = Math.hypot(rx, ry);
    if (mag > .2){ PAD.aimX = rx; PAD.aimY = ry; PAD.aimMag = Math.min(1, mag); }
    else if (Math.abs(lx) > .3 && !PAD.fire) { PAD.aimX = Math.sign(lx); PAD.aimY = 0; PAD.aimMag = .6; }   // sem mirar: olha para onde anda
    PAD.ang = Math.atan2(PAD.aimY, PAD.aimX);
    // ajuda de mira leve: puxa um pouco para o inimigo mais perto da direção apontada
    if (PAD.usando && latest && myId){ const me = latest.p.get(myId);
      if (me && !me.dead){ let alvo = null, menor = .18;
        for (const p of latest.p.values()){ if (p.id===myId || p.dead || (me.team && p.team===me.team)) continue;
          const dx = p.x - me.x, dy = p.y - me.y; if (Math.hypot(dx,dy) > 800) continue;
          let dif = Math.atan2(dy, dx) - PAD.ang; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
          if (Math.abs(dif) < menor){ menor = Math.abs(dif); alvo = dif; } }
        if (alvo !== null) PAD.ang += alvo * .35; } }
    showBoard = val(e, 'board') > .5 || (typeof keys!=='undefined' && keys.Tab);
    if (pressionou('sair', val(e, 'sair') > .5)) { if (sairBox.style.display==='flex') fecharSair(); else { abrirSair(); PAD.fire = false; prev.m9 = true; prev.m0 = e.bt[0] > .5; focar(document.getElementById('sair')); } }
    if (pressionou('som', val(e, 'som') > .5)) trocarSom();
    if (pressionou('troca', val(e, 'troca') > .5)) trocarArma();
  }

  function laco(){
    const g = pega(); PAD.on = !!g;
    if (g){
      if (!PAD.nome) PAD.nome = g.id;
      const e = ler(g);
      const naPartida = ws && ws.readyState===1;
      if (naPartida && document.getElementById('sairBox').style.display!=='flex' && cfg.style.display!=='flex'){ if (foco){ foco.classList.remove('padfoco'); foco=null; } partida(e); }
      else { PAD.mx=0; PAD.jet=0; PAD.fire=false; PAD.gren=false; menu(e); }
    } else if (cfg.style.display === 'flex') { document.getElementById('padNome').textContent = 'Conecte o controle e aperte qualquer botão.'; }
    requestAnimationFrame(laco);
  }
  laco();
})();
