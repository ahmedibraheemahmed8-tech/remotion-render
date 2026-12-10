// One public port in front of the three tools:
// /yellow/* -> أصفر (7861), /poetry/* -> شعر (7862), everything else -> أخضر (7860).
// The tunnel points here so all three apps live behind a single URL.
import http from 'node:http';

const PORT = Number(process.env.PROXY_PORT || 7863);
const GREEN = {host: '127.0.0.1', port: Number(process.env.GREEN_PORT || 7860)};
const ROUTES = [
  {prefix: '/yellow', target: {host: '127.0.0.1', port: Number(process.env.YELLOW_PORT || 7861)}},
  {prefix: '/poetry', target: {host: '127.0.0.1', port: Number(process.env.POETRY_PORT || 7862)}},
  {prefix: '/chat', target: {host: '127.0.0.1', port: Number(process.env.CHAT_PORT || 7864)}},
];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let target = GREEN;
  let path = req.url;
  for (const route of ROUTES) {
    if (url.pathname === route.prefix || url.pathname.startsWith(route.prefix + '/')) {
      if (url.pathname === route.prefix) {
        // the app's own links are relative, so the page needs the trailing slash
        res.writeHead(301, {Location: route.prefix + '/' + (url.search || '')});
        return res.end();
      }
      target = route.target;
      path = req.url.slice(route.prefix.length) || '/';
      break;
    }
  }
  const headers = {...req.headers, host: target.host + ':' + target.port};
  const up = http.request({host: target.host, port: target.port, method: req.method, path, headers}, (upRes) => {
    res.writeHead(upRes.statusCode || 502, upRes.headers);
    upRes.pipe(res);
  });
  up.on('error', (e) => {
    if (!res.headersSent) res.writeHead(502, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('bad gateway: ' + e.message);
  });
  req.pipe(up);
});
server.listen(PORT, '0.0.0.0', () => console.log('proxy on ' + PORT + ' -> green:' + GREEN.port + ' ' + ROUTES.map((r) => r.prefix + ':' + r.target.port).join(' ')));
