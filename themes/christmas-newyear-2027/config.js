/* ==========================================================================
   SMG Seasonal Theme Configuration
   Theme ID: christmas-newyear-2027
   Single point of control to enable, disable, or preview the seasonal theme.
   ========================================================================== */

(function () {
  window.SMG_SEASONAL_THEME_CONFIG = {
    themeId: 'christmas-newyear-2027',

    // Master switch for Production: MUST stay false until explicitly approved
    enabled: false,

    // Automatically enable ONLY inside Local Development / Preview environments
    // Override locally with ?theme=off or ?theme=christmas-newyear-2027
    previewInLocalDev: true,
    previewHosts: ['localhost', '127.0.0.1', '[::1]'],

    // Base directory of this module (relative to index.html)
    basePath: 'themes/christmas-newyear-2027'
  };
})();
