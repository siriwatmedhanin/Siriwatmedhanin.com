/* ==========================================================================
   SMG Seasonal Theme Configuration
   Theme ID: christmas-newyear-2027
   Single point of control to enable, disable, or customize the seasonal theme
   and Santa Claus flying animation.
   ========================================================================== */

(function () {
  window.SMG_SEASONAL_THEME_CONFIG = {
    themeId: 'christmas-newyear-2027',

    // Master switch for Production (set false to instantly disable seasonal theme)
    enabled: true,

    // Automatically enable ONLY inside Local Development / Preview environments
    // Override locally with ?theme=off or ?theme=christmas-newyear-2027
    previewInLocalDev: true,
    previewHosts: ['localhost', '127.0.0.1', '[::1]'],

    // Base directory of this module (relative to index.html)
    basePath: 'themes/christmas-newyear-2027',
    assetVersion: '20261225-timing',

    // Santa Claus & Reindeer Flying Animation (sub-feature; obeys master theme flag first)
    santa: {
      // Set false to disable Santa animation while keeping other holiday decorations
      enabled: true,

      // Verified actual dimensions of optimized 4x2 WebP sprite sheet (420x280 per frame)
      spriteFile: 'santa-sleigh-sprite.webp',
      spriteWidth: 1680,
      spriteHeight: 560,
      cols: 4,
      rows: 2,
      totalFrames: 8,

      // Reindeer leg cycle speed (exact divisor of 60Hz/120Hz displays for zero cadence judder)
      fps: 12,

      // Flight timing & loop (milliseconds)
      initialDelayMs: 1500,    // First flight 1.5s after page open (once sprite sheet is ready)
      flightDurationMs: 14000, // 14s per crossing (smooth & unhurried)
      repeatIntervalMs: 20000, // Repeat every 20s from previous flight start (14s flight + 6s rest)
      restDurationMs: 6000,    // 6s rest gap between flights (prevents overlap)

      // Tunable visual multipliers
      scaleDesktop: 1.0,
      scaleMobile: 1.0,
      sparkleDensity: 1.0,     // 0.5 (subtle) to 1.5 (rich)
      zIndex: 8                // Above Hero text & fireworks (z:2-6), behind Christmas tree & garlands (z:10) & Navbar (1000)
    }
  };
})();
