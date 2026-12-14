/* The app's version (package.json, raised only by npm run release; Vite puts
 * it in the build). Outside a build (the tests) there is none. */
/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
