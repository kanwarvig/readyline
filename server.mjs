import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { reviewText } from './model-review.mjs';
const model = process.env.READYLINE_MODEL;
const port = Number(process.env.PORT || 4173);
const files = new Map([
  ['/', ['index.html', 'text/html']], ['/index.html', ['index.html','text/html']],
  ...['app.mjs','engine.mjs','agent-client.mjs','case-view.mjs','ui.mjs','collection-view.mjs','portfolio-view.mjs','motion.mjs','scope-map.mjs','replay.mjs','photo-viewer.mjs','selection-rails.mjs'].map(name => ['/'+name,[name,'text/javascript']]),
  ...['style.css','portfolio.css','case.css','motion.css','workspace.css','replay.css','collection.css','photo-viewer.css'].map(name=>['/'+name,[name,'text/css']]),
  ...['maple','cedar','oak'].map(id=>['/assets/'+id+'.webp',['assets/'+id+'.webp','image/webp']]),
  ['/assets/instrument-serif.ttf',['assets/instrument-serif.ttf','font/ttf']],
  ['/assets/dm-sans.ttf',['assets/dm-sans.ttf','font/ttf']], ['/kitchen.jpg',['kitchen.jpg','image/jpeg']], ['/hallway.jpg',['hallway.jpg','image/jpeg']]
]);
async function ask(system, content) {
  const r = await fetch('http://127.0.0.1:11434/api/chat', {
    method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(45000),
    body:JSON.stringify({model, stream:false, format:'json', options:{temperature:0},
      messages:[{role:'system',content:system},{role:'user',content}]})
  });
  if (!r.ok) throw Error('Model request failed');
  return JSON.parse((await r.json()).message.content);
}
function json(res, status, data) {
  res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
http.createServer(async (req,res) => {
  try {
    if (!['127.0.0.1','localhost'].includes((req.headers.host || '').split(':')[0])) return json(res,403,{error:'Local only'});
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'GET' && files.has(path)) {
      const [file,type] = files.get(path);
      const data = await readFile(new URL('./'+file, import.meta.url));
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}); return res.end(data);
    }
    if (req.method === 'GET' && path === '/agent-status.json') return json(res,200,{enabled:Boolean(model)});
    if (req.method === 'POST' && path === '/interpret' && model) {
      if (req.headers.origin !== 'http://'+req.headers.host ||
          !req.headers['content-type']?.startsWith('application/json')) return json(res,403,{error:'Local app only'});
      let body='', size=0;
      for await (const part of req) {
        size+=part.length;
        if (size>8192) return json(res,413,{error:'Message too long'});
        body+=part.toString();
      }
      let input;
      try { input=JSON.parse(body); } catch { return json(res,400,{error:'Invalid JSON'}); }
      if (typeof input?.text !== 'string' || !input.text.trim() || input.text.length>2000) return json(res,400,{error:'Invalid update'});
      return json(res,200,await reviewText(input.text,ask));
    }
    return json(res,404,{error:'Unknown route'});
  } catch {
    return json(res,503,{error:'Local service unavailable'});
  }
}).listen(port,'127.0.0.1',()=>console.log('Readyline on http://127.0.0.1:'+port+' ('+(model?'local model':'rules')+')'));

