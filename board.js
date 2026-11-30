(function () {
  'use strict';
  const palette = {
    madeira: { color: '#436c4d', dark: '#274a38', light: '#96ad6b', icon: '▲' },
    argila: { color: '#a35c47', dark: '#713a35', light: '#e3a378', icon: '◆' },
    fibra: { color: '#76834e', dark: '#4b643d', light: '#c7d47e', icon: '✿' },
    grao: { color: '#af864b', dark: '#76562e', light: '#f2d086', icon: '✳' },
    pedra: { color: '#657b81', dark: '#3d5661', light: '#b3cfcb', icon: '⬟' },
    ermo: { color: '#a99568', dark: '#756d4e', light: '#e4cba0', icon: '≋' },
  };
  const W = 714, H = 552;
  function path(ctx, points, close = true) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    if (close) ctx.closePath();
  }
  function line(ctx, points, color, width) {
    path(ctx, points, false);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function circle(ctx, x, y, rad, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function motif(ctx, kind, x, y, size, shape) {
    ctx.fillStyle = shape.dark;
    ctx.strokeStyle = shape.light;
    ctx.lineWidth = 0.85;
    if (kind === 'madeira') {
      path(ctx, [[x-size,y+size*.55],[x,y-size],[x+size,y+size*.55]]);
      ctx.fill();ctx.stroke();
      line(ctx, [[x,y+size*.55],[x,y+size]], shape.dark, 1.4);
    } else if (kind === 'pedra') {
      path(ctx, [[x-size,y+size*.7],[x-size*.4,y-size*.34],[x+size*.18,y-size*.75],[x+size,y+size*.7]]);
      ctx.fill();ctx.stroke();
      line(ctx, [[x-size*.4,y-size*.34],[x+size*.15,y+size*.05],[x+size*.18,y-size*.75]], shape.light, .8);
    } else if (kind === 'argila') {
      path(ctx, [[x-size,y+size*.55],[x-size*.8,y-size*.1],[x-size*.2,y-size*.1],[x,y-size*.58],[x+size*.6,y-size*.58],[x+size,y+size*.55]]);
      ctx.fill();ctx.stroke();
      line(ctx, [[x-size*.55,y+size*.26],[x+size*.52,y+size*.26]], shape.light, 1);
    } else if (kind === 'fibra') {
      line(ctx, [[x-size*.68,y-size*.2],[x,y+size*.65],[x+size*.75,y-size*.38]], shape.dark, 1.4);
      circle(ctx,x-size*.5,y-size*.36,size*.23,shape.light);
      circle(ctx,x+size*.52,y-size*.48,size*.19,shape.light);
    } else if (kind === 'grao') {
      for (const shift of [-.6,0,.6]) {
        const sx = x+shift*size;
        line(ctx, [[sx+shift*2,y-size*.68],[sx,y+size*.7]], shape.light, 1.05);
        line(ctx, [[sx-size*.24,y-size*.4],[sx,y],[sx+size*.24,y-size*.36]], shape.light, .85);
      }
    } else {
      line(ctx, [[x-size,y+2],[x-size*.35,y-2],[x+size*.3,y-2],[x+size,y+2]], shape.light, 1);
    }
  }
  function draw(canvas, s) {
    const density = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * density || canvas.height !== H * density) {
      canvas.width = W * density;
      canvas.height = H * density;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const ocean = ctx.createRadialGradient(355,242,55,355,263,421);
    ocean.addColorStop(0,'#2d6265');ocean.addColorStop(1,'#0c2c35');
    ctx.fillStyle = ocean;ctx.fillRect(0,0,W,H);
    for(let i = 0;i < 130;i++) {
      const x = (i*131.53)%W, y = (i*91.37)%H, length = 3+i%10;
      ctx.globalAlpha = .3;
      line(ctx, [[x,y],[x+length*.35,y-1.6],[x+length*.65,y-1.6],[x+length,y]], '#7da5a0', .75);
    }
    ctx.globalAlpha = 1;
    const points = tile => tile.nodes.map(id => [s.board.nodes[id].x,s.board.nodes[id].y]);
    for (const tile of s.board.tiles) {
      path(ctx,points(tile));
      ctx.strokeStyle = '#588183';
      ctx.lineWidth = 8;
      ctx.stroke();
    }
    const sum = s.dice ? s.dice[0] + s.dice[1] : null;
    for (const tile of s.board.tiles) {
      const { x, y, kind, number } = tile;
      const shape = palette[kind];
      path(ctx,points(tile));
      const terrain = ctx.createLinearGradient(x-45,y-55,x+35,y+54);
      terrain.addColorStop(0,shape.color);
      terrain.addColorStop(1,shape.dark);
      ctx.fillStyle=terrain;ctx.fill();
      ctx.save();ctx.clip();
      for(let i=0;i<23;i++){
        const sx = x + ((i*29.37+tile.id*17)%110)-55;
        const sy = y + ((i*21.17+tile.id*7)%108)-54;
        if(Math.hypot(sx-x,sy-y)<25) continue;
        ctx.globalAlpha=.5+(i%4)*.1;
        motif(ctx,kind,sx,sy,3.8+i%5,shape);
      }
      ctx.restore();
      path(ctx,points(tile));
      ctx.strokeStyle='#183938';ctx.lineWidth=2.3;ctx.stroke();
      if (number) {
        const hot = number === 6 || number === 8, rolled = sum === number;
        if (rolled) circle(ctx,x,y,23,'#f8dd847d','#ffe7a1',2);
        circle(ctx,x,y+1.5,17.6,'#26362d','#21352e',1);
        circle(ctx,x,y,17,rolled ? '#ffe299' : '#ead6a2','#fff0c8',1.1);
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle=hot?'#8b3031':'#263630';
        ctx.font='bold 19px Georgia';ctx.fillText(number,x,y-.5);
        const dots = 6-Math.abs(7-number);
        for(let i=0;i<dots;i++) circle(ctx,x+(i-(dots-1)/2)*3,y+10,1.05,hot?'#9b3c37':'#535642');
      } else {
        ctx.fillStyle='#f0dfb3';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='bold 11px Georgia';ctx.fillText('DESERTO',x,y);
      }
    }
    for (const edge of s.board.edges) {
      const owner = s.routes[edge.id];
      if (owner === undefined) continue;
      const a = s.board.nodes[edge.a], b=s.board.nodes[edge.b];
      const segment = [[a.x*.88+b.x*.12,a.y*.88+b.y*.12],[b.x*.88+a.x*.12,b.y*.88+a.y*.12]];
      line(ctx,segment,'#162c2e',10);
      line(ctx,segment,s.players[owner].color,5.5);
    }
    for (const node of s.board.nodes) {
      const site = s.sites[node.id];
      if (!site) continue;
      const {x,y}=node;
      const outline = site.level === 1
        ? [[x-8,y+7],[x-8,y-2],[x,y-9],[x+8,y-2],[x+8,y+7]]
        : [[x-11,y+8],[x-11,y-2],[x-5,y-8],[x,y-3],[x,y-9],[x+6,y-13],[x+11,y-9],[x+11,y+8]];
      path(ctx,outline);
      ctx.fillStyle=s.players[site.owner].color;ctx.fill();
      ctx.lineWidth=2.7;ctx.strokeStyle='#182e31';ctx.stroke();
      ctx.fillStyle='#24393a';ctx.fillRect(x-1.5,y+1,3,5.5);
    }
  }
  window.IslandBoard = { palette, draw, width: W, height: H };
})();
