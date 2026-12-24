/* ==========================================================================
   SMG Seasonal Theme Runtime Module: christmas-newyear-2027
   Self-contained mount logic; loads 0 CSS/images when disabled.
   ========================================================================== */

(function () {
  const cfg = window.SMG_SEASONAL_THEME_CONFIG;
  if (!cfg || cfg.themeId !== 'christmas-newyear-2027') return;

  function shouldActivateTheme() {
    const host = window.location.hostname || '';
    const isLocalHost =
      window.location.protocol === 'file:' ||
      (Array.isArray(cfg.previewHosts) && cfg.previewHosts.includes(host));

    // Only allow preview query override inside Local Development / Preview hosts
    if (isLocalHost) {
      const params = new URLSearchParams(window.location.search);
      const queryTheme = params.get('theme');
      if (queryTheme === 'off' || queryTheme === 'none' || queryTheme === 'false') {
        return false;
      }
      if (queryTheme === cfg.themeId) {
        return true;
      }
      if (cfg.previewInLocalDev) {
        return true;
      }
    }

    // Outside local preview, obey single master production flag strictly
    return Boolean(cfg.enabled);
  }

  if (!shouldActivateTheme()) {
    return;
  }

  const base = (cfg.basePath || 'themes/christmas-newyear-2027').replace(/\/+$/, '');
  const assetsBase = base + '/assets/';
  const host = window.location.hostname || '';
  const isLocalHost =
    window.location.protocol === 'file:' ||
    (Array.isArray(cfg.previewHosts) && cfg.previewHosts.includes(host));
  const localParams = isLocalHost ? new URLSearchParams(window.location.search) : null;
  let santaController = null;

  function shouldActivateSanta() {
    if (!cfg.santa || !cfg.santa.enabled) return false;
    if (localParams) {
      const qSanta = localParams.get('santa');
      if (qSanta === 'off' || qSanta === 'false' || qSanta === '0') {
        return false;
      }
    }
    return true;
  }

  function mountSantaAnimation(hero) {
    if (!shouldActivateSanta() || santaController) return;
    const scriptId = 'smg-seasonal-santa-js';
    const startSanta = function () {
      if (window.SMG_SANTA_ANIMATION && typeof window.SMG_SANTA_ANIMATION.create === 'function') {
        santaController = window.SMG_SANTA_ANIMATION.create(hero, cfg, assetsBase, localParams);
        if (window.SMG_SEASONAL_RUNTIME) {
          window.SMG_SEASONAL_RUNTIME.santa = santaController;
        }
      }
    };
    if (window.SMG_SANTA_ANIMATION) {
      startSanta();
      return;
    }
    if (document.getElementById(scriptId)) return;
    const s = document.createElement('script');
    s.id = scriptId;
    s.src = base + '/santa.js';
    s.async = true;
    s.onload = startSanta;
    document.body.appendChild(s);
  }

  function injectStylesheet() {
    if (document.getElementById('smg-seasonal-theme-css')) return;
    const link = document.createElement('link');
    link.id = 'smg-seasonal-theme-css';
    link.rel = 'stylesheet';
    link.href = base + '/theme.css';
    document.head.appendChild(link);
  }

  function createImg(filename, className) {
    const img = document.createElement('img');
    img.src = assetsBase + filename;
    img.alt = '';
    img.className = className;
    img.decoding = 'async';
    img.setAttribute('aria-hidden', 'true');
    return img;
  }

  function createSparkles() {
    const wrap = document.createElement('div');
    wrap.className = 'smg-xmas27-sparkles';
    const points = [
      { top: '18%', left: '34%', dur: '4.2s', delay: '0.1s' },
      { top: '24%', left: '63%', dur: '5.1s', delay: '0.8s' },
      { top: '34%', left: '22%', dur: '3.9s', delay: '1.4s' },
      { top: '42%', left: '78%', dur: '4.7s', delay: '0.5s' },
      { top: '52%', left: '15%', dur: '5.4s', delay: '2.0s' },
      { top: '61%', left: '84%', dur: '4.3s', delay: '1.1s' },
      { top: '29%', left: '49%', dur: '6.0s', delay: '2.5s' },
      { top: '74%', left: '27%', dur: '4.6s', delay: '0.4s' },
      { top: '76%', left: '71%', dur: '5.2s', delay: '1.8s' },
      { top: '16%', left: '74%', dur: '4.8s', delay: '2.2s' }
    ];
    points.forEach((p) => {
      const dot = document.createElement('span');
      dot.className = 'smg-xmas27-sparkle';
      dot.style.top = p.top;
      dot.style.left = p.left;
      dot.style.setProperty('--dur', p.dur);
      dot.style.setProperty('--delay', p.delay);
      wrap.appendChild(dot);
    });
    return wrap;
  }

  function mountSeasonalTheme() {
    const hero = document.getElementById('home') || document.querySelector('.hero');
    if (!hero || hero.querySelector('.smg-xmas27-stage')) return;

    injectStylesheet();
    hero.classList.add('smg-theme-xmas27-active');

    // Mount centered greeting image inside .hero__content above .hero__eyebrow
    const heroContent = hero.querySelector('.hero__content');
    if (heroContent && !heroContent.querySelector('.smg-xmas27-greeting')) {
      const greetingWrap = document.createElement('div');
      greetingWrap.className = 'smg-xmas27-greeting';
      greetingWrap.setAttribute('aria-hidden', 'true');
      greetingWrap.appendChild(createImg('09-seasonal-greeting.png', 'smg-xmas27-greeting__img'));
      heroContent.insertBefore(greetingWrap, heroContent.firstChild);
    }

    // Build Hero decorative stage (pointer-events: none)
    const stage = document.createElement('div');
    stage.className = 'smg-xmas27-stage';
    stage.setAttribute('aria-hidden', 'true');

    // Falling snow layers (08-snowfall.png)
    const snowWrap = document.createElement('div');
    snowWrap.className = 'smg-xmas27-snowfall';
    const snowFar = document.createElement('div');
    snowFar.className = 'smg-xmas27-snow-layer smg-xmas27-snow-layer--far';
    const snowNear = document.createElement('div');
    snowNear.className = 'smg-xmas27-snow-layer smg-xmas27-snow-layer--near';
    snowWrap.appendChild(snowFar);
    snowWrap.appendChild(snowNear);
    stage.appendChild(snowWrap);

    // Subtle golden sparkles
    stage.appendChild(createSparkles());

    // Fireworks (07 & 10)
    stage.appendChild(createImg('07-firework.png', 'smg-xmas27-firework smg-xmas27-firework--right'));
    stage.appendChild(createImg('07-firework.png', 'smg-xmas27-firework smg-xmas27-firework--left-main'));
    stage.appendChild(createImg('10-firework-soft.png', 'smg-xmas27-firework smg-xmas27-firework--left-soft'));

    // Top-left & Top-right frosted garlands (04-frosted-top-garland.png)
    stage.appendChild(createImg('04-frosted-top-garland.png', 'smg-xmas27-top-garland smg-xmas27-top-garland--left'));
    stage.appendChild(createImg('04-frosted-top-garland.png', 'smg-xmas27-top-garland smg-xmas27-top-garland--right'));

    // Snowdrifts along bottom edge (06-snowdrifts.png)
    stage.appendChild(createImg('06-snowdrifts.png', 'smg-xmas27-snowdrifts'));

    // Left Christmas tree + warm light halo (01-christmas-tree.png)
    const treeWrap = document.createElement('div');
    treeWrap.className = 'smg-xmas27-tree-wrap';
    const treeGlow = document.createElement('div');
    treeGlow.className = 'smg-xmas27-tree-glow';
    treeWrap.appendChild(treeGlow);
    treeWrap.appendChild(createImg('01-christmas-tree.png', 'smg-xmas27-tree-img'));
    stage.appendChild(treeWrap);

    // Gift boxes at tree base (02-gift-boxes.png)
    stage.appendChild(createImg('02-gift-boxes.png', 'smg-xmas27-gifts'));

    // Gold candle lantern + soft flicker glow (03-gold-lantern.png)
    const lanternWrap = document.createElement('div');
    lanternWrap.className = 'smg-xmas27-lantern-wrap';
    const lanternGlow = document.createElement('div');
    lanternGlow.className = 'smg-xmas27-lantern-glow';
    lanternWrap.appendChild(lanternGlow);
    lanternWrap.appendChild(createImg('03-gold-lantern.png', 'smg-xmas27-lantern-img'));
    stage.appendChild(lanternWrap);

    // Bottom corner frosted foliage (05-frosted-bottom-foliage.png)
    stage.appendChild(createImg('05-frosted-bottom-foliage.png', 'smg-xmas27-bottom-foliage smg-xmas27-bottom-foliage--left'));
    stage.appendChild(createImg('05-frosted-bottom-foliage.png', 'smg-xmas27-bottom-foliage smg-xmas27-bottom-foliage--right'));

    hero.appendChild(stage);

    // Mount Santa Claus Flying Animation + Pixie Dust if enabled
    mountSantaAnimation(hero);

    // Expose clean teardown hook
    window.SMG_SEASONAL_RUNTIME = {
      themeId: cfg.themeId,
      santa: santaController,
      destroy: function () {
        if (santaController && typeof santaController.destroy === 'function') {
          santaController.destroy();
          santaController = null;
        }
        const santaScript = document.getElementById('smg-seasonal-santa-js');
        if (santaScript && santaScript.parentNode) santaScript.parentNode.removeChild(santaScript);
        const cssLink = document.getElementById('smg-seasonal-theme-css');
        if (cssLink && cssLink.parentNode) cssLink.parentNode.removeChild(cssLink);
        const gEl = hero.querySelector('.smg-xmas27-greeting');
        if (gEl && gEl.parentNode) gEl.parentNode.removeChild(gEl);
        const stEl = hero.querySelector('.smg-xmas27-stage');
        if (stEl && stEl.parentNode) stEl.parentNode.removeChild(stEl);
        hero.classList.remove('smg-theme-xmas27-active');
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountSeasonalTheme);
  } else {
    mountSeasonalTheme();
  }
})();
