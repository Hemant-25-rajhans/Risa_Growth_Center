// Local dev server that serves /api/* the same way Vercel does. Usage: node scripts/dev-api.js (port 3001)
import http from 'http';
import dashboard from '../api/dashboard.js';
import mutate from '../api/mutate.js';
import chat from '../api/chat.js';
const routes = { '/api/dashboard': dashboard, '/api/mutate': mutate, '/api/chat': chat };
http.createServer((req, res) => {
  const h = routes[new URL(req.url, 'http://x').pathname];
  if (!h) { res.statusCode = 404; return res.end('not found'); }
  h(req, res);
}).listen(3001, () => console.log('api on :3001'));
