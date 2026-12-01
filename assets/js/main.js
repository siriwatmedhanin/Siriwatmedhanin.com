/* ===================================================
   SIRIWATMEDHANIN GROUP — Main JavaScript
   =================================================== */

document.addEventListener('DOMContentLoaded', () => {

  // ---- Navbar: scroll effect ----
  const navbar = document.getElementById('navbar');
  const handleScroll = () => {
    if (window.scrollY > 60) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  };
  window.addEventListener('scroll', handleScroll, { passive: true });

  // ---- Navbar: mobile toggle ----
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');

  // Mobile overlay
  const navOverlay = document.getElementById('navOverlay');

  const openMenu = () => {
    navMenu.classList.add('open');
    navOverlay.classList.add('visible');
    navToggle.classList.add('active');
    navToggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  };

  const closeMenu = () => {
    navMenu.classList.remove('open');
    navOverlay.classList.remove('visible');
    navToggle.classList.remove('active');
    navToggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  };

  navToggle.removeEventListener('click', null);
  navToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    navMenu.classList.contains('open') ? closeMenu() : openMenu();
  });

  // Close menu when a link is clicked
  document.querySelectorAll('.navbar__links a').forEach(link => {
    link.addEventListener('click', closeMenu);
  });

  // Close menu when overlay clicked
  navOverlay.addEventListener('click', closeMenu);

  // Close menu when clicking outside
  document.addEventListener('click', (e) => {
    if (!navbar.contains(e.target) && navMenu.classList.contains('open')) {
      closeMenu();
    }
  });

  // ---- Staff Portal dropdown toggle ----
  const staffPortal = document.getElementById('staffPortal');
  const staffPortalBtn = document.getElementById('staffPortalBtn');
  if (staffPortal && staffPortalBtn) {
    staffPortalBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = staffPortal.classList.toggle('is-active');
      staffPortalBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!staffPortal.contains(e.target)) {
        staffPortal.classList.remove('is-active');
        staffPortalBtn.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && staffPortal.classList.contains('is-active')) {
        staffPortal.classList.remove('is-active');
        staffPortalBtn.setAttribute('aria-expanded', 'false');
        staffPortalBtn.focus();
      }
    });
  }

  // ---- Active nav link on scroll ----
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.navbar__links a');

  const activateLink = () => {
    let currentSection = '';
    sections.forEach(section => {
      const sectionTop = section.offsetTop - 100;
      if (window.scrollY >= sectionTop) {
        currentSection = section.getAttribute('id');
      }
    });

    navLinks.forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('href') === `#${currentSection}`) {
        link.classList.add('active');
      }
    });
  };

  window.addEventListener('scroll', activateLink, { passive: true });

  // ---- Fade-in on scroll (Intersection Observer) ----
  const fadeElements = document.querySelectorAll(
    '.service-card, .benefit-item, .why-card, .step, .contact-card, .about__text, .about__visual, .section__header'
  );

  fadeElements.forEach((el, index) => {
    el.classList.add('fade-in');
    // Stagger delay for grid children
    const parent = el.parentElement;
    const siblings = Array.from(parent.children).filter(c => c.classList.contains(el.classList[0]));
    const delayIndex = siblings.indexOf(el);
    if (delayIndex > 0 && delayIndex <= 4) {
      el.classList.add(`fade-in-delay-${delayIndex}`);
    }
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  fadeElements.forEach(el => observer.observe(el));

  // ---- Smooth scroll for anchor links ----
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (targetId === '#') return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        const offset = navbar.offsetHeight + 16;
        const targetTop = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    });
  });

  // ---- Counter animation for stats ----
  const stats = document.querySelectorAll('.stat__number');

  const animateCounter = (el) => {
    const target = el.textContent;
    const isPercent = target.includes('%');
    const num = parseInt(target);
    if (isNaN(num)) return;

    let start = 0;
    const duration = 1500;
    const step = (timestamp) => {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = Math.floor(eased * num) + (isPercent ? '%' : '');
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  stats.forEach(stat => counterObserver.observe(stat));

  // ---- Clickable Service Cards (e.g. SG FRUIT Brand Landing) ----
  document.querySelectorAll('.service-card--clickable').forEach(card => {
    card.addEventListener('click', (e) => {
      // Ignore clicks originating from inside shop buttons or any anchor tag
      if (e.target.closest('.service-card__shop-btns') || e.target.closest('a')) {
        return;
      }
      const href = card.dataset.href;
      if (href) {
        window.location.href = href;
      }
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (!e.target.closest('.service-card__shop-btns') && !e.target.closest('a')) {
          e.preventDefault();
          const href = card.dataset.href;
          if (href) {
            window.location.href = href;
          }
        }
      }
    });
  });

  // Ensure shop buttons stop event propagation so they never trigger card click
  document.querySelectorAll('.service-card__shop-btns a').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });

});

  // ---- Floating Contact — always visible ----

  // ---- Portrait photo: exec card 1 ----
  const exec1Portrait = document.querySelector('.exec-card:first-child .exec-card__portrait');
  if (exec1Portrait) {
    exec1Portrait.innerHTML = '<img src="assets/images/profile-01.png" alt="Natchathon Sirivaddhamedhanin" class="exec-card__portrait-img" />';
  }

  // ---- Portrait photo: exec card 2 ----
  const exec2Portrait = document.querySelector('.exec-team__grid .exec-card:last-child .exec-card__portrait');
  if (exec2Portrait) {
    exec2Portrait.innerHTML = '<img src="assets/images/profile-mom-01.png" alt="Wilailuk Phetkong" class="exec-card__portrait-img" />';
  }

  // ---- Build About Slider (Desktop - inside about__img-wrap) ----
  const aboutImgWrap = document.querySelector('.about__img-wrap');
  if (aboutImgWrap) {
    const slides = [
      'assets/images/photo-slide-01.png',
      'assets/images/photo-slide-02.png',
      'assets/images/photo-slide-03.png',
      'assets/images/photo-slide-04.png',
      'assets/images/photo-slide-05.png',
    ];

    const trackHTML = slides.map(src =>
      `<div class="asd__slide"><img src="${src}" alt="Company Photo" loading="lazy" /></div>`
    ).join('');

    const dotsHTML = slides.map((_, i) =>
      `<button class="asd__dot${i === 0 ? ' active' : ''}" aria-label="Slide ${i+1}"></button>`
    ).join('');

    aboutImgWrap.className = 'asd';
    aboutImgWrap.innerHTML = `
      <div class="asd__track">${trackHTML}</div>
      <div class="asd__dots">${dotsHTML}</div>
    `;
  }

  // ---- Build About Slider Mobile (always injected, shown via CSS only on mobile) ----
  const aboutSection = document.getElementById('about');
  if (aboutSection) {
    const mSlides = [
      'assets/images/photo-slide-01.png',
      'assets/images/photo-slide-02.png',
      'assets/images/photo-slide-03.png',
      'assets/images/photo-slide-04.png',
      'assets/images/photo-slide-05.png',
    ];

    const mTrack = mSlides.map(src =>
      `<div class="asm__slide"><img src="${src}" alt="Company Photo" loading="lazy" /></div>`
    ).join('');

    const mDots = mSlides.map((_, i) =>
      `<button class="asm__dot${i === 0 ? ' active' : ''}" aria-label="Slide ${i+1}"></button>`
    ).join('');

    const mEl = document.createElement('div');
    mEl.className = 'asm';
    mEl.innerHTML = `<div class="asm__track">${mTrack}</div><div class="asm__dots">${mDots}</div>`;

    const aboutGrid = aboutSection.querySelector('.about__grid');
    if (aboutGrid) aboutGrid.insertAdjacentElement('afterend', mEl);
  }

  // ---- About Photo Slider (Desktop) ----
  const sliderTrack = document.querySelector('.asd__track');
  const sliderDots  = document.querySelectorAll('.asd__dot');
  let currentSlide  = 0;
  const totalSlides = 5;
  let sliderTimer;

  function goToSlide(index) {
    currentSlide = (index + totalSlides) % totalSlides;
    if (sliderTrack) sliderTrack.style.transform = `translateX(-${currentSlide * 100}%)`;
    sliderDots.forEach((dot, i) => dot.classList.toggle('active', i === currentSlide));
  }

  function startSlider() {
    sliderTimer = setInterval(() => goToSlide(currentSlide + 1), 3000);
  }

  function resetSlider() {
    clearInterval(sliderTimer);
    startSlider();
  }

  if (sliderTrack) {
    sliderDots.forEach((dot, i) => {
      dot.addEventListener('click', () => { goToSlide(i); resetSlider(); });
    });
    goToSlide(0);
    startSlider();
  }

  // ---- About Photo Slider (Mobile) ----
  const mTrackEl = document.querySelector('.asm__track');
  const mDotEls  = document.querySelectorAll('.asm__dot');
  let mCurrent = 0;
  let mTimer;

  function mGoTo(index) {
    mCurrent = (index + totalSlides) % totalSlides;
    if (mTrackEl) mTrackEl.style.transform = `translateX(-${mCurrent * 100}%)`;
    mDotEls.forEach((dot, i) => dot.classList.toggle('active', i === mCurrent));
  }

  function mStart() {
    mTimer = setInterval(() => mGoTo(mCurrent + 1), 3000);
  }

  if (mTrackEl) {
    mDotEls.forEach((dot, i) => {
      dot.addEventListener('click', () => { mGoTo(i); clearInterval(mTimer); mStart(); });
    });
    mGoTo(0);
    mStart();
  }

  // ---- Cookie Consent Banner & Privacy Policy Modal (PDPA) ----
  (function initCookieAndPrivacy() {
    function setup() {
      const cookieBanner = document.getElementById('cookieBanner');
      const cookieAcceptAllBtn = document.getElementById('cookieAcceptAllBtn');
      const cookieEssentialBtn = document.getElementById('cookieEssentialBtn');
      const privacyModal = document.getElementById('privacyModal');
      const privacyModalClose = document.getElementById('privacyModalClose');
      const privacyModalConfirm = document.getElementById('privacyModalConfirm');
      const privacyModalBackdrop = document.getElementById('privacyModalBackdrop');
      const openPrivacyPolicyLink = document.getElementById('openPrivacyPolicyLink');

      // Check existing consent in localStorage
      try {
        const savedConsent = localStorage.getItem('smg_cookie_consent');
        if (!savedConsent && cookieBanner) {
          setTimeout(() => {
            cookieBanner.style.display = 'block';
            requestAnimationFrame(() => {
              cookieBanner.classList.add('cookie-banner--visible');
            });
          }, 400);
        }
      } catch (e) {
        if (cookieBanner) cookieBanner.style.display = 'block';
      }

      function handleConsent(type) {
        try {
          localStorage.setItem('smg_cookie_consent', JSON.stringify({
            choice: type,
            timestamp: new Date().toISOString()
          }));
        } catch (e) {}

        if (cookieBanner) {
          cookieBanner.classList.remove('cookie-banner--visible');
          setTimeout(() => {
            cookieBanner.style.display = 'none';
          }, 350);
        }
      }

      if (cookieAcceptAllBtn) {
        cookieAcceptAllBtn.addEventListener('click', () => handleConsent('all'));
      }
      if (cookieEssentialBtn) {
        cookieEssentialBtn.addEventListener('click', () => handleConsent('essential'));
      }

      // Modal helpers
      function openPrivacyModal() {
        if (!privacyModal) return;
        privacyModal.hidden = false;
        document.body.classList.add('modal-open');
        requestAnimationFrame(() => {
          privacyModal.classList.add('privacy-modal--visible');
        });
      }

      function closePrivacyModal() {
        if (!privacyModal) return;
        privacyModal.classList.remove('privacy-modal--visible');
        document.body.classList.remove('modal-open');
        setTimeout(() => {
          privacyModal.hidden = true;
        }, 300);
      }

      if (openPrivacyPolicyLink) {
        openPrivacyPolicyLink.addEventListener('click', (e) => {
          e.preventDefault();
          openPrivacyModal();
        });
      }

      // Delegate click on any cookie-banner privacy link (even after language switch)
      document.addEventListener('click', (e) => {
        const link = e.target.closest('#cookiePrivacyLink, .cookie-banner__link');
        if (link) {
          e.preventDefault();
          openPrivacyModal();
        }
      });

      if (privacyModalClose) {
        privacyModalClose.addEventListener('click', closePrivacyModal);
      }
      if (privacyModalConfirm) {
        privacyModalConfirm.addEventListener('click', closePrivacyModal);
      }
      if (privacyModalBackdrop) {
        privacyModalBackdrop.addEventListener('click', closePrivacyModal);
      }
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && privacyModal && !privacyModal.hidden) {
          closePrivacyModal();
        }
      });
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setup);
    } else {
      setup();
    }
  })();

  // ---- Guilloche Iridescent Holographic Foil (Tilt & Mouse Reactive) ----
  (() => {
    const LERP = 0.12;
    let currentX = 50;
    let currentY = 50;
    let currentAngle = 135;
    let targetX = 50;
    let targetY = 50;
    let targetAngle = 135;
    let rafId = null;
    let isInteractive = false;
    let lastOrientationTs = 0;
    let permissionRequested = false;

    const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

    function applyHoloStyles() {
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--holo-x', currentX.toFixed(2) + '%');
      rootStyle.setProperty('--holo-y', currentY.toFixed(2) + '%');
      rootStyle.setProperty('--holo-angle', currentAngle.toFixed(2) + 'deg');
    }

    function tick() {
      if (document.hidden) {
        rafId = null;
        return;
      }

      const dx = targetX - currentX;
      const dy = targetY - currentY;
      const da = targetAngle - currentAngle;

      currentX += dx * LERP;
      currentY += dy * LERP;
      currentAngle += da * LERP;

      applyHoloStyles();

      if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05 || Math.abs(da) > 0.05) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentX = targetX;
        currentY = targetY;
        currentAngle = targetAngle;
        applyHoloStyles();
        rafId = null;
      }
    }

    function scheduleTick() {
      if (!document.hidden && rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function activateInteractive() {
      if (!isInteractive) {
        isInteractive = true;
        document.documentElement.classList.add('holo-reactive');
      }
      scheduleTick();
    }

    function handleMouseMove(e) {
      if (Date.now() - lastOrientationTs < 1500) return;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = (e.clientX / vw) * 2 - 1;
      const ny = (e.clientY / vh) * 2 - 1;

      targetX = 50 + clamp(nx, -1, 1) * 42;
      targetY = 50 + clamp(ny, -1, 1) * 42;
      targetAngle = 135 + clamp(nx, -1, 1) * 35 - clamp(ny, -1, 1) * 25;
      activateInteractive();
    }

    function handleOrientation(e) {
      if (e.gamma === null && e.beta === null) return;
      lastOrientationTs = Date.now();
      const gamma = clamp(e.gamma ?? 0, -45, 45);
      const beta = clamp((e.beta ?? 35) - 35, -45, 45);

      targetX = 50 + (gamma / 45) * 45;
      targetY = 50 + (beta / 45) * 45;
      targetAngle = 135 + gamma * 1.4 - beta * 0.8;
      activateInteractive();
    }

    function initHoloFoil() {
      if (!document.querySelector('.hero, .footer')) return;

      window.addEventListener('mousemove', handleMouseMove, { passive: true });

      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const requestOrientationOnce = () => {
          if (permissionRequested) return;
          permissionRequested = true;
          DeviceOrientationEvent.requestPermission()
            .then((state) => {
              if (state === 'granted') {
                window.addEventListener('deviceorientation', handleOrientation, { passive: true });
              }
            })
            .catch(() => {
              // Keep ambient fallback sheen if permission is not granted
            });
        };
        document.addEventListener('touchend', requestOrientationOnce, { once: true, passive: true });
        document.addEventListener('click', requestOrientationOnce, { once: true });
      } else if ('DeviceOrientationEvent' in window) {
        window.addEventListener('deviceorientation', handleOrientation, { passive: true });
      }

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        } else if (isInteractive) {
          scheduleTick();
        }
      });
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initHoloFoil);
    } else {
      initHoloFoil();
    }
  })();

