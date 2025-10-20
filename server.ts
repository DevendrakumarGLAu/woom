import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine, isMainModule } from '@angular/ssr/node';
import express from 'express';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bootstrap from './src/main.server';

import { Request, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';


const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');
const indexHtml = join(serverDistFolder, 'index.server.html');

const app = express();
const commonEngine = new CommonEngine();

// 🔥 Add logging for API hits
app.use('/api', (req, res, next) => {
  console.log(`API Request: ${req.method} ${req.originalUrl}`);
  next();
});

// 🔥 Forward /api requests to your backend server
app.use(
  '/api',
  createProxyMiddleware({
    target: 'http://103.16.222.73:802',
    changeOrigin: true,
    pathRewrite: {
      '^/api': '',
    },
    /**
     * Optional debugging
     */
    // onProxyReq: (proxyReq, req, res) => {
    //   console.log(`[Proxying] ${req.method} ${req.originalUrl} -> ${proxyReq.getHeader('host')}${req.url}`);
    // },
    // onError: (err: { message: any; }, req: any, res: any) => {
    //   console.error('[Proxy Error]', err.message);
    //   if (!res.headersSent) {
    //     res.writeHead(500, {
    //       'Content-Type': 'application/json',
    //     });
    //   }
    //   res.end(JSON.stringify({ error: 'Proxy error', details: err.message }));
    // },
  })
);

// Static files
app.get(
  '**',
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: 'index.html'
  }),
);

// Render Angular App
app.get('**', (req, res, next) => {
  const { protocol, originalUrl, baseUrl, headers } = req;

  commonEngine
    .render({
      bootstrap,
      documentFilePath: indexHtml,
      url: `${protocol}://${headers.host}${originalUrl}`,
      publicPath: browserDistFolder,
      providers: [{ provide: APP_BASE_HREF, useValue: baseUrl }],
    })
    .then((html) => res.send(html))
    .catch((err) => next(err));
});

// Start server
if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export default app;
