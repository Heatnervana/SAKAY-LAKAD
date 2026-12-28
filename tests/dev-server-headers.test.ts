/** @jest-environment node */
import http from 'node:http';
import type { AddressInfo } from 'node:net';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('../metro.config');

type Handler = (
  request: http.IncomingMessage,
  response: http.ServerResponse,
  next: () => void,
) => void;

let server: http.Server;
let origin: string;

beforeAll(async () => {
  // Metro's own handler, as the dev server receives it from the config.
  const metro: Handler = config.server.enhanceMiddleware(
    ((_request, response) => response.end('bundle')) satisfies Handler,
    {},
  );
  server = http.createServer((request, response) => {
    // Expo answers `/` with the page itself, before Metro's handler runs.
    if (request.url === '/') {
      response.setHeader('Content-Type', 'text/html');
      response.end('<!DOCTYPE html>');
      return;
    }
    metro(request, response, () => response.end('fallback'));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise((resolve) => server.close(resolve)));

test.each(['/', '/routes/demo-falls-commute', '/index.bundle'])(
  'the dev server isolates %s for SQLite on the web',
  async (path) => {
    // Node's own client: the React Native test setup replaces `fetch`.
    const headers = await new Promise<http.IncomingHttpHeaders>(
      (resolve, reject) =>
        http
          .get(origin + path, (response) => {
            response.resume();
            response.on('end', () => resolve(response.headers));
          })
          .on('error', reject),
    );
    expect(headers['cross-origin-embedder-policy']).toBe('credentialless');
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
  },
);
