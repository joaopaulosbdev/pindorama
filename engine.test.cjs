const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('./dist/engine.js');

function random(seed) {
  let n = seed;
  return () => ((n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296);
}

function move(s, action, rng) {
  const result = G.dispatch(s, { actor: s.active, revision: s.revision, ...action }, rng);
  assert.ok(result.ok, result.error);
  assert.equal(result.state.revision, s.revision + 1);
  return result.state;
}

function setup(seed) {
  const rng = random(seed);
  let s = G.create(rng);
  for (const id of [0, 1, 2, 3, 3, 2, 1, 0]) {
    assert.equal(s.active, id);
    const cmd = G.bot(s, rng);
    const before = G.hand(s.players[id]);
    s = move(s, cmd, rng);
    const initialSupply = s.board.nodes[cmd.target].tiles.filter(t => s.board.tiles[t].number).length;
    assert.equal(G.hand(s.players[id]) - before, s.setup >= 4 ? initialSupply : 0);
    assert.equal(s.phase, 'setupRoute');
    assert.ok(G.legal(s, 'route').every(edge => [s.board.edges[edge].a, s.board.edges[edge].b].includes(cmd.target)));
    s = move(s, G.bot(s, rng), rng);
  }
  return s;
}

test('mapa com 19 terrenos, 54 cruzamentos e 72 caminhos', () => {
  for (let i = 1; i <= 25; i++) {
    const { tiles, nodes, edges } = G.create(random(i)).board;
    assert.deepEqual([tiles.length, nodes.length, edges.length], [19,54,72]);
    assert.equal(tiles.filter(tile => !tile.number).length, 1);
    for (const tile of tiles.filter(t => t.number === 6 || t.number === 8)) {
      for (const node of tile.nodes) {
        assert.ok(nodes[node].tiles.every(t => t === tile.id || ![6,8].includes(tiles[t].number)));
      }
    }
    for (const { id, a, b } of edges) {
      assert.ok(nodes[a].neighbors.includes(b) && nodes[b].neighbors.includes(a));
      assert.ok(nodes[a].edges.includes(id) && nodes[b].edges.includes(id));
    }
  }
});

test('fundação alternada, distância e ações inválidas', () => {
  const s = setup(15);
  assert.equal(s.active, 0);
  assert.equal(s.phase, 'roll');
  for (const p of s.players) {
    assert.equal(G.points(s,p.id), 2);
    assert.deepEqual(G.pieces(s,p.id), { route:2, post:2, town:0 });
  }
  for (const id of Object.keys(s.sites)) assert.ok(s.board.nodes[id].neighbors.every(node => !s.sites[node]));
  for (const cmd of [
    { actor:1, revision:s.revision, type:'roll' },
    { actor:0, revision:s.revision-1, type:'roll' },
    { actor:0, revision:s.revision, type:'end' },
    { actor:0, revision:s.revision, type:'trade', give:'madeira', take:'pedra' },
  ]) assert.equal(G.dispatch(s,cmd).state, s);
});

test('vila custa dois cereais e três minérios e dobra a produção', () => {
  let s = setup(22);
  s.phase = 'act';
  const stock = s.players[0].stock;
  stock.grao = 2;
  stock.pedra = 3;
  const target = G.legal(s,'town')[0];
  const tile = s.board.tiles[s.board.nodes[target].tiles.find(id => s.board.tiles[id].number)];
  s = move(s,{type:'build',kind:'town',target});
  assert.equal(G.points(s,0),3);
  assert.equal(s.players[0].stock.grao,0);
  assert.equal(s.players[0].stock.pedra,0);
  s.phase = 'roll';
  const digit = Math.min(6,tile.number-1);
  const values = [(digit-.5)/6, (tile.number-digit-.5)/6];
  const before = s.players[0].stock[tile.kind];
  const expected = s.board.tiles.filter(t => t.kind === tile.kind && t.number === tile.number)
    .flatMap(t => t.nodes).reduce((sum,node) => sum + (s.sites[node]?.owner === 0 ? s.sites[node].level : 0),0);
  s = move(s,{type:'roll'},() => values.shift());
  assert.ok(expected >= 2);
  assert.equal(s.players[0].stock[tile.kind]-before,expected);
});

test('temporal, entreposto e passagem do turno', () => {
  let s = setup(40);
  s.players[0].stock = { madeira:9, argila:0, fibra:0, grao:0, pedra:0 };
  s.players[1].stock = { madeira:7, argila:0, fibra:0, grao:0, pedra:0 };
  const values = [0,.999];
  s = move(s,{type:'roll'},() => values.shift() ?? 0);
  assert.deepEqual(s.dice,[1,6]);
  assert.equal(G.hand(s.players[0]),5);
  assert.equal(G.hand(s.players[1]),7);
  s = move(s,{type:'trade',give:'madeira',take:'argila'});
  assert.equal(s.players[0].stock.madeira,1);
  assert.equal(s.players[0].stock.argila,1);
  s = move(s,{type:'end'});
  assert.equal(s.active,1);
  assert.equal(s.dice,null);
  assert.equal(s.phase,'roll');
});

test('30 partidas inteiras simuladas chegam a 10 pontos', () => {
  for (let i=1;i<=30;i++) {
    const rng = random(i);
    let s = G.create(rng);
    for(let turn=0;turn<2500 && s.winner === null;turn++) {
      s = move(s,G.bot(s,rng),rng);
      for(const player of s.players) {
        assert.ok(Object.values(player.stock).every(qty => Number.isInteger(qty) && qty >= 0));
      }
    }
    assert.notEqual(s.winner,null,'semente '+i);
    assert.equal(G.points(s,s.winner),10);
    assert.equal(s.phase,'won');
    assert.equal(G.dispatch(s,{actor:s.active,revision:s.revision,type:'end'}).state,s);
  }
});
