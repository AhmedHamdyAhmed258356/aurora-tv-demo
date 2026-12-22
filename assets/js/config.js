/* Aurora TV — configuration.
   Everything that changes per deployment lives here. The client's server URL
   goes in `serverUrl`; leave it empty to run on the bundled demo dataset. */
window.TV_CONFIG = {
  appName: "Aurora TV",
  version: "1.0.0",

  /* The one place the server is configured.
     Example: "https://tv-api.client-domain.com" — no trailing slash.
     Empty string = bundled demo dataset (works offline, no server needed). */
  serverUrl: "",

  /* Where the bundled sample dataset lives (demo mode only). */
  catalogPath: "assets/data/catalog.json",

  /* Demo admin credentials (the real server reads its own from env). */
  demoAdmin: { user: "admin", pass: "aurora-admin" },

  defaults: {
    lang: "en",
    quality: "auto",
    subtitles: "off"
  },

  /* Demo user profile whose favourites/resume state is used by the player. */
  profileId: "u-viewer",

  /* How long the player keeps its controls on screen after the last key. */
  controlsTimeoutMs: 5000,

  /* Resume a video only if the saved position is past this many seconds. */
  resumeThresholdSec: 8
};
