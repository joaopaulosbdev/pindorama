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
  function land(ctx, points, color) {
    path(ctx, points);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function oval(ctx,x,y,rx,ry,color) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function landscape(ctx,tile) {
    ctx.translate(tile.x,tile.y);
    const shift = (tile.id * 7 % 17) - 8;
    // Three sloping ridges give each miniature landscape a distinct horizon.
    const colors = {
      madeira:['#85ac72','#568452','#33664a'], fibra:['#afc879','#87ab60','#669353'],
      grao:['#ebc772','#d4a653','#b88c46'], pedra:['#abc5c1','#809e9d','#587c80'],
      argila:['#e5a37b','#c77955','#ac6047'], ermo:['#ecd395','#deb77e','#c79b69']
    }[tile.kind];
    for(let row=0;row<3;row++){
      const ridge=[];
      for(let x=-68;x<=68;x+=4) ridge.push([x,-35+row*29+7*Math.sin((x+shift)/24+row)]);
      land(ctx,[...ridge,[68,68],[-68,68]],colors[row]);
    }
    if(tile.kind==='madeira'){
      for(let row=0;row<4;row++) for(let col=0;col<5;col++){
        const x=-52+col*25+(row%2)*9+shift/2, y=-27+row*21+4*Math.sin(col+tile.id);
        oval(ctx,x+3,y+3,10,3,'#24443365');
        line(ctx,[[x,y+2],[x,y-10]],'#5a4935',3);
        oval(ctx,x,y-9,11,8,'#285e43');
        oval(ctx,x-3,y-12,8,7,'#40814e');
        oval(ctx,x-5,y-15,5,3,'#72a058');
      }
    } else if(tile.kind==='pedra'||tile.kind==='argila'){
      for(const [cx,cy,h,w] of [[-22,-15,36,31],[29,-9,42,38],[-34,30,34,36],[17,49,39,44]]){
        const x=cx+shift, cliff=tile.kind==='argila', top=cy-h;
        const a=[x-4,top], b=[x+(cliff?13:0),top+3];
        land(ctx,[[x-w,cy],a,b,[x+w,cy]],cliff?'#c1744e':'#789594');
        land(ctx,[a,b,[x+w,cy],[x+7,cy-4]],cliff?'#8a4938':'#49676b');
        land(ctx,[[x-w,cy],[x-4,top],[x-8,top+17]],cliff?'#ebad74':'#c4d5c8');
        if(cliff) for(let i=0;i<3;i++) line(ctx,[[x-15-i*3,cy-12+i*4],[x+5,cy-14+i*5],[x+16+i*3,cy-11+i*5]],'#efb586',1);
      }
    } else if(tile.kind==='grao'){
      for(let strip=-120;strip<95;strip+=10){
        const a=[strip,-62], b=[strip+75,65];
        line(ctx,[a,b],'#956e37',3);line(ctx,[[a[0]+3,a[1]],[b[0]+3,b[1]]],'#f2cd76',2);
        for(let y=-48;y<62;y+=15){
          const x=strip+(y+62)*75/127;
          line(ctx,[[x-3,y-4],[x,y],[x+1,y-5]],'#ffe7a0',1.6);
        }
      }
    } else if(tile.kind==='fibra'){
      for(const [cx,y,k] of [[-29,-21,.88],[19,-34,.65],[30,20,1],[-25,29,.82]]){
        ctx.save();ctx.translate(cx+shift/2,y);ctx.scale(k,k);
        oval(ctx,2,5,9,2.6,'#486b46');line(ctx,[[-4,0],[-4,5]],'#42483b',2);
        line(ctx,[[4,0],[4,5]],'#42483b',2);oval(ctx,0,-2,8,5,'#ece8ce');
        oval(ctx,-2,-4,5,3,'#fff5d9');oval(ctx,7,-3,3.4,3.1,'#545747');ctx.restore();
      }
    } else {
      for(let row=0;row<6;row++){
        const ridge=[];for(let x=-64;x<=64;x+=4) ridge.push([x,row*19-55+8*Math.sin((x+shift)/27+row*.4)]);
        line(ctx,ridge,'#ffdf9b',1.8);
      }
    }
  }
  function hut(ctx,x,y,k,color) {
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    oval(ctx,2,6,13,4,'#172f35a8');
    land(ctx,[[-10,-3],[2,1],[2,9],[-10,5]],'#e2bc86');
    land(ctx,[[2,1],[11,-4],[11,5],[2,9]],'#977650');
    land(ctx,[[-13,-3],[-2,-15],[11,-11],[14,-3],[2,2]],color);
    land(ctx,[[-2,-15],[11,-11],[14,-3],[2,2]],'#24312f40');
    line(ctx,[[-13,-3],[-2,-15],[11,-11],[14,-3],[2,2],[-13,-3]],'#293a37',1.4);
    line(ctx,[[-10,-4],[-2,-12],[7,-9]],'#fff5ca',1);
    land(ctx,[[-6,0],[-3,1],[-3,6],[-6,5]],'#394038');
    ctx.restore();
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
    // Nested shorelines surround the entire island; the tiles cover internal strokes.
    for(const [width,color] of [[30,'#266a70'],[21,'#36868a'],[13,'#85b9a9'],[8,'#eed2a0']]){
      for(const tile of s.board.tiles){path(ctx,points(tile));ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}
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
      landscape(ctx,tile);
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
      line(ctx,segment,'#765939',7.8);
      line(ctx,segment,s.players[owner].color,5.7);
      for(const t of [.19,.50,.81]){
        const x=segment[0][0]*(1-t)+segment[1][0]*t, y=segment[0][1]*(1-t)+segment[1][1]*t;
        const dx=(b.y-a.y)*.045, dy=(a.x-b.x)*.045;
        line(ctx,[[x-dx,y-dy],[x+dx,y+dy]],'#30413788',1.6);
      }
    }
    for (const node of s.board.nodes) {
      const site = s.sites[node.id];
      if (!site) continue;
      const {x,y}=node;
      const color=s.players[site.owner].color;
      if(site.level===1) hut(ctx,x,y,.82,color);
      else {
        hut(ctx,x+5,y-6,.91,color);
        hut(ctx,x-6,y+2,.76,color);
        hut(ctx,x+7,y+4,.64,color);
      }
    }
  }
  window.IslandBoard = { palette, draw, width: W, height: H };
})();
