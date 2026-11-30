const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join, extname } = require('node:path');
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript' };
const paths = new Set(['/index.html','/style.css','/engine.js','/board.js','/app.js']);
createServer(async (request, response) => {
  const path = request.url === '/' ? '/index.html' : request.url;
  if (!paths.has(path)) { response.writeHead(404).end(); return; }
  try {
    const data = await readFile(join(__dirname, 'dist', path.slice(1)));
    response.writeHead(200, { 'Content-Type': types[extname(path)] + '; charset=utf-8' }).end(data);
  } catch (error) {
    response.writeHead(500).end(String(error));
  }
}).listen(7843,'127.0.0.1',() => process.stdout.write('http://127.0.0.1:7843/\n'));
