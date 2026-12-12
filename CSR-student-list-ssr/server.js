import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import studentRoutes from './server/src/routes.js';
import { readStudents } from './server/src/store.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const isProduction = process.env.NODE_ENV === 'production';
app.use(express.json());
app.use('/api/students', studentRoutes);
app.use('/api', (_req, res) => res.status(404).json({error:{code:'NOT_FOUND',message:'API route not found.'}}));
let vite;
if (isProduction) app.use('/assets', express.static(path.join(here,'dist/client/assets'), { immutable:true, maxAge:'1y' }));
else { vite = await createViteServer({ configFile:path.join(here,'vite.config.js'), server:{middlewareMode:true}, appType:'custom' }); app.use(vite.middlewares); }
app.get('*', async (req,res,next) => {
 try {
   const url=req.originalUrl;
   const students=await readStudents();
   let template, render;
   if (!isProduction) { template=await vite.transformIndexHtml(url, await (await import('node:fs/promises')).readFile(path.join(here,'client/index.html'),'utf8')); render=(await vite.ssrLoadModule('/src/entry-server.jsx')).render; }
   else { const fs=await import('node:fs/promises'); template=await fs.readFile(path.join(here,'dist/client/index.html'),'utf8'); ({render}=await import('./dist/server/entry-server.js')); }
   const html=render(url,students);
   const data=JSON.stringify({path:url,students}).replace(/</g,'\\u003c');
   res.status(200).type('html').send(template.replace('<!--ssr-outlet-->',html).replace('<!--ssr-data-->',data));
 } catch(error) { if(vite) vite.ssrFixStacktrace(error); next(error); }
});
app.use((error,_req,res,_next)=>{ console.error(error);res.status(500).send('Unable to render page.'); });
const port=Number(process.env.PORT||3002);
app.listen(port,()=>console.log(`Cohort SSR listening on http://localhost:${port}`));
