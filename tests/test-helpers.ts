import type { Express } from 'express';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

export function dispatchToExpressApp(
  app: Express,
  method: string,
  urlPath: string,
  body?: unknown
): Promise<Response> {
  const socket = new Socket();
  const req = new IncomingMessage(socket);
  req.method = method.toUpperCase();
  req.url = urlPath;
  req.headers = { 'content-type': 'application/json' };

  const rawBody =
    body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : '';
  if (rawBody) {
    req.headers['content-length'] = String(Buffer.byteLength(rawBody));
    req.push(rawBody);
  }
  req.push(null);

  return new Promise<Response>((resolve, reject) => {
    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];

    res.write = ((chunk: unknown) => {
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      return true;
    }) as ServerResponse['write'];

    res.end = ((chunk?: unknown) => {
      if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const text = Buffer.concat(chunks).toString('utf8');
      const headers = new Headers();
      for (const [key, value] of Object.entries(res.getHeaders())) {
        if (value === undefined) continue;
        headers.set(key, Array.isArray(value) ? value.join(', ') : String(value));
      }
      if (!headers.has('content-type')) {
        headers.set('content-type', 'application/json');
      }
      resolve(
        new Response(text || null, {
          status: res.statusCode || 200,
          headers,
        })
      );
      return res;
    }) as ServerResponse['end'];

    app(req as never, res as never, (err?: unknown) => {
      if (err) reject(err);
    });
  });
}
