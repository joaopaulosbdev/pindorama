(function (root) {
  'use strict';
  const resources = ['madeira', 'argila', 'fibra', 'grao', 'pedra'];
  const labels = { madeira: 'Madeira', argila: 'Argila', fibra: 'Lã', grao: 'Cereal', pedra: 'Minério', ermo: 'Deserto' };
  const prices = {
    route: { madeira: 1, argila: 1 },
    post: { madeira: 1, argila: 1, fibra: 1, grao: 1 },
    town: { grao: 2, pedra: 3 },
  };
  const players = [
    ['Você', '#ffe39c'], ['Iara', '#ff9b80'], ['Bento', '#9aeeef'], ['Luzia', '#d5b5ff'],
  ];
  const cards = {
    guerreiro: {name:'Guerreiro', count:14, text:'Escolte uma carga de madeira. Receba 1 Madeira e, se algum rival tiver mais pontos, também 1 Minério.',
      play(s,p) {
        p.stock.madeira++;
        if (s.players.some(rival => points(s,rival.id) > points(s,p.id))) p.stock.pedra++;
      }},
    oca: {name:'Oca do Pajé', count:1, text:'Abrigue suas provisões. O próximo temporal que causaria uma perda poupa toda a sua carga.',
      play(s,p) { p.sheltered = true; }},
    feira: {name:'Feira de Trocas', count:1, text:'Todos recebem 1 Cereal. Quem organiza a feira recebe também 1 Lã e 1 Argila.',
      play(s,p) { s.players.forEach(rival => rival.stock.grao++); p.stock.fibra++; p.stock.argila++; }},
    conselho: {name:'Conselho dos Anciãos', count:1, text:'Mobilize um mutirão. Após pagar e construir seu próximo povoado ou metrópole, receba 2 Madeiras e 1 Minério.',
      play(s,p) { p.workParty = true; }},
    casa: {name:'Casa de Saberes', count:1, text:'Diversifique seu estoque. Receba 1 unidade de cada tipo de recurso que estiver zerado na sua mão.',
      play(s,p) { for (const key of resources) if (p.stock[key] === 0) p.stock[key]++; }},
    santuario: {name:'Santuário Sagrado', count:1, text:'Receba 1 Lã e mais 1 Lã por metrópole que você já construiu.',
      play(s,p) { p.stock.fibra += 1 + pieces(s,p.id).town; }},
    trilhas: {name:'Abertura de Trilhas', count:2, text:'Prepare uma expedição. Depois de pagar e abrir seu próximo caminho, receba 1 Cereal e 2 Minérios.',
      play(s,p) { p.trailCrew = true; }},
    colheita: {name:'Colheita Farta', count:2, text:'Receba 1 Cereal e mais 1 por roça diferente que toque ao menos uma de suas construções.',
      play(s,p) {
        const fields = s.board.tiles.filter(tile => tile.kind === 'grao' && tile.nodes.some(n => s.sites[n]?.owner === p.id));
        p.stock.grao += 1 + fields.length;
      }},
    exclusividade: {name:'Exclusividade', count:2, text:'Firme um contrato com o entreposto. Sua próxima troca de quatro recursos iguais rende três unidades do recurso escolhido.',
      play(s,p) { p.contract = true; }}
  };
  function prepareDeck(state, rng) {
    state.deckEdition = 2;
    state.deck = shuffled(Object.entries(cards).flatMap(([key,card]) => Array(card.count).fill(key)), rng);
    state.players.forEach(p => { p.cards = []; });
    return state;
  }
  function upgradeDeck(initial, rng) {
    if (initial.deckEdition === 2) return initial;
    const state = prepareDeck(structuredClone(initial), rng);
    const held = initial.players.map(p => p.cards?.length ?? 0);
    const spent = initial.deck ? 20 - initial.deck.length - held.reduce((a,b) => a+b,0) : 0;
    state.deck.splice(0, Math.max(0,spent));
    state.newCard = null;
    state.players.forEach((p,i) => {
      p.cards = state.deck.splice(0,held[i]);
      const oldIndex = initial.players[i].cards?.lastIndexOf(initial.newCard) ?? -1;
      if (i === state.active && oldIndex >= 0) state.newCard = p.cards[oldIndex];
    });
    return state;
  }
  function canBuy(s) {
    const p = s.players[s.active];
    return s.phase === 'act' && s.deck.length > 0 && !s.bought && p.stock.fibra >= 1 && p.stock.grao >= 1;
  }
  function canPlay(s, key) {
    const p = s.players[s.active];
    const copies = p.cards.filter(card => card === key).length;
    const freshCopy = s.newCard === key ? 1 : 0;
    return (s.phase === 'roll' || s.phase === 'act') && !s.played && copies > freshCopy &&
      !(key === 'oca' && p.sheltered) && !(key === 'conselho' && p.workParty) &&
      !(key === 'trilhas' && p.trailCrew) && !(key === 'exclusividade' && p.contract);
  }
  const weight = [0, 0, 1, 2, 3, 4, 5, 0, 5, 4, 3, 2, 1];
  const empty = () => Object.fromEntries(resources.map(key => [key, 0]));
  const hand = player => Object.values(player.stock).reduce((total, n) => total + n, 0);
  function shuffled(list, rng) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function makeBoard(rng) {
    const terrain = shuffled(['ermo', ...Array(4).fill('madeira'), ...Array(3).fill('argila'), ...Array(4).fill('fibra'), ...Array(4).fill('grao'), ...Array(3).fill('pedra')], rng);
    const tokens = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
    const tiles = [], nodes = [], edges = [];
    const nodeIds = new Map(), edgeIds = new Map();
    for (let r = -2; r <= 2; r++) {
      for (let q = -2; q <= 2; q++) {
        if (Math.abs(q + r) > 2) continue;
        const x = 357 + Math.sqrt(3) * 64 * (q + r / 2);
        const y = 276 + 96 * r;
        const tile = { id: tiles.length, x, y, kind: terrain[tiles.length], number: null, nodes: [] };
        for (let corner = 0; corner < 6; corner++) {
          const angle = Math.PI * (corner / 3 - 1 / 6);
          const nx = x + 64 * Math.cos(angle), ny = y + 64 * Math.sin(angle);
          const key = [Math.round(nx * 10), Math.round(ny * 10)].join(',');
          if (!nodeIds.has(key)) {
            nodeIds.set(key, nodes.length);
            nodes.push({ id: nodes.length, x: nx, y: ny, tiles: [], edges: [], neighbors: [] });
          }
          const id = nodeIds.get(key);
          tile.nodes.push(id);
          nodes[id].tiles.push(tile.id);
        }
        tile.nodes.forEach((a, i) => {
          const b = tile.nodes[(i + 1) % 6];
          const key = [Math.min(a, b), Math.max(a, b)].join(',');
          if (edgeIds.has(key)) return;
          edgeIds.set(key, edges.length);
          nodes[a].neighbors.push(b);
          nodes[b].neighbors.push(a);
          nodes[a].edges.push(edges.length);
          nodes[b].edges.push(edges.length);
          edges.push({ id: edges.length, a, b, x: (nodes[a].x + nodes[b].x) / 2, y: (nodes[a].y + nodes[b].y) / 2 });
        });
        tiles.push(tile);
      }
    }
    const producing = tiles.filter(tile => tile.kind !== 'ermo');
    for (let attempt = 0; attempt < 200; attempt++) {
      const draw = shuffled(tokens, rng);
      producing.forEach((tile, i) => { tile.number = draw[i]; });
      const adjacentHot = producing.some(tile => weight[tile.number] === 5 && tile.nodes.some(id =>
        nodes[id].tiles.some(other => other !== tile.id && weight[tiles[other].number] === 5)));
      if (!adjacentHot) break;
    }
    return { tiles, nodes, edges };
  }
  function create(rng = Math.random, count = 4) {
    if (![2,3,4].includes(count)) throw new RangeError('Escolha de dois a quatro participantes.');
    return prepareDeck({
      version: 1, revision: 0, board: makeBoard(rng),
      players: players.slice(0,count).map(([name, color], id) => ({ id, name, color, stock: empty() })),
      sites: {}, routes: {}, active: 0, setup: 0, anchor: null, phase: 'setupPost',
      round: 1, dice: null, winner: null, log: ['A expedição chegou à ilha. Escolha o local do seu primeiro povoado.'],
    }, rng);
  }
  function points(s, id) {
    return Object.values(s.sites).reduce((n, site) => n + (site.owner === id ? site.level : 0), 0);
  }
  function pieces(s, id) {
    return {
      route: Object.values(s.routes).filter(owner => owner === id).length,
      post: Object.values(s.sites).filter(site => site.owner === id && site.level === 1).length,
      town: Object.values(s.sites).filter(site => site.owner === id && site.level === 2).length,
    };
  }
  function legal(s, kind) {
    const id = s.active, count = pieces(s, id);
    if (kind === 'post' && (s.phase === 'setupPost' || s.phase === 'act') && count.post < 5) {
      return s.board.nodes.filter(node => !s.sites[node.id] && node.neighbors.every(next => !s.sites[next]) &&
        (s.phase === 'setupPost' || node.edges.some(edge => s.routes[edge] === id))).map(node => node.id);
    }
    if (kind === 'route' && (s.phase === 'setupRoute' || s.phase === 'act') && count.route < 15) {
      return s.board.edges.filter(edge => s.routes[edge.id] === undefined && [edge.a, edge.b].some(n => {
        if (s.phase === 'setupRoute') return n === s.anchor;
        const site = s.sites[n];
        return site ? site.owner === id : s.board.nodes[n].edges.some(next => s.routes[next] === id);
      })).map(edge => edge.id);
    }
    if (kind === 'town' && s.phase === 'act' && count.town < 4) {
      return s.board.nodes.filter(node => s.sites[node.id]?.owner === id && s.sites[node.id].level === 1).map(node => node.id);
    }
    return [];
  }
  function affordable(player, kind) {
    return Object.entries(prices[kind]).every(([resource, cost]) => player.stock[resource] >= cost);
  }
  function record(s, line) {
    s.log = [line, ...s.log].slice(0, 24);
  }
  function dispatch(previous, command, rng = Math.random) {
    const reject = error => ({ ok: false, error, state: previous });
    if (!command || command.actor !== previous.active || previous.winner !== null) return reject('Ação fora do turno.');
    if (command.revision !== previous.revision) return reject('O estado da partida mudou.');
    const s = structuredClone(previous);
    const p = s.players[s.active];
    if (command.type === 'build') {
      const { kind, target } = command;
      if (!legal(s, kind).includes(target)) return reject('Escolha uma posição disponível no tabuleiro.');
      if (s.phase === 'act') {
        if (!affordable(p, kind)) return reject('Recursos insuficientes.');
        Object.entries(prices[kind]).forEach(([resource, cost]) => { p.stock[resource] -= cost; });
      }
      if (s.phase === 'act' && kind !== 'route' && p.workParty) {
        p.workParty = false;
        p.stock.madeira += 2;
        p.stock.pedra++;
        record(s, p.name + ' concluiu um mutirão.');
      }
      if (s.phase === 'act' && kind === 'route' && p.trailCrew) {
        p.stock.grao++;
        p.stock.pedra += 2;
        p.trailCrew = false;
        record(s, p.name + ' recebeu a carga da expedição.');
      }
      if (kind === 'route') s.routes[target] = p.id;
      if (kind === 'post') s.sites[target] = { owner: p.id, level: 1 };
      if (kind === 'town') s.sites[target].level = 2;
      const names = { route: 'um caminho', post: 'um povoado', town: 'uma metrópole' };
      record(s, p.id === 0 ? 'Você construiu ' + names[kind] + '.' : p.name + ' construiu ' + names[kind] + '.');
      if (s.phase === 'setupPost') {
        s.anchor = target;
        s.phase = 'setupRoute';
        if (s.setup >= s.players.length) {
          for (const id of s.board.nodes[target].tiles) {
            const { kind: resource } = s.board.tiles[id];
            if (resource !== 'ermo') p.stock[resource]++;
          }
        }
      } else if (s.phase === 'setupRoute') {
        s.setup++;
        s.anchor = null;
        const setupOrder = s.players.map(player => player.id);
        setupOrder.push(...setupOrder.slice().reverse());
        s.active = setupOrder[s.setup] ?? 0;
        s.phase = s.setup === setupOrder.length ? 'roll' : 'setupPost';
        if (s.phase === 'roll') record(s, 'Povoados iniciais prontos. A primeira rodada começou.');
      } else if (points(s, p.id) >= 10) {
        s.winner = p.id;
        s.phase = 'won';
        record(s, p.id === 0 ? 'Você venceu a partida!' : p.name + ' venceu a partida!');
      }
    } else if (command.type === 'roll' && s.phase === 'roll') {
      s.dice = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)];
      const sum = s.dice[0] + s.dice[1];
      const actor = p.name;
      if (sum === 7) {
        const losses = [];
        for (const player of s.players) {
          if (hand(player) <= 7) continue;
          if (player.sheltered) {
            player.sheltered = false;
            losses.push(player.name + ' protegeu a carga');
            continue;
          }
          const amount = Math.floor(hand(player) / 2);
          const cargo = resources.flatMap(resource => Array(player.stock[resource]).fill(resource));
          shuffled(cargo, rng).slice(0, amount).forEach(resource => { player.stock[resource]--; });
          losses.push(player.name + ' perdeu ' + amount);
        }
        record(s, actor + ' tirou 7. Temporal no mar.' + (losses.length ? ' ' + losses.join(', ') + '.' : ''));
      } else {
        const gained = s.players.map(() => 0);
        for (const tile of s.board.tiles) {
          if (tile.number !== sum) continue;
          for (const target of tile.nodes) {
            const site = s.sites[target];
            if (!site) continue;
            s.players[site.owner].stock[tile.kind] += site.level;
            gained[site.owner] += site.level;
          }
        }
        const cargo = gained[0] ? ' Você recebeu ' + gained[0] + ' de carga.' : '';
        record(s, actor + ' tirou ' + sum + '.' + (gained.some(Boolean) ? cargo : ' Ninguém produziu.'));
      }
      s.phase = 'act';
    } else if (command.type === 'trade' && s.phase === 'act') {
      const { give, take } = command;
      if (!resources.includes(give) || !resources.includes(take) || give === take || p.stock[give] < 4) {
        return reject('Ofereça quatro recursos iguais para receber um de outro tipo.');
      }
      p.stock[give] -= 4;
      p.stock[take] += p.contract ? 3 : 1;
      p.contract = false;
      record(s, p.name + ' trocou recursos no entreposto.');
    } else if (command.type === 'buyCard' && canBuy(s)) {
      p.stock.fibra--;
      p.stock.grao--;
      s.newCard = s.deck.pop();
      p.cards.push(s.newCard);
      s.bought = true;
      record(s, p.name + ' comprou uma carta de desenvolvimento.');
    } else if (command.type === 'playCard' && canPlay(s, command.card)) {
      const card = command.card;
      p.cards.splice(p.cards.indexOf(card), 1);
      s.played = true;
      cards[card].play(s,p);
      record(s, p.name + ' usou ' + cards[card].name + '.');
    } else if (command.type === 'end' && s.phase === 'act') {
      s.bought = false;
      s.played = false;
      s.newCard = null;
      s.active = (s.active + 1) % s.players.length;
      if (s.active === 0) s.round++;
      s.phase = 'roll';
      s.dice = null;
    } else {
      return reject('Esta ação não está disponível agora.');
    }
    s.revision++;
    return { ok: true, state: s };
  }
  function nodeValue(s, id, owner) {
    const tiles = s.board.nodes[id].tiles.map(tile => s.board.tiles[tile]);
    const known = new Set(Object.entries(s.sites).filter(([, site]) => site.owner === owner)
      .flatMap(([node]) => s.board.nodes[node].tiles.map(tile => s.board.tiles[tile].kind)));
    const variety = new Set(tiles.filter(tile => tile.number).map(tile => tile.kind));
    return tiles.reduce((sum, tile) => sum + (weight[tile.number] || 0), 0) +
      variety.size + [...variety].filter(resource => !known.has(resource)).length * 1.8;
  }
  function routeValue(s, id) {
    const { a, b } = s.board.edges[id];
    return Math.max(...[a, b].map(node => {
      if (s.sites[node]) return -1;
      const score = nodeValue(s, node, s.active);
      if (s.board.nodes[node].neighbors.every(next => !s.sites[next])) return score + 12;
      const future = s.board.nodes[node].neighbors.filter(next => !s.sites[next] && s.board.nodes[next].neighbors.every(n => !s.sites[n]));
      return Math.max(0, ...future.map(next => nodeValue(s, next, s.active) * 0.7));
    }));
  }
  function bot(s, rng = Math.random) {
    const p = s.players[s.active];
    const cmd = { actor: p.id, revision: s.revision };
    const picks = ['town', 'post', 'route'];
    const build = (kind, targets) => {
      const values = targets.map(target => ({
        target, value: (kind === 'route' ? routeValue(s, target) : nodeValue(s, target, p.id)) + rng() * 2,
      }));
      values.sort((a, b) => b.value - a.value);
      return { ...cmd, type: 'build', kind, target: values[0].target };
    };
    const card = p.cards.find(key => canPlay(s, key));
    if (card) return { ...cmd, type:'playCard', card };
    if (s.phase === 'roll') return { ...cmd, type: 'roll' };
    if (s.phase === 'setupPost') return build('post', legal(s, 'post'));
    if (s.phase === 'setupRoute') return build('route', legal(s, 'route'));

    const available = picks.map(kind => [kind, legal(s, kind)]).filter(([, targets]) => targets.length);
    const ready = available.find(([kind]) => affordable(p, kind));
    if (ready) return build(...ready);
    for (const [kind] of available) {
      const missing = Object.entries(prices[kind]).filter(([resource, cost]) => p.stock[resource] < cost);
      if (missing.length !== 1 || missing[0][1] - p.stock[missing[0][0]] !== 1) continue;
      const take = missing[0][0];
      const give = resources.find(resource => resource !== take && p.stock[resource] >= 4 + (prices[kind][resource] ?? 0));
      if (give) return { ...cmd, type: 'trade', give, take };
    }
    if (canBuy(s) && p.cards.length < 2) return { ...cmd, type:'buyCard' };
    return { ...cmd, type: 'end' };
  }
  function local(initial = create(), rng = Math.random) {
    let state = upgradeDeck(initial, rng);
    return {
      snapshot: () => state,
      submit(command) {
        const result = dispatch(state, command, rng);
        if (result.ok) state = result.state;
        return result;
      },
    };
  }
  const api = { cards, canBuy, canPlay, resources, labels, prices, create, dispatch, local, legal, points, pieces, affordable, hand, bot };
  if (typeof module === 'object') module.exports = api;
  else root.Pindorama = api;
})(globalThis);
