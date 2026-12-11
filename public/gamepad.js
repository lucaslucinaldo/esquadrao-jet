// Controle (PS5, PS4, Xbox) pela Gamepad API do navegador.
// Na partida: analógico esquerdo anda, direito mira, R2 atira, L2/✕ jetpack, R1 granada (segura = carrega),
// touchpad placar, Options pergunta se quer sair. Nas telas do começo: direcional/analógico escolhe, ✕ confirma.
const PAD = { on:false, mx:0, jet:0, fire:false, gren:false, ang:0, aimX:1, aimY:0, usando:false, nome:'' };
(function(){
  const DZ = 0.22, prev = {};
  const dz = v => Math.abs(v) < DZ ? 0 : (v - Math.sign(v)*DZ) / (1-DZ);
  const pega = () => { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected) return g; return null; };
  const btn = (g,i) => g.buttons[i] ? g.buttons[i].value : 0;
  const pressionou = (g,i) => { const v = btn(g,i) > .5, antes = prev[i]; prev[i] = v; return v && !antes; };

  addEventListener('gamepadconnected', e => { PAD.nome = e.gamepad.id; avisar('🎮 Controle conectado'); });
  addEventListener('gamepaddisconnected', () => { PAD.on=false; PAD.usando=false; avisar('Controle desconectado'); });
  addEventListener('mousemove', () => { PAD.usando = false; });
  addEventListener('keydown', () => { PAD.usando = false; });

  function avisar(txt){ let el = document.getElementById('padAviso');
    if (!el){ el = document.createElement('div'); el.id='padAviso'; document.body.appendChild(el); }
    el.textContent = txt; el.classList.add('vis'); clearTimeout(el._t); el._t = setTimeout(()=>el.classList.remove('vis'), 2200); }

  // vibração (funciona no Chrome; no Safari pode não funcionar)
  PAD.vibrar = (forte, fraco, ms) => { const g = pega(); if (!g || !PAD.usando) return;
    const va = g.vibrationActuator; if (va && va.playEffect) va.playEffect('dual-rumble', {duration:ms, strongMagnitude:forte, weakMagnitude:fraco}).catch(()=>{}); };

  // ---------- navegação nas telas do começo ----------
  let foco = null;
  function alvos(){
    const raiz = document.getElementById('sairBox').style.display==='flex' ? document.getElementById('sairBox') : document.getElementById('entrada');
    if (raiz.style.display==='none') return [];
    return [...raiz.querySelectorAll('button, .campo, .opt, .anel, input')].filter(el => el.offsetParent !== null && el.getBoundingClientRect().width > 0);
  }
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
  function menu(g){
    const ax = dz(g.axes[0]||0), ay = dz(g.axes[1]||0);
    const dx = btn(g,15)>.5 ? 1 : btn(g,14)>.5 ? -1 : Math.abs(ax)>.5 ? Math.sign(ax) : 0;
    const dy = btn(g,13)>.5 ? 1 : btn(g,12)>.5 ? -1 : Math.abs(ay)>.5 ? Math.sign(ay) : 0;
    const agora = performance.now();
    if (dx || dy){ if (agora > repete){ PAD.usando = true; mover(dy ? 0 : dx, dy); repete = agora + (repete ? 170 : 300); } } else repete = 0;
    if (pressionou(g,0)){ PAD.usando = true; if (!foco || !alvos().includes(foco)) mover(0,1); else if (foco.tagName==='INPUT') foco.focus(); else foco.click(); }
    if (pressionou(g,1) && document.getElementById('sairBox').style.display==='flex') document.getElementById('ficar').click();
  }

  // ---------- partida ----------
  function partida(g){
    const sx = dz(g.axes[0]||0), rx = dz(g.axes[2]||0), ry = dz(g.axes[3]||0);
    const dpad = btn(g,15)>.5 ? 1 : btn(g,14)>.5 ? -1 : 0;
    const l2 = btn(g,6), cruz = btn(g,0) > .5 ? 1 : 0;
    const algo = Math.abs(sx)>0 || Math.hypot(rx,ry)>0 || btn(g,7)>.2 || l2>.1 || cruz || btn(g,5)>.5 || dpad;
    if (algo) PAD.usando = true;
    PAD.mx = dpad || sx;
    PAD.jet = Math.max(l2 > .08 ? .35 + l2*.65 : 0, cruz);
    PAD.fire = btn(g,7) > .3;
    PAD.gren = btn(g,5) > .5;
    if (Math.hypot(rx, ry) > .25){ PAD.aimX = rx; PAD.aimY = ry; }
    PAD.ang = Math.atan2(PAD.aimY, PAD.aimX);
    // ajuda de mira leve: puxa um pouco para o inimigo mais perto da direção da mira
    if (PAD.usando && latest && myId){ const me = latest.p.get(myId);
      if (me && !me.dead){ let alvo = null, menor = .2;
        for (const p of latest.p.values()){ if (p.id===myId || p.dead || (me.team && p.team===me.team)) continue;
          const dx = p.x - me.x, dy = (p.y - me.y), d = Math.hypot(dx,dy); if (d > 750) continue;
          let dif = Math.atan2(dy, dx) - PAD.ang; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
          if (Math.abs(dif) < menor){ menor = Math.abs(dif); alvo = dif; } }
        if (alvo !== null) PAD.ang += alvo * .45; } }
    showBoard = btn(g,17) > .5 || btn(g,8) > .5 || (typeof keys!=='undefined' && keys.Tab);
    if (pressionou(g,9)) sairBox.style.display==='flex' ? fecharSair() : abrirSair();
    if (pressionou(g,3)) trocarSom();
  }

  function laco(){
    const g = pega(); PAD.on = !!g;
    if (g){
      const naPartida = ws && ws.readyState===1;
      if (naPartida && document.getElementById('sairBox').style.display!=='flex'){ if (foco){ foco.classList.remove('padfoco'); foco=null; } partida(g); }
      else { PAD.mx=0; PAD.jet=0; PAD.fire=false; PAD.gren=false; menu(g); }
    }
    requestAnimationFrame(laco);
  }
  laco();
})();
