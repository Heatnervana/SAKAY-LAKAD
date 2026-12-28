const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

// The native readiness probes are for development builds only. Expo sets
// NODE_ENV to production before reading this file for release builds and
// `expo export`; Metro then never sees the route, so Expo Router does not list
// the address. The route also checks __DEV__ itself.
const developmentOnly = [/(?:^|[\\/])src[\\/]app[\\/]readiness\.tsx$/];
if (process.env.NODE_ENV === 'production') {
  config.resolver.blockList = [
    ...[config.resolver.blockList ?? []].flat(),
    ...developmentOnly,
  ];
}

// Cross-origin isolation for SQLite on the web. Expo answers `/` before
// Metro's handler runs, so a header set there never reaches that page. The
// headers are added as each response of the dev server starts instead.
const isolation = {
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
const isolated = Symbol.for('sakay-lakad.isolation-headers');

function isolateResponses() {
  const response = http.ServerResponse.prototype;
  if (response[isolated]) return;
  const writeHead = response.writeHead;
  response.writeHead = function (...args) {
    for (const [name, value] of Object.entries(isolation)) {
      if (!this.hasHeader(name)) this.setHeader(name, value);
    }
    return writeHead.apply(this, args);
  };
  response[isolated] = true;
}

const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  // Called only when a dev server starts, not by exports or other tools.
  isolateResponses();
  return enhance?.(middleware, server) ?? middleware;
};

module.exports = config;
