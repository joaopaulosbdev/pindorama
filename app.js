(function () {
  'use strict';
  const G = window.Pindorama, art = window.IslandBoard;
  const get = id => document.getElementById(id);
  const canvas = document.querySelector('canvas');
  const storeKey = 'pindorama-v1';
  const previousStoreKey = 'ilha-dos-colonizadores-v1';
  const names = { route: 'Caminho', post: 'Povoado', town: 'Metrópole' };
  let game = G.local(readSave(storeKey) ?? readSave(previousStoreKey) ?? G.create());
  let selected = null, timer;
  const phaseNames = { setupPost: 'Fundação', setupRoute: 'Fundação', roll: 'Produção', act: 'Expansão', won: 'Partida encerrada' };

  function readSave(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.version === 1 && saved.board?.tiles?.length === 19 && saved.board?.nodes?.length === 54) return saved;
    } catch { /* The game can run without browser storage. */ }
    return null;
  }
  function persist(s) {
    try { localStorage.setItem(storeKey, JSON.stringify(s)); } catch { /* Storage is optional. */ }
  }
  function swatch(key) {
    return '<span class="swatch" style="--terrain:' + art.palette[key].color + '" aria-hidden="true">' + art.palette[key].icon + '</span>';
  }
  let audio, master, noise;
  let soundOn = true;
  try { soundOn = localStorage.getItem('pindorama-dice-sound') !== 'off'; } catch {}
  function audioReady() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!soundOn || !Audio) return;
    try {
      if (!audio) {
        audio = new Audio();
        master = audio.createGain(); master.connect(audio.destination);
        noise = audio.createBuffer(1,Math.ceil(audio.sampleRate*.06),audio.sampleRate);
        const samples = noise.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
      }
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { /* Browser audio is optional. */ }
  }
  function diceClicks(duration,index,reduced) {
    if (!soundOn || !master || audio.state === 'closed') return;
    const now=audio.currentTime;
    for(const [fraction,strength] of (reduced ? [[0,.55]] : [[.37,1],[.69,.54],[.90,.26]])){
      const at=now+fraction*duration/1000+index*.008;
      const hit=audio.createBufferSource(), filter=audio.createBiquadFilter(), envelope=audio.createGain();
      hit.buffer=noise; filter.type='bandpass'; filter.frequency.value=1450+index*520; filter.Q.value=.9;
      envelope.gain.setValueAtTime(.52*strength,at);envelope.gain.exponentialRampToValueAtTime(.001,at+.045);
      hit.connect(filter).connect(envelope).connect(master);hit.start(at);hit.stop(at+.05);
      const body=audio.createOscillator(), decay=audio.createGain();
      body.frequency.setValueAtTime(420+index*80,at);body.frequency.exponentialRampToValueAtTime(155,at+.04);
      decay.gain.setValueAtTime(.12*strength,at);decay.gain.exponentialRampToValueAtTime(.001,at+.055);
      body.connect(decay).connect(master);body.start(at);body.stop(at+.06);
    }
  }
  const soundToggle=get('sound');
  function soundLabel(){
    soundToggle.textContent=soundOn?'Som ligado':'Som desligado';
    soundToggle.setAttribute('aria-pressed',String(soundOn));
  }
  soundToggle.addEventListener('click',()=>{
    soundOn=!soundOn;
    if(soundOn) audioReady();
    if(master) master.gain.value=soundOn?1:0;
    try {localStorage.setItem('pindorama-dice-sound',soundOn?'on':'off');} catch {}
    soundLabel();
  });
  document.addEventListener('click',audioReady);
  soundLabel();
  let rolling = false;
  async function showThrow(values) {
    audioReady();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      diceClicks(0,0,true);
      return;
    }
    const layer = document.createElement('div');
    layer.className = 'throw-layer';
    layer.setAttribute('aria-hidden', 'true');
    get('board').append(layer);
    const faces = ['⚀','⚁','⚂','⚃','⚄','⚅'];
    const angles = ['rotateY(0deg)', 'rotateY(90deg)', 'rotateX(90deg)',
      'rotateX(-90deg)', 'rotateY(-90deg)', 'rotateY(180deg)'];
    try {
      await Promise.all(values.map(async (value, index) => {
        const caster = document.createElement('div');
        caster.className = 'caster';
        const cube = document.createElement('div');
        cube.className = 'throw-cube';
        caster.append(cube);
        layer.append(caster);
        // Place the rolled face toward the viewer and its opposite on the back.
        const others = [1,2,3,4,5,6].filter(n => n !== value && n !== 7-value);
        const sides = [value, others[0], others[1], others[2], others[3], 7-value];
        sides.forEach((side, i) => {
          const face = document.createElement('span');
          face.textContent = faces[side-1];
          face.style.transform = angles[i] + ' translateZ(0.49em)';
          cube.append(face);
        });
        const sign = index ? 1 : -1;
        const duration = 940 + index * 120;
        diceClicks(duration,index,false);
        const startX = sign * (85 + Math.random()*36);
        const trajectory = [[0,startX,-96],[0.37,startX*.45,8],[0.54,startX*.27,-20],
          [0.69,startX*.13,6],[0.8,startX*.06,-4],[0.9,2*sign,2],[1,0,0]];
        const flight = caster.animate(trajectory.map(([offset,x,y], i) => ({
          offset, transform: 'translate('+x+'px,'+y+'px)',
          easing: i % 2 ? 'ease-out' : 'ease-in'
        })), { duration, fill:'forwards' });
        const rotation = cube.animate([
          {transform:'rotateX(580deg) rotateY('+sign*490+'deg)'},
          {transform:'rotateX(-13deg) rotateY('+sign*18+'deg)'}
        ], {duration, easing:'cubic-bezier(.18,.42,.32,1)', fill:'forwards'});
        await Promise.all([flight.finished, rotation.finished]);
      }));
      await new Promise(resolve => setTimeout(resolve, 330));
    } finally { layer.remove(); }
  }
  async function send(action, focusNext = false) {
    if (rolling) return;
    const s = game.snapshot();
    const result = game.submit({ actor: s.active, revision: s.revision, ...action });
    if (!result.ok) return;
    selected = null;
    persist(result.state);
    if (action.type === 'roll') {
      rolling = true;
      get('roll').disabled = true;
      try { await showThrow(result.state.dice); }
      finally { rolling = false; render(focusNext); }
      return;
    }
    render(focusNext);
  }
  function scheduleBot(s) {
    clearTimeout(timer);
    if (s.active === 0 || s.winner !== null) return;
    timer = setTimeout(() => {
      const current = game.snapshot();
      if (current.revision !== s.revision || current.active !== s.active) return;
      send(G.bot(current));
    }, s.phase === 'act' ? 390 : 510);
  }
  function summary(s, choosing, legalAmount) {
    if (s.winner !== null) return s.winner === 0
      ? ['Você venceu!', 'Sua expedição conquistou 10 pontos.']
      : [s.players[s.winner].name + ' venceu!', 'A expedição rival conquistou 10 pontos.'];
    if (s.active !== 0) return ['Vez de ' + s.players[s.active].name, 'Sua expedição volta a agir quando os adversários terminarem.'];
    if (s.phase === 'setupPost') return [s.setup ? 'Funde seu segundo povoado' : 'Funde seu primeiro povoado',
      'Escolha um cruzamento marcado no mapa. Somas como 6 e 8 saem com mais frequência que 2 ou 12.'];
    if (s.phase === 'setupRoute') return ['Trace um caminho', 'Escolha um dos losangos ao lado do povoado recém-fundado.'];
    if (s.phase === 'roll') return ['É a sua vez', 'Lance os dados para saber quais terrenos vão produzir.'];
    if (choosing) return ['Construir ' + names[choosing].toLowerCase(), legalAmount === 1 ? 'Selecione o local marcado no mapa.' : 'Escolha um dos ' + legalAmount + ' locais marcados no mapa.'];
    return ['Planeje sua expansão', 'Construa, troque recursos no entreposto ou encerre seu turno.'];
  }
  function renderTargets(s, kind) {
    const layer = get('targets');
    layer.replaceChildren();
    if (!kind) return 0;
    const locations = G.legal(s, kind);
    for (const id of locations) {
      const graph = kind === 'route' ? s.board.edges : s.board.nodes;
      const {x, y} = graph[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'target ' + kind;
      button.style.left = x / art.width * 100 + '%';
      button.style.top = y / art.height * 100 + '%';
      const adjacent = kind === 'route' ? [] : graph[id].tiles.map(t => s.board.tiles[t])
        .map(tile => G.labels[tile.kind] + (tile.number ? ' ' + tile.number : ''));
      const label = names[kind] + ' · posição ' + (id + 1) + (adjacent.length ? ' · ' + adjacent.join(', ') : '');
      button.setAttribute('aria-label', label);
      button.title = label;
      button.addEventListener('click', event => send({ type: 'build', kind, target: id }, event.detail === 0));
      layer.append(button);
    }
    return locations.length;
  }
  function render(focusNext = false) {
    const s = game.snapshot();
    const self = s.players[0], current = s.players[s.active];
    const human = s.active === 0 && s.winner === null;
    const isAction = human && s.phase === 'act';
    const kind = !human ? null : s.phase === 'setupPost' ? 'post' : s.phase === 'setupRoute' ? 'route' : isAction ? selected : null;
    art.draw(canvas, s);
    const amount = renderTargets(s, kind);
    const [heading, hint] = summary(s, kind, amount);
    get('turn-summary').innerHTML = '<h4>' + heading + '</h4><p>' + hint + '</p>';
    get('active').textContent = s.phase === 'won' ? 'Encerrado' : current.name;
    get('map-phase').textContent = phaseNames[s.phase];
    get('round').textContent = s.setup < s.players.length * 2 ? 'Fundação' : 'Rodada ' + s.round;
    get('players').innerHTML = s.players.map(p =>
      '<div class="player ' + (p.id === s.active && s.winner === null ? 'current' : '') + '" style="--player:' + p.color +
      '"><span class="avatar" aria-hidden="true">' + p.name[0] + '</span><div><strong>' + p.name + '</strong><small>' +
      G.hand(p) + ' recursos</small></div><span class="score">' + G.points(s, p.id) + ' / 10</span></div>'
    ).join('');
    get('cargo-count').textContent = G.hand(self) + ' no total';
    get('resources').innerHTML = G.resources.map(key => '<div class="resource">' + swatch(key) + '<strong>' +
      self.stock[key] + '</strong><small>' + G.labels[key] + '</small></div>').join('');
    get('deck-count').textContent = s.deck.length + ' no baralho';
    get('buy-card').disabled = !isAction || !G.canBuy(s);
    get('effects').textContent = [self.sheltered && 'Carga protegida do próximo temporal.', self.workParty && 'Mutirão pronto para a construção.', self.trailCrew && 'Expedição pronta para o próximo caminho.', self.contract && 'Contrato ativo: a próxima troca rende 3.'].filter(Boolean).join(' ');
    const hand = get('card-hand');
    hand.replaceChildren();
    for (const key of new Set(self.cards)) {
      const card = G.cards[key];
      const button = document.createElement('button');
      button.className = 'button ghost';
      button.disabled = !human || !G.canPlay(s,key);
      if (s.newCard === key && human && self.cards.filter(card => card === key).length === 1) button.title = 'Disponível no seu próximo turno';
      button.textContent = card.name + ' ×' + self.cards.filter(k => k === key).length + ' · ' + card.text;
      button.addEventListener('click', () => send({type:'playCard', card:key}));
      hand.append(button);
    }
    const dice = s.dice ?? [0, 0];
    const faces = ['–','⚀','⚁','⚂','⚃','⚄','⚅'];
    get('dice').innerHTML = dice.map(value => '<span class="die ' + (value ? 'rolled' : '') + '" aria-hidden="true">' + faces[value] +
      '</span>').join('') + '<span>' + (s.dice ? dice.join(' + ') + ' = ' + (dice[0] + dice[1]) : 'Dados por lançar') + '</span>';
    get('roll').disabled = !human || s.phase !== 'roll';
    get('end').disabled = !isAction;
    get('trade').textContent = 'Trocar no entreposto · 4 por ' + (self.contract ? 3 : 1);
    get('trade-rate').textContent = self.contract ? 'Receber 3' : 'Receber 1';
    get('trade-hint').textContent = self.contract ? 'Seu contrato rende três unidades do tipo escolhido.' : 'Entregue quatro recursos iguais e receba um de outro tipo.';
    get('trade').disabled = !isAction || G.resources.every(key => self.stock[key] < 4);
    get('build').replaceChildren();
    for (const [buildKind, price] of Object.entries(G.prices)) {
      const button = document.createElement('button');
      button.className = 'build-row' + (selected === buildKind ? ' selected' : '');
      button.disabled = !isAction || !G.affordable(self, buildKind) || !G.legal(s, buildKind).length;
      button.setAttribute('aria-pressed', String(selected === buildKind));
      button.title = Object.entries(price).map(([key, n]) => n + ' ' + G.labels[key]).join(', ');
      button.innerHTML = '<span>' + names[buildKind] + '</span><span class="costs">' + Object.entries(price)
        .map(([key,n]) => '<span class="cost" title="' + G.labels[key] + '">' + art.palette[key].icon + ' ' + n + '</span>').join('') + '</span>';
      button.setAttribute('aria-label', 'Construir ' + names[buildKind].toLowerCase() + '. Custo ' + button.title);
      button.addEventListener('click', event => {
        selected = selected === buildKind ? null : buildKind;
        render(event.detail === 0);
      });
      get('build').append(button);
    }
    const log = get('log');
    log.replaceChildren(...s.log.map(line => Object.assign(document.createElement('li'), {textContent: line})));
    if (focusNext) {
      const next = get('targets').firstElementChild || (s.phase === 'roll' ? get('roll') : isAction ? get('end') : null);
      next?.focus({preventScroll: true});
    }
    scheduleBot(s);
  }
  function options(select, keys) {
    select.replaceChildren(...keys.map(key => new Option(G.labels[key],key)));
  }
  get('buy-card').addEventListener('click', () => send({type:'buyCard'}));
  get('card-rules').innerHTML = Object.values(G.cards).map(card => '<dt><strong>' + card.name + ' ×' + card.count + '</strong></dt><dd>' + card.text + '</dd>').join('');
  const regions = { madeira:'Mata', argila:'Barreira', fibra:'Campina', grao:'Roça', pedra:'Serra', ermo:'Deserto' };
  get('legend').innerHTML = [...G.resources,'ermo'].map(key => '<div class="legend-item">' + swatch(key) + regions[key] + (key === 'ermo' ? '' : ' · ' + G.labels[key]) + '</div>').join('');
  get('roll').addEventListener('click', () => send({type:'roll'}));
  get('end').addEventListener('click', () => send({type:'end'}));
  get('help').addEventListener('click', () => get('help-dialog').showModal());
  get('reset').addEventListener('click', () => get('reset-dialog').showModal());
  get('confirm-reset').addEventListener('click', () => {
    get('reset-dialog').close();
    selected = null;
    game = G.local(G.create(Math.random, Number(get('seat-count').value)));
    persist(game.snapshot());
    render();
  });
  get('trade').addEventListener('click', () => {
    const stock = game.snapshot().players[0].stock;
    options(get('give'), G.resources.filter(key => stock[key] >= 4));
    options(get('take'), G.resources.filter(key => key !== get('give').value));
    get('trade-dialog').showModal();
  });
  get('give').addEventListener('change', () => options(get('take'), G.resources.filter(key => key !== get('give').value)));
  get('trade-form').addEventListener('submit', event => {
    event.preventDefault();
    const {value: give} = get('give'), {value: take} = get('take');
    get('trade-dialog').close();
    send({type:'trade',give,take});
  });
  persist(game.snapshot());
  render();
})();
