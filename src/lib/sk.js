/* The extension's pure modules, in the extension's own load order. Each one
 * hangs itself on globalThis.SK, so importing them for their side effect is
 * all it takes. Never edit src/shared/sk/: run `npm run sync-core`. */
import '../shared/sk/core-config.js';
import '../shared/sk/core-util.js';
import '../shared/sk/core-events.js';
import '../shared/sk/core-features.js';
import '../shared/sk/core-rules.js';
import '../shared/sk/core-registry.js';
import '../shared/sk/core-settings.js';
import '../shared/sk/core-profit.js';
import '../shared/sk/core-names.js';
import '../shared/sk/core-viagogo.js';
import '../shared/sk/core-team.js';
import '../shared/sk/core-sales.js';
import '../shared/sk/core-lastsales.js';
import '../shared/sk/core-market.js';
import '../shared/sk/core-stubhub.js';
import '../shared/sk/core-layouts.js';
import '../shared/sk/core-listscan.js';
import '../shared/sk/core-pricewatch.js';
import '../shared/sk/core-listingsync.js';
import '../shared/sk/core-face.js';
import '../shared/sk/core-score.js';
import '../shared/sk/core-stages.js';
import '../shared/sk/core-whose.js';
import '../shared/sk/core-ticketalerts.js';
import '../shared/sk/core-update.js';
import '../shared/sk/core-changes.js';
import '../shared/sk/core-whatsnew.js';
import '../shared/sk/core-returns.js';
import '../shared/sk/core-reviews.js';
import '../shared/sk/core-maps.js';
import '../shared/sk/sites-ebileta.js';
import '../shared/sk/sites-efinity.js';
import '../shared/sk/sites-posttick.js';

export const SK = globalThis.SK;
