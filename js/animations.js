document.addEventListener('DOMContentLoaded', () => {
    // #region Helpers

    const $ = (selector, parent = document) => parent.querySelector(selector);
    const $$ = (selector, parent = document) => parent.querySelectorAll(selector);
    const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

    // Debounce util (mutualisé pour colors / video)
    const debounce = (fn, ms = 150) => {
      let t = null;
      return (...args) => {
        if (t) clearTimeout(t);
        t = setTimeout(() => {
          fn(...args);
          t = null;
        }, ms);
      };
    };

    // Breakpoints

    const bp = {
      mobile: window.matchMedia('(max-width: 991px)'),
      desktop: window.matchMedia('(min-width: 992px)'),
    };

    const isMobile = () => bp.mobile.matches;
    const isDesktop = () => bp.desktop.matches;

    // SplitText

    const createLinesMask = (el, options = {}) => {
      const { stagger = 0.02, duration = 0.35, ease = 'power2.out' } = options;

      const split = new SplitText(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'line',
      });
      const targets = split.lines;

      gsap.set(targets, { yPercent: 110 });

      return {
        in: ({ delay = 0 } = {}) =>
          gsap.to(targets, {
            yPercent: 0,
            duration,
            ease,
            stagger,
            delay,
            overwrite: true,
          }),
        out: ({ delay = 0 } = {}) =>
          gsap.to(targets, {
            yPercent: -110,
            duration: 0.22,
            ease: 'power2.in',
            stagger: 0.01,
            delay: 0,
            overwrite: true,
          }),
        revert: () => split.revert(),
      };
    };

    const createCharsMask = (el, options = {}) => {
      const { stagger = 0.006, duration = 0.32, ease = 'power2.out' } = options;

      const split = new SplitText(el, {
        type: 'lines,chars',
        mask: 'lines',
        linesClass: 'line',
      });
      const targets = split.chars;

      gsap.set(targets, { yPercent: 110 });

      return {
        in: ({ delay = 0 } = {}) =>
          gsap.to(targets, {
            yPercent: 0,
            duration,
            ease,
            stagger,
            delay,
            overwrite: true,
          }),
        out: ({ delay = 0 } = {}) =>
          gsap.to(targets, {
            yPercent: -110,
            duration: 0.2,
            ease: 'power2.in',
            stagger: 0.004,
            delay: 0,
            overwrite: true,
          }),
        revert: () => split.revert(),
      };
    };

    const initAnimations = (parent = document, excludeSelector = '') => {
      const all = $$('[data-anim]', parent);
      const els = excludeSelector ? [...all].filter((el) => !el.closest(excludeSelector)) : [...all];
      if (!els.length) return null;

      const instances = [];

      els.forEach((el) => {
        const type = el.dataset.anim;
        const stagger = parseFloat(el.dataset.animStagger) || undefined;
        const duration = parseFloat(el.dataset.animDuration) || undefined;
        const ease = el.dataset.animEase || undefined;

        const opts = { stagger, duration, ease };
        let anim = null;

        if (type === 'lines-mask') {
          anim = createLinesMask(el, opts);
        }

        if (type === 'chars-mask') {
          anim = createCharsMask(el, opts);
        }

        if (anim) instances.push(anim);
      });

      if (!instances.length) return null;

      return {
        in: (opts) => instances.forEach((a) => a.in(opts)),
        out: (opts) => instances.forEach((a) => a.out(opts)),
        revert: () => instances.forEach((a) => a.revert()),
      };
    };

    // #region Loader

    const initLoader = () => {
      const loaderWrapper = $('.loader');
      const loaderCounter = $('.loader_counter');
      const loaderProgressFill = $('.loader_progress_fill');
      const loaderVideo = $('.loader_video');
      const gammeContainer = $('.gamme_container');
      const navbar = $('.navbar');
      const hud = $('.hud');
      const hudLeft = $('.hud_left');
      const hudRight = $('.hud_right');
      const canvas = $('canvas');

      if ('scrollRestoration' in history) {
        history.scrollRestoration = 'manual';
      }

      window.scrollTo(0, 0);
      window.lenis?.scrollTo(0, { immediate: true });

      window.addEventListener('load', () => {
        window.scrollTo(0, 0);
        window.lenis?.scrollTo(0, { immediate: true });
      });

      requestAnimationFrame(() => {
        window.scrollTo(0, 0);
        window.lenis?.scrollTo(0, { immediate: true });
      });

      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      window.lenis?.stop();

      const hideTargets = [gammeContainer, navbar, hud, canvas].filter(Boolean);
      hideTargets.forEach((el) => gsap.set(el, { autoAlpha: 0 }));
      gsap.set(document.body, { '--loader-reveal': '100vh' });

      let sceneReady = false;
      let videoEnded = false;
      let entered = false;
      const loaderStartTime = Date.now();
      const MIN_LOADER_DURATION = 900; // Snappy dynamic loader - fast reveal without sacrificing visual fidelity

      const percentObj = { value: 0 };
      const updatePercent = () => {
        const pct = Math.min(100, Math.round(percentObj.value));
        const pctStr = `${pct}%`;
        if (loaderCounter) loaderCounter.textContent = pctStr;
        if (loaderProgressFill) loaderProgressFill.style.width = pctStr;
        const loaderTitle = $('.loader_title');
        if (loaderTitle) loaderTitle.style.setProperty('--load-progress', pctStr);
      };
      updatePercent();

      // Smooth progressive climb towards 85% over 0.7s
      gsap.to(percentObj, {
        value: 85,
        duration: 0.7,
        ease: 'power2.out',
        onUpdate: updatePercent,
      });

      window.addEventListener('assets:progress', (e) => {
        const val = e.detail?.progress || 0;
        if (val > percentObj.value) {
          gsap.to(percentObj, {
            value: Math.min(95, val),
            duration: 0.2,
            ease: 'power1.out',
            onUpdate: updatePercent,
          });
        }
      });

      const enterScene = async () => {
        if (entered || !videoEnded || !sceneReady) return;
        entered = true;

        gsap.killTweensOf(percentObj);
        gsap.to(percentObj, {
          value: 100,
          duration: 0.22,
          ease: 'power2.out',
          onUpdate: updatePercent,
        });

        // Brief hold at 100% so user sees completion before the shutter reveal
        await new Promise((resolve) => setTimeout(resolve, 140));

        const tl = gsap.timeline({
          defaults: { ease: 'power3.inOut' },
          delay: 0.05,
          onComplete: () => {
            document.documentElement.style.overflow = '';
            document.body.style.overflow = '';
            window.lenis?.start();

            if (window.ScrollTrigger) ScrollTrigger.refresh();
          },
        });

        tl.to('.loader_progress_container', {
          autoAlpha: 0,
          y: 8,
          duration: 0.2,
          ease: 'power2.in',
        }, 0);

        tl.to('.loader_emblem_mark', {
          scale: 1.2,
          filter: 'drop-shadow(0 0 50px rgba(0, 240, 255, 0.95))',
          duration: 0.35,
          ease: 'power2.out',
        }, 0.02);

        tl.to('.loader_brand_title', {
          letterSpacing: '0.45em',
          duration: 0.35,
          ease: 'power2.out',
        }, 0.02);

        tl.to('.loader_brand-box', {
          autoAlpha: 0,
          scale: 1.05,
          filter: 'blur(8px)',
          duration: 0.35,
          ease: 'power2.in',
        }, 0.15);

        tl.to(
          loaderWrapper,
          {
            autoAlpha: 0,
            duration: 0.45,
            ease: 'power2.inOut',
            onComplete: () => gsap.set(loaderWrapper, { display: 'none' }),
          },
          0.2
        );

        tl.fromTo(
          canvas,
          { autoAlpha: 0, scale: 0.96 },
          { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'power2.out' },
          0.2
        );

        tl.to(document.body, { '--loader-reveal': '0vh', duration: 0.5, ease: 'power2.out' }, 0.2);

        tl.fromTo(
          navbar,
          { autoAlpha: 0, yPercent: -100 },
          { autoAlpha: 1, yPercent: 0, duration: 0.55, ease: 'power3.out' },
          0.25
        );

        if (hud) tl.set(hud, { autoAlpha: 1 }, 0.25);
        tl.fromTo(hudLeft, { autoAlpha: 0, x: '-4rem' }, { autoAlpha: 1, x: '0rem', duration: 0.5, ease: 'power3.out' }, 0.25);
        tl.fromTo(hudRight, { autoAlpha: 0, x: '4rem' }, { autoAlpha: 1, x: '0rem', duration: 0.5, ease: 'power3.out' }, 0.25);
        tl.fromTo(gammeContainer, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.55, ease: 'power2.out' }, 0.25);
        tl.fromTo('.hero_swatch_dock', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0.3);

        if (typeof window.loader?.play === 'function') {
          await window.loader.play();
        }
      };

      const onSceneReady = () => {
        if (sceneReady) return;
        sceneReady = true;
        const elapsed = Date.now() - loaderStartTime;
        const remaining = Math.max(0, MIN_LOADER_DURATION - elapsed);
        setTimeout(() => {
          enterScene();
        }, remaining);
      };
      window.addEventListener('carousel:ready', onSceneReady);
      if (window.carousel && window.__sceneReady) {
        onSceneReady();
      }

      if (loaderVideo) {
        loaderVideo.muted = true;
        loaderVideo.playsInline = true;
        loaderVideo.loop = false;

        let videoStarted = false;
        const videoTimeout = setTimeout(() => {
          if (!videoStarted && !videoEnded) {
            videoEnded = true;
            enterScene();
          }
        }, 1500);

        loaderVideo.addEventListener('playing', () => {
          videoStarted = true;
          clearTimeout(videoTimeout);
        });

        loaderVideo.addEventListener('ended', () => {
          videoEnded = true;
          enterScene();
        });

        loaderVideo.addEventListener('error', () => {
          clearTimeout(videoTimeout);
          videoEnded = true;
          enterScene();
        });
      } else {
        videoEnded = true;
      }
    };

    // #region Navbar

    // Sound Button

    const initSoundToggle = () => {
      const sound = $('.navbar_sound');
      if (!sound) return;

      const label = $('div:first-child', sound);
      const bars = $$('svg rect', sound);
      let isMuted = false;
      let playing = false;

      const animateBar = (bar) => {
        if (!playing) return;
        const h = gsap.utils.random(2, 8, 0.1);
        gsap.to(bar, {
          attr: { height: h, y: (8 - h) / 2 },
          duration: gsap.utils.random(0.2, 0.5),
          ease: 'power1.inOut',
          onComplete: () => animateBar(bar),
        });
      };

      const start = () => {
        playing = true;
        bars.forEach(animateBar);
      };

      const stop = () => {
        playing = false;
        gsap.killTweensOf(bars);
        gsap.to(bars, {
          attr: { height: 2, y: 3 },
          duration: 0.3,
          ease: 'power2.out',
        });
      };

      sound.addEventListener('click', () => {
        isMuted = !isMuted;
        sound.classList.toggle('is-muted', isMuted);
        label.textContent = isMuted ? 'OFF' : 'ON';
        isMuted ? stop() : start();
      });

      start();
    };

    // Scroll Button

    const initScrollIcon = () => {
      const wrappers = $$('.icon-scroll_wrapper');
      if (!wrappers.length) return;

      wrappers.forEach((wrapper) => {
        const arrows = $$('svg > g', wrapper);
        if (arrows.length !== 3) return;

        const [first, middle, last] = arrows;

        gsap.set([first, middle, last], { opacity: 0, scale: 0, transformOrigin: '50% 50%' });
        gsap.set(first, { y: 100 });
        gsap.set(last, { y: -100 });

        const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });

        tl.to(first, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'power2.out' }).to(middle, { opacity: 1, scale: 1, duration: 0.6, ease: 'power2.out' }, '-=0.4').to(last, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'power2.out' }, '-=0.4').to(
          [first, middle, last],
          {
            opacity: 0,
            duration: 0.4,
            ease: 'power2.in',
            stagger: 0.25,
          },
          '+=0.3',
        );
      });
    };

    // Menu Button

    const initMenuButton = () => {
      if (!isDesktop()) return;

      const button = $('.navbar_menu-button');
      if (!button) return;

      const circles = $$('svg circle', button);
      if (!circles.length) return;

      gsap.set(circles, { transformOrigin: '50% 50%' });

      let tl = null;

      button.addEventListener('mouseenter', () => {
        if (tl) tl.kill();
        gsap.set(circles, { scale: 1 });

        tl = gsap.timeline({ repeat: -1 });
        tl.to(circles, {
          scale: 0.5,
          duration: 0.4,
          ease: 'power2.inOut',
          stagger: { each: 0.1, from: 'start' },
        }).to(circles, {
          scale: 1,
          duration: 0.4,
          ease: 'power2.inOut',
          stagger: { each: 0.1, from: 'start' },
        });
      });

      button.addEventListener('mouseleave', () => {
        if (tl) tl.kill();
        tl = null;
        gsap.to(circles, {
          scale: 1,
          duration: 0.3,
          ease: 'power2.out',
          overwrite: true,
        });
      });
    };

    // Arrow Button

    const initCarouselArrowsHover = () => {
      if (!isDesktop()) return;

      const arrows = $$('.carousel_arrow');
      if (!arrows.length) return;

      arrows.forEach((arrow) => {
        const shapes = $$('svg path, svg rect', arrow);
        if (!shapes.length) return;

        gsap.set(shapes, { transformOrigin: '50% 50%' });

        let tl = null;

        arrow.addEventListener('mouseenter', () => {
          if (tl) tl.kill();
          gsap.set(shapes, { scale: 1 });

          tl = gsap.timeline({ repeat: -1 });
          tl.to(shapes, {
            scale: 0.5,
            duration: 0.4,
            ease: 'power2.inOut',
            stagger: { each: 0.08, from: 'start' },
          }).to(shapes, {
            scale: 1,
            duration: 0.4,
            ease: 'power2.inOut',
            stagger: { each: 0.08, from: 'start' },
          });
        });

        arrow.addEventListener('mouseleave', () => {
          if (tl) tl.kill();
          tl = null;
          gsap.to(shapes, {
            scale: 1,
            duration: 0.3,
            ease: 'power2.out',
            overwrite: true,
          });
        });
      });
    };

    // Menu Open/close

    const initMenuToggle = () => {
      const button = $('.navbar_menu-button');
      const menu = $('.navbar_menu');
      if (!button || !menu) return;

      const links = $$('.navbar_link', menu);
      if (!links.length) return;

      const middle = $('.navbar_middle', menu);
      const bottom = $('.navbar_bottom', menu);
      const mobileExtras = [middle, bottom].filter(Boolean);

      const linkReveals = [...links].map((link) => createLinesMask(link, { duration: 0.6, stagger: 0.05 }));

      let isOpen = false;
      let animating = false;

      const getOpenHeight = () => (isMobile() ? '100svh' : 'auto');

      gsap.set(menu, { height: 0, opacity: 0, display: 'none', overflow: 'hidden' });
      gsap.set(mobileExtras, { autoAlpha: 0, y: 30 });

      const open = () => {
        if (animating || isOpen) return;
        animating = true;
        isOpen = true;
        button.classList.add('is-open');

        const mobile = isMobile();
        const menuDuration = mobile ? 0.8 : 0.6;
        const linkStagger = mobile ? 0.1 : 0.06;
        const linkDelay = mobile ? 0.45 : 0.3;

        gsap.set(menu, { display: 'flex' });

        gsap.to(menu, {
          height: getOpenHeight(),
          opacity: 1,
          duration: menuDuration,
          ease: 'power3.inOut',
          onComplete: () => {
            animating = false;
          },
        });

        linkReveals.forEach((reveal, i) => {
          reveal.in({ delay: linkDelay + i * linkStagger });
        });

        if (mobile) {
          const extrasDelay = linkDelay + links.length * linkStagger + 0.15;
          gsap.to(mobileExtras, {
            autoAlpha: 1,
            y: 0,
            duration: 0.8,
            ease: 'power3.out',
            stagger: 0.15,
            delay: extrasDelay,
          });
        }
      };

      const close = () => {
        if (animating || !isOpen) return;
        animating = true;
        isOpen = false;
        button.classList.remove('is-open');

        const mobile = isMobile();
        const menuDuration = mobile ? 0.7 : 0.5;
        const closeDelay = mobile ? 0.45 : 0.3;

        if (mobile) {
          gsap.to(mobileExtras, {
            autoAlpha: 0,
            y: 30,
            duration: 0.4,
            ease: 'power2.in',
            stagger: 0.08,
          });
        }

        linkReveals.forEach((reveal, i) => {
          reveal.out({ delay: i * 0.05 });
        });

        gsap.to(menu, {
          height: 0,
          opacity: 0,
          duration: menuDuration,
          ease: 'power3.inOut',
          delay: closeDelay,
          onComplete: () => {
            gsap.set(menu, { display: 'none' });
            gsap.set(mobileExtras, { autoAlpha: 0, y: 30 });
            animating = false;
          },
        });
      };

      button.addEventListener('click', () => {
        isOpen ? close() : open();
      });

      links.forEach((link) => {
        link.addEventListener('click', () => {
          if (isMobile()) close();
        });
      });

      document.addEventListener('click', (e) => {
        if (!isOpen || isMobile()) return;
        if (menu.contains(e.target) || button.contains(e.target)) return;
        close();
      });

      bp.mobile.addEventListener('change', () => {
        if (!isOpen) return;
        gsap.set(menu, { height: getOpenHeight() });
        if (isMobile()) gsap.set(mobileExtras, { autoAlpha: 1, y: 0 });
      });
    };

    // #region Carousel

    // Carousel Text

    const initCarouselText = () => {
      const slides = $$('.carousel_slide');
      const descs = $$('.carousel_desc');
      const titles = $$('.carousel_title-b');
      if (!slides.length || !window.carousel) return null;

      const createMultiReveal = (container, selector, factory) => {
        const els = $$(selector, container);
        if (!els.length) return null;

        const instances = [...els].map((el) => factory(el));

        return {
          in: (opts) => instances.forEach((a) => a.in(opts)),
          out: (opts) => instances.forEach((a) => a.out(opts)),
        };
      };

      const descReveals = [...descs].map((desc) => {
        const lines = createMultiReveal(desc, '[data-anim="lines-mask"]', (el) => createLinesMask(el));
        const chars = createMultiReveal(desc, '[data-anim="chars-mask"]', (el) => createCharsMask(el));
        return {
          in: (opts) => {
            lines?.in(opts);
            chars?.in(opts);
          },
          out: (opts) => {
            lines?.out(opts);
            chars?.out(opts);
          },
        };
      });

      const titleReveals = [...titles].map((title) => createMultiReveal(title, '[data-anim="chars-mask"]', (el) => createCharsMask(el)));
      const slideReveals = [...slides].map((slide) => createMultiReveal(slide, '[data-anim="chars-mask"]', (el) => createCharsMask(el)));

      const fade = (els, activeIndex) => {
        els.forEach((el, i) => {
          gsap.to(el, {
            autoAlpha: i === activeIndex ? 1 : 0,
            duration: 0.5,
            ease: 'power2.inOut',
            overwrite: true,
          });
        });
      };

      slides.forEach((el, i) => gsap.set(el, { autoAlpha: i === window.carousel.index ? 1 : 0 }));
      descs.forEach((el, i) => gsap.set(el, { autoAlpha: i === window.carousel.index ? 1 : 0 }));
      titles.forEach((el, i) => gsap.set(el, { autoAlpha: i === window.carousel.index ? 1 : 0 }));

      window.carousel.changed.connect(({ index, previous }) => {
        fade(slides, index);
        fade(descs, index);
        fade(titles, index);

        descReveals[previous]?.out();
        descReveals[index]?.in({ delay: 0.08 });

        titleReveals[previous]?.out();
        titleReveals[index]?.in({ delay: 0.08 });

        slideReveals[previous]?.out();
        slideReveals[index]?.in({ delay: 0.08 });

        // Synchronize swatch dock pills with arrow navigation
        document.querySelectorAll('.hero_swatch_pill').forEach((pill, i) => {
          pill.classList.toggle('is-active', i === index);
        });

        const HERO_AURA_COLORS = [
          'rgba(144, 137, 211, 0.35)',
          'rgba(0, 166, 226, 0.32)',
          'rgba(219, 148, 128, 0.38)',
          'rgba(238, 177, 105, 0.32)',
          'rgba(74, 144, 226, 0.36)',
          'rgba(255, 101, 157, 0.30)'
        ];
        document.documentElement.style.setProperty('--hero-aura-color', HERO_AURA_COLORS[index] || HERO_AURA_COLORS[0]);
      });

      slideReveals[window.carousel.index]?.in({ delay: 0.1 });

      return {
        inActive: (opts) => {
          descReveals[window.carousel.index]?.in(opts);
          titleReveals[window.carousel.index]?.in(opts);
        },
        outActive: (opts) => {
          descReveals[window.carousel.index]?.out(opts);
          titleReveals[window.carousel.index]?.out(opts);
        },
      };
    };

    // Carousel Nav

    const initCarouselNav = () => {
      const prev = $('.carousel_arrow.is-prev');
      const next = $('.carousel_arrow.is-next');
      if (!window.carousel) return;

      prev?.addEventListener('click', () => window.carousel.previous());
      next?.addEventListener('click', () => window.carousel.next());
    };

    const initCarouselPagination = () => {
      const container = $('.carousel_pagination');
      if (!container || !window.carousel) return;

      const svg = $('svg', container);
      const dot = $('.carousel_pagination-dot', container);
      const slides = $$('.carousel_slide');
      const count = slides.length;
      if (!count) return;

      const viewBoxWidth = 1000;
      const padding = 20;
      const usable = viewBoxWidth - padding * 2;

      const indexToX = (i) => padding + (usable / Math.max(count - 1, 1)) * i;
      const xToIndex = (x) => Math.round(((x - padding) / usable) * (count - 1));

      gsap.set(dot, {
        attr: { cx: indexToX(window.carousel.index) },
        transformBox: 'fill-box',
        transformOrigin: '50% 50%',
        x: 0,
      });

      let dotTl = null;

      window.carousel.changed.connect(({ index, previous }) => {
        const delta = index - previous;
        const isWrap = Math.abs(delta) > count / 2;

        if (dotTl) dotTl.kill();
        gsap.killTweensOf(dot);

        if (isWrap) {
          const exitRight = previous > index;
          const slide = 150;
          const exitX = exitRight ? slide : -slide;
          const enterX = exitRight ? -slide : slide;

          dotTl = gsap.timeline();
          dotTl
            .to(dot, { x: exitX, scale: 0, duration: 0.3, ease: 'power2.in' })
            .set(dot, { attr: { cx: indexToX(index) }, x: enterX })
            .to(dot, { x: 0, scale: 1, duration: 0.45, ease: 'power3.out' });
        } else {
          dotTl = gsap.timeline();
          dotTl.to(dot, { attr: { cx: indexToX(index) }, scale: 1, x: 0, duration: 0.6, ease: 'power3.out' });
        }
      });

      const getXFromEvent = (e) => {
        const rect = svg.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const ratio = (clientX - rect.left) / rect.width;
        return clamp(ratio * viewBoxWidth, padding, viewBoxWidth - padding);
      };

      let dragging = false;

      const updateFromPointer = (e) => {
        const x = getXFromEvent(e);
        const targetIndex = clamp(xToIndex(x), 0, count - 1);
        if (targetIndex !== window.carousel.index) {
          window.carousel.goTo(targetIndex);
        }
      };

      container.addEventListener('pointerdown', (e) => {
        dragging = true;
        container.setPointerCapture(e.pointerId);
        updateFromPointer(e);
      });

      container.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        updateFromPointer(e);
      });

      container.addEventListener('pointerup', () => {
        dragging = false;
      });

      container.addEventListener('pointercancel', () => {
        dragging = false;
      });
    };

    // Carousel Gradient Angulaire

    const initGammeGradient = () => {
      const gradient = $('.gamme_gradient');
      if (!gradient || !window.carousel) return;

      const slides = $$('.carousel_slide');
      if (!slides.length) return;

      const step = 360 / slides.length;
      let current = 0;

      gsap.set(gradient, { rotation: 0 });

      window.carousel.changed.connect(({ index, previous }) => {
        let delta = index - previous;
        if (delta > slides.length / 2) delta -= slides.length;
        if (delta < -slides.length / 2) delta += slides.length;

        current -= delta * step;

        gsap.to(gradient, {
          rotation: current,
          duration: 0.8,
          ease: 'power2.inOut',
          overwrite: true,
        });
      });
    };

    // Carousel Color

    const initCarouselColors = () => {
      const slides = $$('.carousel_slide');
      if (!slides.length || !window.carousel) return;

      const root = document.documentElement;

      const applyColors = (slide) => {
        const primary = slide.dataset.tastePrimary;
        const secondary = slide.dataset.tasteSecondary;
        if (primary) root.style.setProperty('--color-scheme-1--taste-primary', primary);
        if (secondary) root.style.setProperty('--color-scheme-1--taste-secondary', secondary);
      };

      const HERO_AURA_COLORS = [
        'rgba(144, 137, 211, 0.35)',
        'rgba(0, 166, 226, 0.32)',
        'rgba(219, 148, 128, 0.38)',
        'rgba(238, 177, 105, 0.32)',
        'rgba(74, 144, 226, 0.36)',
        'rgba(255, 101, 157, 0.30)'
      ];

      const updateHeroElements = (idx) => {
        document.querySelectorAll('.hero_swatch_pill').forEach((pill, i) => {
          pill.classList.toggle('is-active', i === idx);
        });
        document.querySelectorAll('.carousel_list.is-hero .carousel_slide').forEach((slide, i) => {
          slide.classList.toggle('is-active', i === idx);
        });
        root.style.setProperty('--hero-aura-color', HERO_AURA_COLORS[idx] || HERO_AURA_COLORS[0]);
      };

      applyColors(slides[window.carousel.index]);
      updateHeroElements(window.carousel.index);

      const apply = debounce((index) => applyColors(slides[index]), 150);
      window.carousel.changed.connect(({ index }) => {
        apply(index);
        updateHeroElements(index);
      });
    };

    // Carousel Video

    const initCarouselVideo = () => {
      const section = $('.section.is-argument');
      if (!section || !window.carousel) return;

      const items = [...$$('.argument_video', section)].map((wrapper) => ({ wrapper, video: $('video', wrapper) })).filter((it) => it.video);
      if (!items.length) return;

      let inView = false;

      const activate = (video) => {
        video.setAttribute('autoplay', '');
        video.setAttribute('loop', '');
        video.muted = true;
        video.currentTime = 0;
        video.play();
      };

      const pause = (video) => {
        video.pause();
      };

      const onChange = ({ index, previous }) => {
        if (!inView) return;

        items.forEach(({ video }, i) => {
          if (i === index) activate(video);
          else pause(video);
        });
      };

      window.carousel.changed.connect(onChange);

      ScrollTrigger.create({
        trigger: section,
        start: 'top bottom',
        end: 'bottom top',
        onEnter: () => {
          inView = true;
          activate(items[window.carousel.index]?.video);
        },
        onLeave: () => {
          inView = false;
          pause(items[window.carousel.index]?.video);
        },
        onEnterBack: () => {
          inView = true;
          activate(items[window.carousel.index]?.video);
        },
        onLeaveBack: () => {
          inView = false;
          pause(items[window.carousel.index]?.video);
        },
      });
    };

    // #region Sections

    // Section Gamme

    const initSectionGamme = () => {
      const section = $('.section.is-gamme');
      if (!section) return;

      const tl = gsap.timeline({
        defaults: { duration: 0.5, ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: section,
          start: 'bottom bottom',
          toggleActions: 'play none none reverse',
        },
      });

      tl.to('.carousel_pagination, .icon-scroll_wrapper, .carousel_arrow.is-prev, .scroll_discover, .gamme_gradient-wrapper, .hero_swatch_dock, .hero_ambient_aura', { autoAlpha: 0 });

      if (isDesktop()) {
        tl.to('.carousel_title-collection', { autoAlpha: 0 }, '<');
        tl.to('.carousel_nav', { maxWidth: '55%' }, '<');
      }

      if (isMobile()) {
        tl.to('.carousel_arrow.is-next', { autoAlpha: 0 }, '<');
        tl.to('.carousel_title-collection', { y: '-2.5rem' }, '<');
      }
    };

    // Section Profile

    const initSectionProfile = () => {
      const section = $('.section.is-profile');
      if (!section) return;

      const container = $('.profile_container', section);
      if (!container) return;

      const gammeContainer = $('.gamme_container');
      const reveal = initAnimations(section, '.carousel_desc, .carousel_title-b');

      gsap
        .timeline({
          defaults: { duration: 0.5, ease: 'power2.inOut' },
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom bottom',
            toggleActions: 'play reverse play reverse',
            onEnter: () => {
              document.body.classList.add('is-profile-active');
              reveal?.in({ delay: 0 });
              window.carouselText?.inActive({ delay: 0 });
            },
            onEnterBack: () => {
              reveal?.in({ delay: 0 });
              window.carouselText?.inActive({ delay: 0 });
              gsap.to(gammeContainer, { autoAlpha: 1, duration: 0.5, ease: 'power2.inOut' });
            },
            onLeave: () => {
              reveal?.out();
              window.carouselText?.outActive();
              gsap.to(gammeContainer, { autoAlpha: 0, duration: 0.5, ease: 'power2.inOut' });
            },
            onLeaveBack: () => {
              document.body.classList.remove('is-profile-active');
              reveal?.out();
              window.carouselText?.outActive();
            },
          },
        })
        .fromTo(container, { autoAlpha: 0 }, { autoAlpha: 1 })
        .fromTo('.carousel_title-bis-wrapper', { autoAlpha: 0 }, { autoAlpha: 1 }, '<');
    };

    // Section Benefits

    const initSectionBenefits = () => {
      const sections = $$('.section.is-benefits');
      if (!sections.length) return;
      sections.forEach((section) => {
        const container = $('.benefits_container', section);
        if (!container) return;
        const reveal = initAnimations(section);

        gsap.set(section, { '--line': 0 });

        gsap
          .timeline({
            defaults: { duration: 0.35, ease: 'power2.out' },
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom bottom',
              toggleActions: 'play reverse play reverse',
              onEnter: () => {
                reveal?.in({ delay: 0.05 });
                gsap.fromTo(section, { '--benefits-line': 0 }, { '--benefits-line': 1, duration: 0.5, ease: 'power2.out', delay: 0.25 });
              },
              onEnterBack: () => {
                reveal?.in({ delay: 0.05 });
                gsap.fromTo(section, { '--benefits-line': 0 }, { '--benefits-line': 1, duration: 0.5, ease: 'power2.out', delay: 0.25 });
              },
              onLeave: () => reveal?.out(),
              onLeaveBack: () => reveal?.out(),
            },
          })
          .fromTo(container, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22 });
      });
    };

    const initBenefitsNav = () => {
      const nav = $('.benefits_nav');
      const sections = $$('.section.is-benefits');
      const profileSection = $('.section.is-profile');
      if (!nav || !sections.length || !profileSection) return;

      const icons = $$('.benefits_icon-wrapper', nav);

      const tl = gsap.timeline({
        defaults: { duration: 0.5, ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: profileSection,
          start: 'top bottom',
          endTrigger: sections[sections.length - 1],
          end: 'bottom bottom',
          toggleActions: 'play reverse play reverse',
        },
      });

      tl.fromTo(nav, { autoAlpha: 0 }, { autoAlpha: 1 });

      sections.forEach((section, i) => {
        ScrollTrigger.create({
          trigger: section,
          start: 'top bottom',
          end: 'bottom bottom',
          onToggle: ({ isActive }) => icons[i]?.classList.toggle('is-active', isActive),
        });
      });
    };

    // Section Argument

    const initSectionArgument = () => {
      const section = $('.section.is-argument');
      if (!section) return;

      const svgShapes = $$('.argument_svg svg path, .argument_svg svg polygon', section);
      const svgBlur = $('.argument_svg-blur', section);

      gsap.set(svgShapes, { autoAlpha: 0, scale: 0.6, transformOrigin: '50% 50%' });
      if (svgBlur) gsap.set(svgBlur, { autoAlpha: 0 });

      const animateSvgIn = () => {
        gsap.to(svgShapes, {
          autoAlpha: 1,
          scale: 1,
          duration: 0.5,
          ease: 'back.out(2)',
          stagger: 0.04,
          delay: 0.4,
          overwrite: true,
        });
        if (svgBlur) {
          gsap.to(svgBlur, {
            autoAlpha: 1,
            duration: 0.4,
            ease: 'power2.out',
            delay: 1,
            overwrite: true,
          });
        }
      };

      const animateSvgOut = () => {
        gsap.to(svgShapes, {
          autoAlpha: 0,
          scale: 0.6,
          duration: 0.4,
          ease: 'power2.in',
          overwrite: true,
        });
        if (svgBlur) {
          gsap.to(svgBlur, {
            autoAlpha: 0,
            duration: 0.4,
            ease: 'power2.in',
            overwrite: true,
          });
        }
      };

      gsap
        .timeline({
          defaults: { duration: 0.5, ease: 'power2.inOut' },
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom bottom',
            toggleActions: 'play reverse play reverse',
            onEnter: animateSvgIn,
            onEnterBack: animateSvgIn,
            onLeave: animateSvgOut,
            onLeaveBack: animateSvgOut,
          },
        })
        .fromTo('.argument_container', { autoAlpha: 0 }, { autoAlpha: 1 })
        .fromTo('.gradient_overlay', { autoAlpha: 1 }, { autoAlpha: 0 }, '<');
    };

    // Section Full Gamme

    const initSectionFullGamme = () => {
      const section = $('.section.is-full-gamme');
      if (!section) return;

      gsap.timeline({
        defaults: { duration: 0.5, ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: section,
          start: 'top bottom',
          end: 'bottom bottom',
          toggleActions: 'play reverse play reverse',
          onEnter: () => document.body.classList.remove('is-profile-active'),
          onLeaveBack: () => document.body.classList.add('is-profile-active'),
        },
      });
    };

    // Section FAQ (mobile : fade out du HUD)

    const initSectionFaq = () => {
      if (!isMobile()) return;

      const section = $('.section.is-faq');
      if (!section) return;

      gsap.fromTo(
        '.hud_container',
        { autoAlpha: 1 },
        {
          autoAlpha: 0,
          duration: 0.5,
          ease: 'power2.inOut',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom top',
            toggleActions: 'play reverse play reverse',
          },
        },
      );
    };

    // #region Init

    const initWhenCarousel = (fn) => {
      if (window.carousel) {
        fn();
      } else {
        window.addEventListener('carousel:ready', fn, { once: true });
      }
    };

    const setupCarouselText = () => {
      window.carouselText = initCarouselText();
    };

    initLoader();
    initSoundToggle();
    initMenuButton();
    initMenuToggle();
    initScrollIcon();
    initCarouselArrowsHover();
    initWhenCarousel(setupCarouselText);
    initWhenCarousel(initCarouselNav);
    initWhenCarousel(initCarouselPagination);
    initWhenCarousel(initCarouselColors);
    initWhenCarousel(initGammeGradient);
    initWhenCarousel(initCarouselVideo);
    initSectionGamme();
    initSectionProfile();
    initSectionBenefits();
    initBenefitsNav();
    initSectionArgument();
    initSectionFullGamme();
    initSectionFaq();
  });
