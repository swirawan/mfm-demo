(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;


  /* Private access gate for the static portfolio demo.
     The key itself is not stored in plaintext; only its SHA-256 digest is compared.
     This is a client-side gate suitable for discouraging casual access on static hosting. */
  const accessGate = document.querySelector('[data-access-gate]');
  const accessForm = document.querySelector('[data-access-gate-form]');
  const accessInput = document.querySelector('[data-access-key-input]');
  const accessError = document.querySelector('[data-access-gate-error]');
  const accessReveal = document.querySelector('[data-access-reveal]');
  const accessSubmit = accessForm?.querySelector('button[type="submit"]');
  const accessSubmitLabel = accessForm?.querySelector('[data-access-submit-label]');
  const ACCESS_GRANTED_KEY = 'mfm-private-demo-access-v1';
  const ACCESS_KEY_SHA256 = 'e6303531f6b77fa270b6bfacf0c8730ec8fcf18b5fdcb577d07841b67350e2b5';
  const pageRegions = () => [document.querySelector('.site-header'), document.querySelector('.mobile-menu'), document.querySelector('main'), document.querySelector('.site-footer')].filter(Boolean);
  const setPageInert = (inert) => pageRegions().forEach((el) => { el.inert = inert; });

  const hasPrivateAccess = () => {
    try { return window.localStorage.getItem(ACCESS_GRANTED_KEY) === 'true'; }
    catch (_) { return false; }
  };

  const sha256Hex = async (value) => {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  };

  /* One visible state per moment: idle → typing → checking → error | success. */
  const setGateState = (state, message = '') => {
    if (!accessForm) return;
    accessForm.dataset.state = state;
    if (accessError) accessError.textContent = message;
    accessInput?.setAttribute('aria-invalid', state === 'error' ? 'true' : 'false');
    if (accessSubmitLabel) accessSubmitLabel.textContent = state === 'checking' ? 'Checking…' : state === 'success' ? 'Welcome' : 'Enter preview';
    accessSubmit?.toggleAttribute('disabled', state === 'checking' || state === 'success');
  };

  /* Hero entrance: plays once, at the moment the first-time visitor actually
     sees the page (after the invitation and notice), never on a repeat visit. */
  const heroSection = document.querySelector('[data-hero]');
  let heroAwaiting = false;
  const holdHeroEntrance = () => {
    if (reduceMotion || !heroSection) return;
    heroAwaiting = true;
    document.documentElement.classList.add('hero-await');
  };
  const playHeroEntrance = () => {
    if (!heroAwaiting || !heroSection) return;
    heroAwaiting = false;
    heroSection.classList.add('is-revealing');
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('hero-await')));
    window.setTimeout(() => heroSection.classList.remove('is-revealing'), 1400);
  };

  const unlockPrivateDemo = () => {
    try { window.localStorage.setItem(ACCESS_GRANTED_KEY, 'true'); } catch (_) {}
    setGateState('success', 'Key accepted. Opening the preview…');
    window.setTimeout(() => {
      accessGate?.classList.add('is-unlocked');
      document.body.classList.remove('access-gate-open');
      setPageInert(false);
      // Intended first-entry sequence: access key -> independent-concept notice -> website.
      window.setTimeout(() => {
        accessGate?.remove();
        openDemoNotice({ force: true });
      }, reduceMotion ? 0 : 240);
    }, reduceMotion ? 0 : 360);
  };

  const showPrivateGate = () => {
    if (!accessGate) return;
    accessGate.classList.add('is-open');
    document.body.classList.add('access-gate-open');
    setPageInert(true);
    // Desktop gets the caret straight away; on touch, let the visitor tap so the
    // keyboard never covers the instruction before it has been read.
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) accessInput?.focus({ preventScroll: true });
  };

  accessInput?.addEventListener('input', () => {
    if (accessForm?.dataset.state === 'checking' || accessForm?.dataset.state === 'success') return;
    setGateState(accessInput.value ? 'typing' : 'idle');
  });
  accessInput?.addEventListener('focus', () => {
    // Keep the field and button above the iOS keyboard.
    window.setTimeout(() => accessForm?.scrollIntoView({ block: 'nearest', behavior: 'auto' }), 280);
  });
  accessReveal?.addEventListener('click', () => {
    if (!accessInput) return;
    const show = accessInput.type === 'password';
    accessInput.type = show ? 'text' : 'password';
    accessReveal.textContent = show ? 'Hide' : 'Show';
    accessReveal.setAttribute('aria-pressed', String(show));
    accessInput.focus({ preventScroll: true });
  });

  accessForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const value = (accessInput?.value || '').trim();
    if (!value) {
      setGateState('error', 'Enter the access key to continue.');
      accessInput?.focus();
      return;
    }
    setGateState('checking', 'Checking your key…');
    try {
      const digest = await sha256Hex(value);
      if (digest === ACCESS_KEY_SHA256) {
        unlockPrivateDemo();
      } else {
        setGateState('error', 'That key doesn’t match. Check the invitation and try again.');
        accessInput?.focus();
        accessInput?.select();
      }
    } catch (_) {
      setGateState('error', 'This browser could not check the key. Try Safari or Chrome.');
    }
  });

  /* Portfolio demonstration notice. Shows on first visit unless the visitor
     explicitly chooses not to see it again. The footer can always reopen it. */
  const demoNotice = document.querySelector('[data-demo-notice]');
  const demoNoticeClose = document.querySelector('[data-close-demo-notice]');
  const demoNoticeRemember = document.querySelector('[data-demo-notice-remember]');
  const demoNoticeOpenButtons = document.querySelectorAll('[data-open-demo-notice]');
  const demoNoticePanel = demoNotice?.querySelector('.demo-notice-panel');
  const demoNoticeTitle = document.getElementById('demo-notice-title');
  const DEMO_NOTICE_KEY = 'mfm-portfolio-demo-notice-dismissed-v1';
  let demoNoticePreviousFocus = null;

  const demoNoticeDismissed = () => {
    try { return window.localStorage.getItem(DEMO_NOTICE_KEY) === 'true'; }
    catch (_) { return false; }
  };

  const openDemoNotice = ({ force = false } = {}) => {
    if (!demoNotice || (!force && demoNoticeDismissed())) return;
    demoNoticePreviousFocus = document.activeElement;
    demoNotice.classList.add('is-open');
    demoNotice.setAttribute('aria-hidden', 'false');
    document.body.classList.add('demo-notice-open');

    // Always present the notice from its beginning. Focusing the bottom "View demo"
    // button previously made some browsers restore/scroll the panel to the middle.
    if (demoNoticePanel) demoNoticePanel.scrollTop = 0;
    window.setTimeout(() => {
      if (demoNoticePanel) demoNoticePanel.scrollTop = 0;
      demoNoticeTitle?.focus?.({ preventScroll: true });
    }, reduceMotion ? 0 : 180);
  };

  const closeDemoNotice = () => {
    if (!demoNotice) return;
    if (demoNoticeRemember?.checked) {
      try { window.localStorage.setItem(DEMO_NOTICE_KEY, 'true'); } catch (_) {}
    }
    demoNotice.classList.remove('is-open');
    demoNotice.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('demo-notice-open');
    demoNoticePreviousFocus?.focus?.();
    playHeroEntrance();
  };

  demoNoticeClose?.addEventListener('click', closeDemoNotice);
  demoNoticeOpenButtons.forEach((button) => button.addEventListener('click', () => openDemoNotice({ force: true })));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && demoNotice?.classList.contains('is-open')) closeDemoNotice();
  });
  if (hasPrivateAccess()) {
    accessGate?.remove();
    if (!demoNoticeDismissed()) holdHeroEntrance();
    // If access was previously granted but the visitor never dismissed the demo
    // introduction, still present it automatically on entry.
    openDemoNotice();
  } else {
    holdHeroEntrance();
    showPrivateGate();
  }
  if (!heroAwaiting) document.documentElement.classList.remove('hero-await');

  /* Header + mobile menu */
  const header = document.querySelector('[data-header]');
  const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const menuButton = document.querySelector('[data-menu-button]');
  const mobileMenu = document.querySelector('[data-mobile-menu]');
  menuButton?.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!open));
    mobileMenu?.classList.toggle('is-open', !open);
  });
  mobileMenu?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    menuButton?.setAttribute('aria-expanded', 'false');
    mobileMenu.classList.remove('is-open');
  }));


  /* Truly continuous rails: requestAnimationFrame + modulo wrapping keeps the loop
     mathematically continuous instead of restarting a CSS keyframe. */
  const initContinuousRail = (root) => {
    const track = root.querySelector('[data-loop-track]');
    const source = track?.querySelector('[data-loop-segment]');
    if (!track || !source) return;

    const speed = Number(root.dataset.speed || 30); // pixels per second
    const viewport = root.querySelector('.affiliate-viewport') || root;
    let segmentWidth = 0;
    let offset = 0;
    let paused = false;
    let raf = 0;
    let last = performance.now();
    let resizeTimer = 0;

    const rebuild = () => {
      [...track.children].slice(1).forEach(el => el.remove());
      source.removeAttribute('aria-hidden');
      source.style.flex = '0 0 auto';
      segmentWidth = source.getBoundingClientRect().width;
      if (!segmentWidth) return;

      const copies = Math.max(3, Math.ceil(viewport.clientWidth / segmentWidth) + 3);
      for (let i = 1; i < copies; i += 1) {
        const clone = source.cloneNode(true);
        clone.removeAttribute('data-loop-segment');
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      }
      offset = 0;
      track.style.transform = 'translate3d(0,0,0)';
    };

    const tick = (now) => {
      const dt = Math.min(50, now - last);
      last = now;
      if (!paused && document.visibilityState === 'visible' && segmentWidth > 0) {
        offset -= speed * (dt / 1000);
        while (offset <= -segmentWidth) offset += segmentWidth;
        track.style.transform = `translate3d(${offset.toFixed(3)}px,0,0)`;
      }
      raf = requestAnimationFrame(tick);
    };

    root.addEventListener('mouseenter', () => { paused = true; });
    root.addEventListener('mouseleave', () => { paused = false; last = performance.now(); });
    root.addEventListener('focusin', () => { paused = true; });
    root.addEventListener('focusout', () => { paused = false; last = performance.now(); });

    rebuild();
    document.fonts?.ready?.then(rebuild);
    root.querySelectorAll('img').forEach(img => {
      if (!img.complete) img.addEventListener('load', rebuild, { once: true });
    });
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(rebuild, 180);
    }, { passive: true });

    if (!reduceMotion) raf = requestAnimationFrame(tick);
    else track.style.transform = 'none';
  };
  document.querySelectorAll('[data-loop-marquee]').forEach(initContinuousRail);

  /* Reveal motion */
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
  }


  /* Editorial article transition inspired by the supplied CodePen reference.
     The image and copy enter as one composition, then settle with a very
     restrained focus scale so it feels editorial rather than gimmicky. */
  const articleTransition = document.querySelector('[data-article-transition]');
  if (articleTransition) {
    if (!reduceMotion && 'IntersectionObserver' in window) {
      const articleIO = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('article-transition--active');
            articleIO.unobserve(entry.target);
          }
        });
      }, { threshold: 0.24, rootMargin: '0px 0px -8% 0px' });
      articleIO.observe(articleTransition);
    } else {
      articleTransition.classList.add('article-transition--active');
    }
  }

  /* ---------------------------------------------------------------------
     Departure Edit + Voyages — one editorial viewer per tab.
     Manual browsing by default. Split-flap motion runs only when a visitor
     selects an item or explicitly starts playback; playback pauses when the
     board leaves the viewport or the tab is hidden. Everything that describes
     an item (image, flaps, details, CTA) is written in one synchronous render
     guarded by a generation token, so rapid navigation cannot desync it.
     --------------------------------------------------------------------- */
  const pad2 = (n) => String(n).padStart(2, '0');
  const FLAP_GLYPHS = 'ABCDEFGHIJKLMNOPRSTUVWY0123456789/';

  const buildFlapRow = (row, length) => {
    if (!row) return;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < length; i += 1) {
      const tile = document.createElement('span');
      tile.className = 'flap is-blank';
      const glyph = document.createElement('span');
      glyph.className = 'flap-glyph';
      glyph.textContent = ' ';
      tile.appendChild(glyph);
      frag.appendChild(tile);
    }
    row.replaceChildren(frag);
    row.flapGen = 0;
  };

  const setFlapRow = (row, text, { animate = false, delay = 0 } = {}) => {
    if (!row) return;
    const tiles = [...row.children];
    const target = String(text).toUpperCase().padEnd(tiles.length, ' ').slice(0, tiles.length);
    const gen = (row.flapGen = (row.flapGen || 0) + 1);
    tiles.forEach((tile, i) => {
      const glyph = tile.firstChild;
      const next = target[i];
      glyph.getAnimations?.().forEach((a) => a.cancel());
      const settle = (char) => { glyph.textContent = char; tile.classList.toggle('is-blank', char === ' '); };
      if (!animate || glyph.textContent === next || typeof glyph.animate !== 'function') { settle(next); return; }
      // Two intermediate glyphs, then the destination character.
      const steps = [FLAP_GLYPHS[(i * 7 + gen * 3) % FLAP_GLYPHS.length], FLAP_GLYPHS[(i * 11 + gen * 5) % FLAP_GLYPHS.length], next];
      let step = 0;
      const flip = () => {
        if (row.flapGen !== gen) return;
        const fall = glyph.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-88deg)' }], { duration: 56, easing: 'cubic-bezier(.55,0,1,.45)' });
        fall.onfinish = () => {
          if (row.flapGen !== gen) return;
          settle(steps[step]);
          step += 1;
          const land = glyph.animate([{ transform: 'rotateX(88deg)' }, { transform: 'rotateX(0deg)' }], { duration: 74, easing: 'cubic-bezier(.23,1,.32,1)' });
          land.onfinish = () => { if (row.flapGen === gen && step < steps.length) flip(); };
        };
      };
      window.setTimeout(flip, delay + i * 22);
    });
  };

  const toJourneyTag = (value = '') => value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[\s/])([a-z])/g, (match, prefix, char) => `${prefix}${char.toUpperCase()}`);

  const boardEdits = [
    {
      key: 'lake-como',
      title: 'Lake Como',
      destination: 'LAKE COMO',
      mood: 'LAKESIDE / SLOW',
      stay: '3–5 NIGHTS',
      note: 'PRIVATE BOAT · LONG LUNCH · ONE PERFECT HOTEL',
      season: 'May · June · September',
      bestFor: 'Couples · milestone trips',
      subtitle: 'For travelers who want classic beauty, one perfect hotel, and days with room to breathe.',
      lensQuote: 'The lake is beautiful, but the real luxury is not rushing it.',
      image: 'assets/images/hero-lake.webp',
      imageAlt: 'Villa del Balbianello on Lake Como',
      highlights: ['Private boat afternoons', 'Long lakeside lunches', 'One exceptional hotel base'],
      template: `Hello MFM team,

I would love to learn more about the Lake Como departure edit.

Destination: Lake Como
Mood: Lakeside / Slow
Ideal stay: 3–5 nights
Best season: May · June · September

Travelers:
Hotel style preferences:
Flexibility around dates:
What matters most on this trip:
`
    },
    {
      key: 'kyoto',
      title: 'Kyoto',
      destination: 'KYOTO',
      mood: 'CULTURE / DESIGN',
      stay: '4–6 NIGHTS',
      note: 'EARLY TEMPLES · SMALL STREETS · QUIET RYOKAN',
      season: 'March · April · October',
      bestFor: 'Culture lovers · design-minded travelers',
      subtitle: 'A beautifully paced city break with early temple mornings, thoughtful meals, and a serene ryokan base.',
      lensQuote: 'The quietest hours are the ones I would build the trip around.',
      image: 'assets/images/kyoto-evening.webp',
      imageAlt: 'Kyoto evening street',
      highlights: ['Temple visits before the crowds', 'Small streets and neighborhood shops', 'Quiet ryokan evenings'],
      template: `Hello MFM team,

I would love to learn more about the Kyoto departure edit.

Destination: Kyoto
Mood: Culture / Design
Ideal stay: 4–6 nights
Best season: March · April · October

Travelers:
Hotel style preferences:
Flexibility around dates:
What matters most on this trip:
`
    },
    {
      key: 'southern-africa',
      title: 'Southern Africa',
      destination: 'SOUTHERN AFRICA',
      mood: 'SAFARI / WILD',
      stay: '8–12 NIGHTS',
      note: 'CAPE TOWN · WINELANDS · SAFARI AT DUSK',
      season: 'May · June · July',
      bestFor: 'Big experiences · celebratory journeys',
      subtitle: 'An edited multi-stop journey pairing Cape Town polish, the Winelands, and unforgettable safari days.',
      lensQuote: 'Give the journey room to change pace between city, wine country and the bush.',
      image: 'assets/images/safari-sunset.webp',
      imageAlt: 'Safari sunset scene',
      highlights: ['Cape Town city stay', 'Winelands interlude', 'Twice-daily game drives'],
      template: `Hello MFM team,

I would love to learn more about the Southern Africa departure edit.

Destination: Southern Africa
Mood: Safari / Wild
Ideal stay: 8–12 nights
Best season: May · June · July

Travelers:
Lodge style preferences:
Flexibility around dates:
What matters most on this trip:
`
    },
    {
      key: 'french-polynesia',
      title: 'French Polynesia',
      destination: 'FRENCH POLYNESIA',
      mood: 'ISLAND / EXHALE',
      stay: '5–8 NIGHTS',
      note: 'OVERWATER MORNING · LAGOON AFTERNOON · NOTHING RUSHED',
      season: 'April · May · September',
      bestFor: 'Honeymoons · total unwind',
      subtitle: 'The kind of trip where the days feel long, the water does the talking, and every detail is softened.',
      lensQuote: 'This is one of those places where doing less is the point.',
      image: 'assets/images/bora-bora.webp',
      imageAlt: 'French Polynesia overwater villas',
      highlights: ['Overwater villa stays', 'Lagoon time built in', 'A pace designed for exhale'],
      template: `Hello MFM team,

I would love to learn more about the French Polynesia departure edit.

Destination: French Polynesia
Mood: Island / Exhale
Ideal stay: 5–8 nights
Best season: April · May · September

Travelers:
Villa style preferences:
Flexibility around dates:
What matters most on this trip:
`
    },
    {
      key: 'whistler',
      title: 'Whistler',
      destination: 'WHISTLER',
      mood: 'ALPINE / FAMILY',
      stay: '4–7 NIGHTS',
      note: 'MOUNTAIN AIR · FIRESIDE DINNER · FAMILY TIME',
      season: 'December · January · February',
      bestFor: 'Families · winter reset',
      subtitle: 'A polished mountain escape with fresh air, easy logistics, and room for everyone to truly settle in.',
      lensQuote: 'The best mountain trips feel easy for everyone before they even arrive.',
      image: 'assets/images/whistler.webp',
      imageAlt: 'Whistler mountain village',
      highlights: ['Easy family-friendly logistics', 'Mountain views from start to finish', 'Warm fireside evenings'],
      template: `Hello MFM team,

I would love to learn more about the Whistler departure edit.

Destination: Whistler
Mood: Alpine / Family
Ideal stay: 4–7 nights
Best season: December · January · February

Travelers:
Hotel style preferences:
Flexibility around dates:
What matters most on this trip:
`
    }
  ];

  /* Responsive renditions for the edit imagery (originals stay untouched). */
  const editImages = {
    'lake-como': { src: 'assets/images/hero/lake-como-960.webp', srcset: 'assets/images/hero/lake-como-960.webp 960w, assets/images/hero/lake-como-1440.webp 1440w', width: 2200, height: 1461 },
    kyoto: { src: 'assets/images/edit/kyoto-evening-960.webp', srcset: 'assets/images/edit/kyoto-evening-960.webp 960w, assets/images/kyoto-evening.webp 1600w', width: 1600, height: 1067 },
    'southern-africa': { src: 'assets/images/edit/safari-sunset-960.webp', srcset: 'assets/images/edit/safari-sunset-960.webp 960w, assets/images/safari-sunset.webp 1600w', width: 1600, height: 1066 },
    'french-polynesia': { src: 'assets/images/edit/bora-bora-960.webp', srcset: 'assets/images/edit/bora-bora-960.webp 960w, assets/images/bora-bora.webp 1600w', width: 1600, height: 1067 },
    whistler: { src: 'assets/images/edit/whistler-960.webp', srcset: 'assets/images/edit/whistler-960.webp 960w, assets/images/whistler.webp 1600w', width: 1600, height: 1071 },
    santorini: { src: 'assets/images/edit/santorini-960.webp', srcset: 'assets/images/edit/santorini-960.webp 960w, assets/images/santorini.webp 1600w', width: 1600, height: 2133 }
  };

  const voyageTemplate = (title, ship, season, embarkation, length, lead = `I would love to learn more about the ${title}.`) => `Hello MFM team,

${lead}

Voyage: ${title}
Ship: ${ship}
Seasonal window: ${season}
Embarkation: ${embarkation}
Length: ${length}

Travelers:
Stateroom or suite preferences:
Flexibility around dates:
What matters most on this trip:
`;

  const voyageEdits = [
    {
      key: 'mediterranean', title: 'Mediterranean Voyage', flapTitle: 'MEDITERRANEAN', ship: 'Seabourn Ovation',
      destination: 'Mediterranean cruise', nights: '7 nights', season: 'May–September', embarkation: 'Barcelona, Spain',
      suite: 'Veranda Suite · Category V3', subtitle: 'Timeless coasts. Storied cities. Effortless luxury.',
      image: 'santorini', imageAlt: 'Mediterranean coast',
      itinerary: ['Barcelona, Spain', 'Marseille, France', 'Monte Carlo, Monaco', 'Florence / Livorno, Italy', 'Rome (Civitavecchia), Italy', 'Amalfi, Italy'],
      lensQuote: 'Let the ship handle the movement; save your energy for the places.'
    },
    {
      key: 'alaska', title: 'Alaskan Passage', flapTitle: 'ALASKAN PASSAGE', ship: 'Silver Nova',
      destination: 'Alaska cruise', nights: '7 nights', season: 'June–August', embarkation: 'Vancouver, Canada',
      suite: 'Classic Veranda · Decks 6–8', subtitle: 'Dramatic scenery, polished service, and days that feel quietly grand.',
      image: 'whistler', imageAlt: 'Mountain coastal passage',
      itinerary: ['Vancouver, Canada', 'Inside Passage cruising', 'Juneau, Alaska', 'Ketchikan, Alaska', 'Skagway, Alaska', 'Glacier Bay'],
      lensQuote: 'Choose the suite for the view, then let the days unfold outside it.'
    },
    {
      key: 'fjords', title: 'Norwegian Fjords', flapTitle: 'NORWEGIAN FJORDS', ship: 'Viking Sky',
      destination: 'Norwegian fjords cruise', nights: '10 nights', season: 'May–September', embarkation: 'Oslo, Norway',
      suite: 'Explorer Suite · Panoramic views', subtitle: 'Crisp air, cinematic waterways, and refined Scandinavian calm.',
      image: 'lake-como', imageAlt: 'Calm European waters and mountains for a Norwegian Fjords style sailing',
      itinerary: ['Oslo, Norway', 'Geiranger', 'Bergen', 'Stavanger', 'Flåm', 'Scenic fjord cruising'],
      lensQuote: 'This is a voyage where the scenery should set the pace.',
      templateLead: 'I would love to learn more about the Norwegian Fjords sailing.'
    },
    {
      key: 'caribbean', title: 'Caribbean Escape', flapTitle: 'CARIBBEAN ESCAPE', ship: 'Regent Seven Seas',
      destination: 'Caribbean cruise', nights: '8 nights', season: 'December–April', embarkation: 'Miami, Florida',
      suite: 'Concierge Suite · Priority shore access', subtitle: 'Sunlit water, easy elegance, and a sailing made for total exhale.',
      image: 'french-polynesia', imageAlt: 'Tropical Caribbean water',
      itinerary: ['Miami, Florida', 'St. Barts', 'Antigua', 'St. Lucia', 'Barbados', 'Relaxed days at sea'],
      lensQuote: 'The right route makes it feel effortless, not scheduled.'
    }
  ].map((v) => ({ ...v, template: voyageTemplate(v.title, v.ship, v.season, v.embarkation, v.nights, v.templateLead) }));

  const toTitleCase = (text) => text.toLowerCase().replace(/(^|[\s/·-])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase());
  const departureItems = boardEdits.map((e) => ({
    key: e.key, title: e.title, flapTitle: e.destination, flapSub: e.mood,
    kicker: toTitleCase(e.mood), folio: 'Edit',
    subtitle: e.subtitle,
    facts: [['Ideal stay', e.stay.toLowerCase()], ['Best season', e.season], ['Best for', e.bestFor]],
    listLabel: 'Why MFM likes it', list: e.highlights,
    lensQuote: e.lensQuote, tags: e.note.split('·').map((part) => toJourneyTag(part.trim())).filter(Boolean),
    imageAlt: e.imageAlt, ...editImages[e.key]
  }));

  const voyageItems = voyageEdits.map((v) => ({
    key: v.key, title: v.title, flapTitle: v.flapTitle, flapSub: v.ship.toUpperCase(),
    kicker: `Voyage · ${v.nights}`, folio: 'Voyage',
    subtitle: v.subtitle,
    facts: [['Season', v.season], ['Length', v.nights], ['Example ship', v.ship], ['Embarkation', v.embarkation], ['Suite direction', v.suite]],
    listLabel: 'Itinerary', list: v.itinerary,
    lensQuote: v.lensQuote, tags: ['Easy pacing', 'Signature moments chosen', 'Every detail handled'],
    imageAlt: v.imageAlt, ...editImages[v.image]
  }));

  const createEditViewer = (root, items, { noun }) => {
    if (!root || !items.length) return null;
    const q = (sel) => root.querySelector(sel);
    const img = q('[data-v-image]');
    const titleRow = q('[data-v-flap-title]');
    const subRow = q('[data-v-flap-sub]');
    const title = q('[data-v-title]');
    const kicker = q('[data-v-kicker]');
    const folio = q('[data-v-folio]');
    const ticketNo = q('[data-v-ticket]');
    const status = q('[data-v-status]');
    const subtitle = q('[data-v-subtitle]');
    const facts = q('[data-v-facts]');
    const listLabel = q('[data-v-list-label]');
    const list = q('[data-v-list]');
    const quote = q('[data-v-quote]');
    const tags = q('[data-v-tags]');
    const cta = q('[data-v-cta]');
    const count = q('[data-v-count]');
    const index = q('[data-v-index]');
    const play = q('[data-v-play]');
    const planAttr = root.dataset.planAttr || 'data-plan-destination';
    let current = 0;
    let gen = 0;
    let playing = false;
    let inView = false;
    let timer = 0;

    buildFlapRow(titleRow, Math.max(...items.map((it) => it.flapTitle.length)));
    buildFlapRow(subRow, Math.max(...items.map((it) => it.flapSub.length)));

    const indexButtons = items.map((it, i) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'te-index-item';
      btn.textContent = it.title;
      btn.addEventListener('click', () => go(i, { source: 'manual' }));
      li.appendChild(btn);
      index?.appendChild(li);
      return btn;
    });

    const make = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
    // Neighbour images are warmed only once the viewer is near the screen and
    // its panel is visible, so a first visit never pays for off-screen slides.
    let near = !('IntersectionObserver' in window);
    const preload = (i) => {
      if (!near || root.closest('[hidden]')) return;
      const it = items[(i + items.length) % items.length];
      const pre = new Image();
      pre.decoding = 'async';
      if (it.srcset) { pre.sizes = img?.sizes || '100vw'; pre.srcset = it.srcset; }
      pre.src = it.src;
    };

    const render = (i, { animate = false, announce = false } = {}) => {
      current = (i + items.length) % items.length;
      const it = items[current];
      const myGen = (gen += 1);
      root.dataset.current = it.key;
      const editNo = `${it.folio} ${pad2(current + 1)}`;
      if (title) title.textContent = it.title;
      if (kicker) kicker.textContent = it.kicker;
      if (folio) folio.textContent = `MFM / ${editNo}`;
      if (ticketNo) ticketNo.textContent = `MFM ticket · ${editNo} / ${pad2(items.length)}`;
      if (subtitle) subtitle.textContent = it.subtitle;
      facts?.replaceChildren(...it.facts.map(([dt, dd]) => {
        const row = document.createElement('div');
        row.append(make('dt', dt), make('dd', dd));
        return row;
      }));
      if (listLabel) listLabel.textContent = it.listLabel;
      list?.replaceChildren(...it.list.map((item) => make('li', item)));
      if (quote) quote.textContent = `“${it.lensQuote}”`;
      tags?.replaceChildren(...it.tags.map((tag) => make('li', tag)));
      if (cta) {
        cta.setAttribute(planAttr, it.key);
        cta.setAttribute('aria-label', `Plan this journey: ${it.title}`);
      }
      if (count) count.textContent = `${pad2(current + 1)} / ${pad2(items.length)}`;
      indexButtons.forEach((btn, n) => {
        if (n === current) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });

      if (img && img.getAttribute('src') !== it.src) {
        root.classList.add('is-image-pending');
        root.classList.remove('is-image-missing');
        img.removeAttribute('srcset');
        img.width = it.width;
        img.height = it.height;
        if (it.srcset) img.srcset = it.srcset;
        img.src = it.src;
        img.alt = it.imageAlt;
        const settle = (ok) => {
          if (gen !== myGen) return;
          root.classList.remove('is-image-pending');
          root.classList.toggle('is-image-missing', !ok);
        };
        if (img.complete && img.naturalWidth) settle(true);
        else {
          img.addEventListener('load', () => settle(true), { once: true });
          img.addEventListener('error', () => settle(false), { once: true });
        }
      }

      const motion = animate && !reduceMotion;
      setFlapRow(titleRow, it.flapTitle, { animate: motion });
      setFlapRow(subRow, it.flapSub, { animate: motion, delay: 90 });
      if (announce && status) status.textContent = `${it.title}, ${current + 1} of ${items.length}`;
      preload(current + 1);
      preload(current - 1);
    };

    const schedule = () => {
      window.clearTimeout(timer);
      if (playing && inView && document.visibilityState === 'visible' && !root.closest('[hidden]')) {
        timer = window.setTimeout(() => { render(current + 1, { animate: true }); schedule(); }, 6000);
      }
    };
    const setPlaying = (on) => {
      playing = on;
      if (play) {
        play.setAttribute('aria-pressed', String(on));
        play.textContent = on ? 'Pause' : 'Play';
        play.setAttribute('aria-label', on ? `Pause ${noun} playback` : `Play through ${noun}`);
      }
      schedule();
    };
    function go(i, { source = 'manual' } = {}) {
      if (source === 'manual' && playing) setPlaying(false);
      render(i, { animate: true, announce: true });
    }

    q('[data-v-prev]')?.addEventListener('click', () => go(current - 1));
    q('[data-v-next]')?.addEventListener('click', () => go(current + 1));
    play?.addEventListener('click', () => {
      setPlaying(!playing);
      if (playing) render(current + 1, { animate: true });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        schedule();
      }, { threshold: 0.2 }).observe(root);
      new IntersectionObserver((entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near = true;
        observer.disconnect();
        preload(current + 1);
        preload(current - 1);
      }, { rootMargin: '600px 0px' }).observe(root);
    }
    document.addEventListener('visibilitychange', schedule);

    // First paint: static, no motion, no announcement.
    render(0);
    setPlaying(false);
    return { render, stop: () => setPlaying(false), schedule, get current() { return items[current]; } };
  };

  const departureViewer = createEditViewer(document.querySelector('[data-viewer="departures"]'), departureItems, { noun: 'departures' });
  const voyageViewer = createEditViewer(document.querySelector('[data-viewer="voyages"]'), voyageItems, { noun: 'voyages' });

  /* Departure / Voyages tabs — WAI-ARIA tabs with automatic activation. */
  const editTabs = [...document.querySelectorAll('[data-edit-trigger]')];
  const editViews = [...document.querySelectorAll('[data-edit-view]')];
  const setEditView = (viewKey, { focus = false } = {}) => {
    editTabs.forEach((tab) => {
      const active = tab.dataset.editTrigger === viewKey;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
      if (active && focus) tab.focus();
    });
    editViews.forEach((view) => { view.hidden = view.dataset.editView !== viewKey; });
    (viewKey === 'voyages' ? departureViewer : voyageViewer)?.stop();
  };
  editTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => setEditView(tab.dataset.editTrigger));
    tab.addEventListener('keydown', (event) => {
      const last = editTabs.length - 1;
      const map = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last };
      if (!(event.key in map)) return;
      event.preventDefault();
      setEditView(editTabs[map[event.key]].dataset.editTrigger, { focus: true });
    });
  });
  setEditView('departures');

  /* ---------------------------------------------------------------------
     Maddy Lens reader. The section shows a static cover; the 20-page issue
     opens in a dialog: spreads on wider screens, single pages on phones.
     Only the visible pages are rendered and only the adjacent pages are
     warmed. Reader renditions (1200 px) replace the 1.3 MB originals; the
     original PDF is fetched only if the visitor chooses it.
     --------------------------------------------------------------------- */
  const lensModal = document.querySelector('[data-lookbook-modal]');
  const LENS_TOTAL = 20;
  const readerSrc = (n) => `assets/lookbook/reader/page-${pad2(n + 1)}.webp`;
  const singlePageQuery = window.matchMedia('(max-width: 767px)');
  const spreadUnits = [[null, 0]];
  for (let p = 1; p < LENS_TOTAL; p += 2) spreadUnits.push([p, p + 1 < LENS_TOTAL ? p + 1 : null]);
  const pageUnits = Array.from({ length: LENS_TOTAL }, (_, i) => [i]);
  const readerUnits = () => (singlePageQuery.matches ? pageUnits : spreadUnits);

  if (lensModal) {
    /* Page turning follows the Bible Adventures "Read With Me" reader
       (bible-adventures-web: src/lib/read/controller.ts + page-curl.ts +
       curl-renderer.ts): a physical sheet that buttons/keys/taps turn on their
       own, that a finger or mouse can grab and pull, and that either completes
       or falls back on release. The WebGL curl (assets/js/lens-curl.js, loaded
       on first open) only draws while a sheet moves; resting pages are always
       the crisp <img> elements. Without WebGL a CSS hinge turn runs the same
       timeline; with reduced motion the page simply changes with a short fade. */
    const stageEl = lensModal.querySelector('.lb-stage');
    const spreadEl = lensModal.querySelector('[data-reader-spread]');
    const leftEl = lensModal.querySelector('[data-reader-left]');
    const rightEl = lensModal.querySelector('[data-reader-right]');
    const countEl = lensModal.querySelector('[data-reader-count]');
    const progressEl = lensModal.querySelector('[data-reader-progress]');
    const statusEl = lensModal.querySelector('[data-reader-status]');
    const prevBtn = lensModal.querySelector('[data-reader-prev]');
    const nextBtn = lensModal.querySelector('[data-reader-next]');
    const closeBtn = lensModal.querySelector('[data-close-lookbook]');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = () => motionQuery.matches;

    // Bible Adventures timings and feel (controller.ts).
    const PAGE_TURN_MS = 820;
    const PAGE_STIFFNESS = 0.16;
    const TURN_THRESHOLD = 0.28;
    const FLICK_SPEED = 0.35; // px per ms

    let unitIndex = 0;
    let opener = null;
    let closeTimer = 0;
    let pageW = 1;
    let pageH = 1;
    let sheet = null;
    let animation = null;
    let queue = [];
    let inflight = null; // index the current turn is heading to
    let pending = false;
    let gesture = null;
    let drawQueued = false;
    let renderer = null;
    let curlRequested = false;

    // The moving sheet: WebGL canvas, plus the CSS hinge used when WebGL is missing.
    const canvas = document.createElement('canvas');
    canvas.className = 'lb-curl';
    canvas.setAttribute('aria-hidden', 'true');
    const hinge = document.createElement('div');
    hinge.className = 'lb-hinge';
    hinge.setAttribute('aria-hidden', 'true');
    hinge.innerHTML = '<div class="lb-hinge-face lb-hinge-front"></div><div class="lb-hinge-face lb-hinge-back"></div>';
    spreadEl.append(hinge, canvas);
    const hingeFront = hinge.children[0];
    const hingeBack = hinge.children[1];

    /* Page images: one decoded <img> per page, shared by the slot that shows it
       and the curl texture, so a page is fetched once and never flashes. */
    const pageImages = new Map();
    const pageImage = (n) => {
      let img = pageImages.get(n);
      if (!img) {
        img = new Image();
        img.decoding = 'async';
        img.draggable = false;
        img.alt = `Maddy Lens Issue 01, page ${n + 1} of ${LENS_TOTAL}`;
        img.width = 1200;
        img.height = 1553;
        img.src = readerSrc(n);
        img.ready = img.decode().then(() => true, () => false);
        pageImages.set(n, img);
      }
      return img;
    };
    const isLoaded = (n) => n == null || (pageImages.has(n) && pageImages.get(n).complete && pageImages.get(n).naturalWidth > 0);
    let paperTexture = null;
    const paper = () => {
      if (!paperTexture) {
        paperTexture = document.createElement('canvas');
        paperTexture.width = 4; paperTexture.height = 4;
        const ctx = paperTexture.getContext('2d');
        ctx.fillStyle = '#f8f4ec'; ctx.fillRect(0, 0, 4, 4);
      }
      return paperTexture;
    };
    const texture = (n) => (n == null ? paper() : pageImage(n));

    const fillPage = (el, n) => {
      if (n == null) el.replaceChildren();
      else el.replaceChildren(pageImage(n));
      el.classList.toggle('is-blank', n == null);
    };

    const single = () => singlePageQuery.matches;
    const describe = (i) => {
      const unit = readerUnits()[i];
      if (single()) return `Page ${pad2(unit[0] + 1)} of ${LENS_TOTAL}`;
      const n = `Spread ${pad2(i + 1)} of ${pad2(spreadUnits.length)}`;
      if (unit[0] == null) return `${n} · Cover`;
      if (unit[1] == null) return `${n} · Page ${unit[0] + 1}`;
      return `${n} · Pages ${unit[0] + 1}–${unit[1] + 1}`;
    };
    /* Chrome follows where the reader is heading, so rapid turns never show a stale count. */
    const paintChrome = (i) => {
      const units = readerUnits();
      countEl.textContent = describe(i);
      progressEl.style.transform = `scaleX(${(i + 1) / units.length})`;
      const read = (i + 1) / units.length;
      spreadEl.style.setProperty('--stack-left', `${Math.round(1 + 5 * read)}px`);
      spreadEl.style.setProperty('--stack-right', `${Math.round(1 + 5 * (1 - read))}px`);
      const noun = single() ? 'page' : 'spread';
      prevBtn.setAttribute('aria-label', `Previous ${noun}`);
      nextBtn.setAttribute('aria-label', `Next ${noun}`);
      prevBtn.disabled = i === 0;
      nextBtn.disabled = i === units.length - 1;
    };
    const renderView = () => {
      const unit = readerUnits()[unitIndex];
      spreadEl.classList.toggle('is-single', single());
      if (single()) { leftEl.replaceChildren(); fillPage(rightEl, unit[0]); }
      else { fillPage(leftEl, unit[0]); fillPage(rightEl, unit[1]); }
    };
    /* Deferred loading: what is on screen and the next turn's pages now; the
       previous view once the browser is idle. Nothing else is fetched. */
    const preload = () => {
      const units = readerUnits();
      const at = (i) => (units[i] || []).filter((n) => n != null);
      [...at(unitIndex), ...at(unitIndex + 1)].forEach(pageImage);
      const idle = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 300));
      idle(() => { if (!lensModal.hidden) at(unitIndex - 1).forEach(pageImage); });
    };
    const settled = ({ announce = true } = {}) => {
      paintChrome(unitIndex);
      if (announce && statusEl) statusEl.textContent = describe(unitIndex);
      preload();
    };

    // ——— Geometry (controller.ts applyGeometry) ———
    const applyGeometry = () => {
      const box = spreadEl.getBoundingClientRect();
      pageW = Math.max(1, single() ? box.width : box.width / 2);
      pageH = Math.max(1, box.height);
      const cw = pageW * 2.3;
      const ch = pageH * 1.4;
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      canvas.style.left = `${(single() ? 0 : pageW) - pageW * 1.15}px`;
      canvas.style.top = `${-pageH * 0.2}px`;
      hinge.style.width = `${pageW}px`;
      hinge.style.left = `${single() ? 0 : pageW}px`;
      renderer?.resize(cw, ch);
    };

    const ensureCurl = () => {
      if (curlRequested || reduced()) return;
      curlRequested = true;
      const start = () => {
        if (renderer || !window.MFMPageCurl) return;
        renderer = window.MFMPageCurl.CurlRenderer.create(canvas);
        lensModal.dataset.flip = renderer ? 'curl' : 'hinge';
        if (!lensModal.hidden) applyGeometry();
      };
      if (window.MFMPageCurl) { start(); return; }
      const script = document.createElement('script');
      script.src = 'assets/js/lens-curl.js';
      script.async = true;
      script.onload = start;
      script.onerror = () => { lensModal.dataset.flip = 'hinge'; };
      document.head.appendChild(script);
    };

    // ——— The moving sheet (controller.ts drawSheet / beginSheet / endSheet) ———
    const curl = () => window.MFMPageCurl;
    const hingeFace = (el, source) => {
      el.style.backgroundImage = source instanceof HTMLImageElement ? `url("${source.currentSrc || source.src}")` : '';
      el.classList.toggle('is-paper', !(source instanceof HTMLImageElement));
    };
    const drawSheet = (s) => {
      const fold = curl().computeFold(s.grabY, s.q[0], s.q[1], pageW, pageH, pageW * PAGE_STIFFNESS);
      s.progress = fold ? fold.progress : (s.q[0] < 0 ? 1 : 0);
      if (renderer && !renderer.lost) {
        renderer.draw(
          { spineX: pageW * 1.15, topY: pageH * 0.2, width: pageW, height: pageH, shadowFrom: s.turn.shadow[0], shadowTo: s.turn.shadow[1] },
          s.turn.faces, fold, Math.max(pageW * 2, pageH) * 2.2
        );
      } else {
        hinge.style.transform = `rotateY(${-180 * s.progress}deg)`;
        hinge.style.setProperty('--shade', String(Math.sin(Math.PI * s.progress) * 0.35));
      }
    };
    const beginSheet = (turn, grabY) => {
      const s = { turn, grabY, q: curl().restTarget(turn.startTurned, pageW, grabY), progress: 0 };
      if (renderer && !renderer.lost) renderer.prepare(turn.faces);
      else { hingeFace(hingeFront, turn.faces.front); hingeFace(hingeBack, turn.faces.back); }
      // Draw the sheet exactly over the resting page, THEN reveal what is under it, in one frame.
      drawSheet(s);
      lensModal.dataset.turning = 'true';
      turn.under();
      sheet = s;
      return s;
    };
    const endSheet = (s, completed) => {
      if (completed) s.turn.done(); else s.turn.revert();
      delete lensModal.dataset.turning;
      renderer?.clear();
      hinge.style.transform = '';
      if (sheet === s) sheet = null;
    };
    const tween = (duration, step, done) => {
      const start = performance.now();
      let raf = 0;
      let over = false;
      const finish = () => {
        if (over) return;
        over = true;
        cancelAnimationFrame(raf);
        step(1);
        animation = null;
        done();
      };
      const frame = (now) => {
        const t = Math.min(1, (now - start) / duration);
        if (t >= 1) return finish();
        step(t);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      animation = { finish };
    };
    const autoTurn = (turn, after) => {
      const grabY = pageH * 0.9;
      const s = beginSheet(turn, grabY);
      tween(PAGE_TURN_MS, (t) => {
        s.q = curl().autoTurnTarget(turn.startTurned ? 1 - t : t, pageW, pageH, grabY);
        drawSheet(s);
      }, () => { endSheet(s, true); after(); });
    };
    const release = (s, completed, after) => {
      const from = s.q;
      const turnedOver = s.turn.startTurned ? !completed : completed;
      const to = curl().restTarget(turnedOver, pageW, s.grabY);
      const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const duration = 160 + (380 * distance) / (pageW * 2);
      tween(duration, (t) => {
        const e = 1 - (1 - t) ** 3;
        s.q = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e];
        drawSheet(s);
      }, () => { endSheet(s, completed); after(completed); });
    };

    // ——— Turning pages (controller.ts pageTurn) ———
    const pageTurn = (dir) => {
      const units = readerUnits();
      const a = units[unitIndex];
      const b = units[unitIndex + dir];
      if (!single()) {
        const shadow = [-pageW, pageW];
        if (dir > 0) return {
          faces: { front: texture(a[1]), back: texture(b[0]) }, startTurned: false, shadow,
          under: () => fillPage(rightEl, b[1]), done: () => fillPage(leftEl, b[0]), revert: () => fillPage(rightEl, a[1]),
        };
        return {
          faces: { front: texture(b[1]), back: texture(a[0]) }, startTurned: true, shadow,
          under: () => fillPage(leftEl, b[0]), done: () => fillPage(rightEl, b[1]), revert: () => fillPage(leftEl, a[0]),
        };
      }
      const shadow = [0, pageW];
      if (dir > 0) return {
        faces: { front: texture(a[0]), back: null }, startTurned: false, shadow,
        under: () => fillPage(rightEl, b[0]), done: () => {}, revert: () => fillPage(rightEl, a[0]),
      };
      return {
        faces: { front: texture(b[0]), back: null }, startTurned: true, shadow,
        under: () => {}, done: () => fillPage(rightEl, b[0]), revert: () => {},
      };
    };
    const turnPages = (dir) => {
      const units = readerUnits();
      return [...units[unitIndex], ...units[unitIndex + dir]].filter((n) => n != null);
    };
    const canTurn = (dir) => { const t = unitIndex + dir; return t >= 0 && t < readerUnits().length; };

    /* Where the reader will end up once every queued turn has run (bounded like real turns). */
    const projected = () => {
      let i = inflight ?? unitIndex;
      const last = readerUnits().length - 1;
      for (const d of queue) i = Math.min(last, Math.max(0, i + d));
      return i;
    };
    const drain = () => {
      if (!queue.length) return;
      const next = queue.shift();
      // A backlog settles instantly; only the last requested turn is animated.
      go(next, { instant: queue.length > 0 });
    };
    const arrive = (dir) => {
      unitIndex += dir;
      inflight = null;
      if (!queue.length) settled(); else paintChrome(projected());
      drain();
    };
    const fade = () => spreadEl.animate?.([{ opacity: 0.55 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });

    /* One turn per request. A request during a turn finishes the current turn
       at once and queues the next, so rapid clicks or direction changes land on
       exactly the page asked for, with no skipped or doubled turns. */
    async function go(dir, { instant = false } = {}) {
      if (lensModal.hidden) return;
      if (animation || sheet || pending) {
        if (queue.length < 24) queue.push(dir);
        paintChrome(projected());
        animation?.finish();
        return;
      }
      if (!canTurn(dir)) { if (!queue.length) settled({ announce: false }); drain(); return; }
      inflight = unitIndex + dir;
      paintChrome(queue.length ? projected() : inflight);
      const pages = turnPages(dir);
      if (!pages.every(isLoaded)) {
        pending = true;
        lensModal.dataset.waiting = 'true';
        await Promise.all(pages.map((n) => pageImage(n).ready));
        delete lensModal.dataset.waiting;
        pending = false;
        if (lensModal.hidden) return;
      }
      const turn = pageTurn(dir);
      if (instant || reduced() || !curl()) {
        turn.under(); turn.done();
        if (reduced()) fade();
        arrive(dir);
        return;
      }
      autoTurn(turn, () => arrive(dir));
    }

    prevBtn.addEventListener('click', () => go(-1));
    nextBtn.addEventListener('click', () => go(1));

    // ——— Gestures (controller.ts onPointerDown/Move/Up) ———
    const local = (x, y) => {
      const box = spreadEl.getBoundingClientRect();
      return { x: x - (box.left + (single() ? 0 : pageW)), y: y - box.top };
    };
    spreadEl.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || !e.isPrimary || pending) return;
      animation?.finish(); // grabbing mid-turn settles that turn first
      if (sheet) return;
      gesture = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, lastX: e.clientX, lastT: e.timeStamp, vx: 0, sheet: null, origin: [0, 0], dir: 0, cancelled: false };
      try { spreadEl.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ }
    });
    spreadEl.addEventListener('pointermove', (e) => {
      const g = gesture;
      if (!g || e.pointerId !== g.id) return;
      const dt = e.timeStamp - g.lastT;
      if (dt > 0) g.vx = 0.7 * ((e.clientX - g.lastX) / dt) + 0.3 * g.vx;
      g.lastX = e.clientX;
      g.lastT = e.timeStamp;
      const dx = e.clientX - g.x0;
      const dy = e.clientY - g.y0;
      if (!g.sheet && !g.cancelled) {
        if (Math.abs(dx) < 10) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.2) { g.cancelled = true; return; }
        g.dir = dx < 0 ? 1 : -1;
        if (reduced() || !curl() || !canTurn(g.dir)) return; // a swipe; decided on release
        if (!turnPages(g.dir).every(isLoaded)) return;
        inflight = unitIndex + g.dir;
        paintChrome(inflight);
        const turn = pageTurn(g.dir);
        const at = local(g.x0, g.y0);
        const grabY = Math.min(pageH * 0.92, Math.max(pageH * 0.08, at.y));
        g.sheet = beginSheet(turn, grabY);
        g.origin = curl().restTarget(turn.startTurned, pageW, grabY);
      }
      if (g.sheet) {
        g.sheet.q = [g.origin[0] + dx, g.origin[1] + dy];
        if (!drawQueued) {
          drawQueued = true;
          requestAnimationFrame(() => { drawQueued = false; if (g.sheet && sheet === g.sheet) drawSheet(g.sheet); });
        }
      }
    });
    const pointerUp = (e) => {
      const g = gesture;
      if (!g || e.pointerId !== g.id) return;
      gesture = null;
      const dx = e.clientX - g.x0;
      const dy = e.clientY - g.y0;
      if (e.timeStamp - g.lastT > 100) g.vx = 0; // a hand that stopped is not flicking
      if (g.sheet) {
        const s = g.sheet;
        drawSheet(s);
        const pulled = s.turn.startTurned ? 1 - s.progress : s.progress;
        const flick = s.turn.startTurned ? g.vx > FLICK_SPEED : g.vx < -FLICK_SPEED;
        const against = s.turn.startTurned ? g.vx < -FLICK_SPEED : g.vx > FLICK_SPEED;
        const completed = e.type !== 'pointercancel' && !against && (pulled > TURN_THRESHOLD || flick);
        const dir = g.dir;
        release(s, completed, (ok) => {
          if (ok) arrive(dir);
          else { inflight = null; paintChrome(queue.length ? projected() : unitIndex); drain(); }
        });
        return;
      }
      if (g.cancelled || e.type === 'pointercancel') return;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { go(dx < 0 ? 1 : -1); return; }
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && e.timeStamp - g.t0 < 600) {
        const at = local(e.clientX, e.clientY);
        go((single() ? at.x > pageW * 0.35 : at.x >= 0) ? 1 : -1);
      }
    };
    spreadEl.addEventListener('pointerup', pointerUp);
    spreadEl.addEventListener('pointercancel', pointerUp);

    // ——— Dialog ———
    const focusables = () => [...lensModal.querySelectorAll('a[href], button:not([disabled])')].filter((el) => el.offsetParent !== null);
    const settleNow = () => {
      queue = [];
      animation?.finish();
      if (sheet) endSheet(sheet, false);
      gesture = null;
      inflight = null;
    };
    const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(() => { if (!lensModal.hidden) { animation?.finish(); applyGeometry(); } }) : null;
    resizeObserver?.observe(spreadEl);

    const openReader = (trigger) => {
      window.clearTimeout(closeTimer);
      opener = trigger || document.activeElement;
      unitIndex = 0;
      lensModal.hidden = false;
      document.body.classList.add('modal-open');
      setPageInert(true);
      renderView();
      settled({ announce: false });
      applyGeometry();
      ensureCurl();
      requestAnimationFrame(() => lensModal.classList.add('is-open'));
      closeBtn?.focus({ preventScroll: true });
    };
    const closeReader = () => {
      if (lensModal.hidden) return;
      settleNow();
      lensModal.classList.remove('is-open');
      document.body.classList.remove('modal-open');
      setPageInert(false);
      closeTimer = window.setTimeout(() => {
        lensModal.hidden = true;
        leftEl.replaceChildren();
        rightEl.replaceChildren();
      }, reduced() ? 0 : 200);
      opener?.focus?.({ preventScroll: true });
    };

    document.querySelectorAll('[data-open-lookbook]').forEach((btn) => btn.addEventListener('click', () => openReader(btn)));
    lensModal.querySelectorAll('[data-close-lookbook]').forEach((btn) => btn.addEventListener('click', closeReader));
    lensModal.addEventListener('click', (event) => { if (event.target === lensModal) closeReader(); });
    document.addEventListener('keydown', (event) => {
      if (lensModal.hidden) return;
      if (event.key === 'Escape') { event.preventDefault(); closeReader(); return; }
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); go(1); }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); go(-1); }
      if (event.key === 'Tab') {
        const items = focusables();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    singlePageQuery.addEventListener?.('change', () => {
      settleNow();
      const firstPage = (singlePageQuery.matches ? spreadUnits : pageUnits)[unitIndex]?.find((n) => n != null) ?? 0;
      unitIndex = Math.max(0, readerUnits().findIndex((u) => u.includes(firstPage)));
      if (!lensModal.hidden) { renderView(); settled({ announce: false }); applyGeometry(); }
    });
  }

  /* MFM team archive: one active profile at a time on touch/keyboard. */
  const teamRoster = document.querySelector('[data-team-roster]');
  if (teamRoster) {
    const teamCards = [...teamRoster.querySelectorAll('[data-team-card]')];
    const activateTeamCard = (card) => {
      teamCards.forEach((item) => {
        const active = item === card;
        item.classList.toggle('is-active', active);
        item.querySelector('.team-card-toggle')?.setAttribute('aria-expanded', String(active));
      });
    };
    teamCards.forEach((card) => {
      const toggle = card.querySelector('.team-card-toggle');
      toggle?.addEventListener('click', () => activateTeamCard(card));
      toggle?.addEventListener('focus', () => {
        if (window.innerWidth > 900) activateTeamCard(card);
      });
      card.addEventListener('mouseenter', () => {
        if (window.innerWidth > 900) activateTeamCard(card);
      });
    });
  }

  /* Team story reader: full bios live inside this site rather than linking away to a separate team page. */
  const teamStories = [
    {
      key: 'maddy', index: '01', initials: 'MM', name: 'Maddy Moffitt', role: 'Owner & Travel Advisor', image: 'assets/images/team/maddy.webp', position: 'center 27%',
      paragraphs: [
        'Maddy’s relationship with travel began as a curiosity about how life looks and feels somewhere else. Studying in London, playing legendary golf courses in Scotland and Ireland, and exploring destinations across Europe, Asia, Oceania, Africa and South America shaped a point of view that values both discovery and the comfort of a well-considered plan.',
        'Her own travels — from Thailand with a best friend and a month through Australia and New Zealand to Italy, Greece and a Bora Bora honeymoon — reinforced the idea that the best itineraries are organized without feeling over-programmed. There should be enough structure to make a trip effortless and enough room for a place to surprise you.',
        'At MFM, she brings that balance to every journey: personal pacing, thoughtful curation, and access to Virtuoso and a global network of trusted partners, all shaped around the way each traveler actually wants to experience the world.'
      ]
    },
    {
      key: 'neelie', index: '02', initials: 'NS', name: 'Neelie Shore', role: 'Travel Advisor', image: 'assets/images/team/neelie.webp', position: '43% 47%',
      paragraphs: [
        'Neelie came to travel advising through more than a decade in hospitality. Her career has included guest-facing work at The Peninsula Beverly Hills, regional sales representing Mandarin Oriental’s global portfolio, and international hotel operations and logistics.',
        'That background gave her an unusually complete view of what exceptional service requires behind the scenes — from anticipating a guest’s needs to making sure the operational details hold together when travel becomes complicated.',
        'As a mother of young children, Neelie found travel advising to be a natural way to stay close to hospitality while creating more room for family life. She now channels that hotelier’s instinct into trips designed to become lasting memories for her clients.'
      ]
    },
    {
      key: 'amy', index: '03', initials: 'AG', name: 'Amy Gennaro', role: 'Travel Advisor', image: 'assets/images/team/amy.webp', position: 'center 33%',
      paragraphs: [
        'Amy began her career with leading European luxury fashion houses, where detail, taste and thoughtful curation were part of the everyday work. Travel entered naturally: she began planning trips for friends and family with the same eye she had developed in fashion.',
        'Her perspective is grounded in lived experience — living in New York, working in Switzerland, studying in Austria, spending time in Italy and traveling more adventurously through Southeast Asia. Those different rhythms help her match a destination and style of trip to the person taking it.',
        'Today she brings the sensibility of luxury fashion into travel planning: edited choices, an instinct for what feels special, and an emphasis on creating experiences that remain memorable long after the suitcase is unpacked.'
      ]
    },
    {
      key: 'lisi', index: '04', initials: 'LG', name: 'Lisi Garcia', role: 'Travel Advisor', image: 'assets/images/team/lisi.webp', position: '52% 46%',
      paragraphs: [
        'Lisi grew up in a family that treated travel as a way to understand people and place. Her parents encouraged attention to local food, traditions and everyday culture on trips across Europe, Africa and beyond, while summers in Greece and family ties to the Bahamas gave travel an especially personal meaning.',
        'Now a mother herself, she is drawn to journeys that strengthen relationships between families and friends. Her approach goes beyond a checklist of sights; she looks for the cultural details that make a destination feel real and memorable for the people experiencing it together.',
        'A decade as a fitness instructor and Director of Operations at Houston boutique cycling studio RYDE also shaped her client-service style: energetic, organized and relationship-driven, with a strong understanding of how many small details contribute to an effortless experience.'
      ]
    },
    {
      key: 'morgan', index: '05', initials: 'MH', name: 'Morgan Hanley', role: 'Travel Advisor', image: 'assets/images/team/morgan.webp', position: '50% 51%',
      paragraphs: [
        'Morgan’s love of travel began with her parents, who taught her that seeing the world can deepen an understanding of different cultures and ways of life. She has always been captivated by the feeling of arriving somewhere new and imagining what everyday life there might be like.',
        'For years, planning trips was the part of life she returned to most enthusiastically — researching hotels, reading travel stories, tracking down distinctive restaurants and building five-star getaways for family and friends. Eventually, that fascination became her profession.',
        'Her planning style is highly detailed without losing sight of the experience itself. Whether the trip is a short retreat or a major once-in-a-lifetime journey, Morgan approaches it with the same commitment to getting every moving part right.'
      ]
    },
    {
      key: 'ellen', index: '06', initials: 'EG', name: 'Ellen Gurley', role: 'Travel Coordinator', image: 'assets/images/team/ellen.webp', position: 'center 48%',
      paragraphs: [
        'Travel has been part of Ellen’s life since childhood. Growing up in Indonesia exposed her to the country’s many islands, cuisines and cultures, giving her an early appreciation for how much variety can exist within a single destination.',
        'She began her career in the hotel industry, working with both corporate and leisure guests before moving into luxury travel. That experience shaped her belief that hospitality and travel share the same essential promise: exceptional service built from careful attention to the small things.',
        'As MFM’s Travel Coordinator, Ellen brings that precision to the details that support each journey. Outside the logistics, she is especially drawn to history, art, culture, nature and the simple pleasure of a beautiful view — reminders that travel creates space to be fully present beyond everyday routines.'
      ]
    },
    {
      key: 'rachael', index: '07', initials: 'RL', name: 'Rachael Levy', role: 'Travel Advisor', image: 'assets/images/team/rachael.webp', position: '50% 29%',
      paragraphs: [
        'For Rachael, travel has always been tied to the moments that reset perspective: cycling through London streets, long summer days in the Bahamas, or tapas-filled evenings in Barcelona. Those experiences became the memories she returned to for energy, joy and connection.',
        'Her professional background in real-estate finance adds a different kind of strength to that passion. Precision, organization and disciplined planning sit alongside an exploratory spirit, allowing her to build itineraries that feel both seamless and alive.',
        'Rachael’s goal is to understand what matters to each traveler and translate that into a journey with lasting resonance — not simply a getaway, but an experience that continues to feel meaningful after coming home.'
      ]
    }
  ];

  const teamStoryModal = document.querySelector('[data-team-story-modal]');
  if (teamStoryModal) {
    const storyImage = teamStoryModal.querySelector('[data-team-story-image]');
    const storyInitials = teamStoryModal.querySelector('[data-team-story-initials]');
    const storyIndex = teamStoryModal.querySelector('[data-team-story-index]');
    const storyRole = teamStoryModal.querySelector('[data-team-story-role]');
    const storyName = teamStoryModal.querySelector('[data-team-story-name]');
    const storyBody = teamStoryModal.querySelector('[data-team-story-body]');
    const storyCount = teamStoryModal.querySelector('[data-team-story-count]');
    const storyPrev = teamStoryModal.querySelector('[data-team-story-prev]');
    const storyNext = teamStoryModal.querySelector('[data-team-story-next]');
    const storyCloseButtons = teamStoryModal.querySelectorAll('[data-team-story-close]');
    const storyInquiry = teamStoryModal.querySelector('[data-team-story-inquire]');
    let storyCursor = 0;
    let lastStoryTrigger = null;

    const renderTeamStory = (cursor) => {
      storyCursor = (cursor + teamStories.length) % teamStories.length;
      const story = teamStories[storyCursor];
      if (storyImage) {
        storyImage.src = story.image;
        storyImage.alt = `${story.name}, ${story.role}`;
        storyImage.style.objectPosition = story.position;
      }
      if (storyInitials) storyInitials.textContent = story.initials;
      if (storyIndex) storyIndex.textContent = `${story.index} / 07`;
      if (storyCount) storyCount.textContent = `${story.index} / 07`;
      if (storyRole) storyRole.textContent = story.role;
      if (storyName) storyName.textContent = story.name;
      if (storyBody) {
        storyBody.replaceChildren(...story.paragraphs.map((text) => {
          const p = document.createElement('p');
          p.textContent = text;
          return p;
        }));
      }
      teamStoryModal.querySelector('.team-story-copy')?.scrollTo({ top: 0, behavior: 'instant' });
    };

    const openTeamStory = (key, trigger = null) => {
      const nextIndex = teamStories.findIndex((story) => story.key === key);
      if (nextIndex < 0) return;
      lastStoryTrigger = trigger;
      renderTeamStory(nextIndex);
      teamStoryModal.classList.add('is-open');
      teamStoryModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      window.setTimeout(() => teamStoryModal.querySelector('[data-team-story-close]')?.focus(), 80);
    };

    const closeTeamStory = (restoreFocus = true) => {
      teamStoryModal.classList.remove('is-open');
      teamStoryModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
      if (restoreFocus) lastStoryTrigger?.focus?.();
    };

    document.querySelectorAll('[data-team-story-open]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        openTeamStory(button.dataset.teamStoryOpen, button);
      });
    });
    document.querySelectorAll('[data-team-card]').forEach((card) => {
      const toggle = card.querySelector('.team-card-toggle');
      const storyButton = card.querySelector('[data-team-story-open]');
      if (!toggle || !storyButton) return;
      toggle.addEventListener('click', () => {
        if (window.innerWidth > 900) openTeamStory(storyButton.dataset.teamStoryOpen, toggle);
      });
    });
    storyCloseButtons.forEach((button) => button.addEventListener('click', () => closeTeamStory(true)));
    storyPrev?.addEventListener('click', () => renderTeamStory(storyCursor - 1));
    storyNext?.addEventListener('click', () => renderTeamStory(storyCursor + 1));
    storyInquiry?.addEventListener('click', (event) => {
      event.preventDefault();
      const selectedStory = teamStories[storyCursor];
      closeTeamStory(false);
      if (selectedStory?.key) chooseAdvisor(selectedStory.key, false);
      const inquirySection = document.querySelector('#inquire');
      window.requestAnimationFrame(() => {
        inquirySection?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      });
    });

    document.addEventListener('keydown', (event) => {
      if (!teamStoryModal.classList.contains('is-open')) return;
      if (event.key === 'Escape') closeTeamStory();
      if (event.key === 'ArrowRight') renderTeamStory(storyCursor + 1);
      if (event.key === 'ArrowLeft') renderTeamStory(storyCursor - 1);
    });
  }

  /* Inquiry advisor selector — reuses the same seven team portraits and editorial voice. */
  const advisorProfiles = {
    'no-preference': {
      index: 'MFM / 00', eyebrow: 'No advisor selected', name: 'Let us make the match.',
      role: 'Seven points of view · one standard of care', image: null, position: 'center 30%',
      bio: 'Share the trip you have in mind and MFM will connect you with the team member whose experience, planning style and point of view best fit it.',
      tags: ['PERSONAL MATCH','MFM TEAM','WORLDWIDE']
    },
    maddy: {
      index: '01 / 07', eyebrow: 'Selected advisor', name: 'Maddy Moffitt', role: 'Owner & Travel Advisor', image: 'assets/images/team/maddy.webp', position: 'center 27%',
      bio: 'Founder and the thread running through the MFM point of view: thoughtful structure, room for spontaneity, and journeys that feel personal rather than programmed.',
      tags: ['FOUNDER','CURATION','WORLDWIDE']
    },
    neelie: {
      index: '02 / 07', eyebrow: 'Selected advisor', name: 'Neelie Shore', role: 'Travel Advisor', image: 'assets/images/team/neelie.webp', position: '43% 47%',
      bio: 'A hospitality insider whose experience spans The Peninsula Beverly Hills, Mandarin Oriental and international hotel operations, with an instinct for service that feels natural.',
      tags: ['HOSPITALITY','SERVICE','FAMILY']
    },
    amy: {
      index: '03 / 07', eyebrow: 'Selected advisor', name: 'Amy Gennaro', role: 'Travel Advisor', image: 'assets/images/team/amy.webp', position: 'center 33%',
      bio: 'Luxury-fashion instincts translated into travel: considered curation, a strong eye for detail, and lived experience across Europe and Southeast Asia.',
      tags: ['FASHION','CURATION','EUROPE']
    },
    lisi: {
      index: '04 / 07', eyebrow: 'Selected advisor', name: 'Lisi Garcia', role: 'Travel Advisor', image: 'assets/images/team/lisi.webp', position: '52% 46%',
      bio: 'Family travel, local culture and lasting connections — backed by a decade of operations and client-service leadership and a love of trips that bring people together.',
      tags: ['FAMILY','CULTURE','CONNECTION']
    },
    morgan: {
      index: '05 / 07', eyebrow: 'Selected advisor', name: 'Morgan Hanley', role: 'Travel Advisor', image: 'assets/images/team/morgan.webp', position: '50% 51%',
      bio: 'A devoted researcher and planner with a soft spot for exceptional hotels, memorable restaurants and the small details that make a trip feel effortless.',
      tags: ['RESEARCH','HOTELS','DETAIL']
    },
    ellen: {
      index: '06 / 07', eyebrow: 'Selected team member', name: 'Ellen Gurley', role: 'Travel Coordinator', image: 'assets/images/team/ellen.webp', position: 'center 48%',
      bio: 'Raised with travel in Indonesia and shaped by the hotel industry, Ellen brings exacting coordination together with a love of history, art, culture and nature.',
      tags: ['COORDINATION','CULTURE','HOSPITALITY']
    },
    rachael: {
      index: '07 / 07', eyebrow: 'Selected advisor', name: 'Rachael Levy', role: 'Travel Advisor', image: 'assets/images/team/rachael.webp', position: '50% 29%',
      bio: 'Precision from a real-estate-finance background, balanced with an exploratory spirit and a belief that travel should create lasting perspective.',
      tags: ['PRECISION','DISCOVERY','PLANNING']
    }
  };

  /* Prewarm advisor portraits only as the inquiry section approaches,
     so the personal card changes instantly without adding work to the hero load. */
  const warmAdvisorPortraits = () => {
    [...new Set(Object.values(advisorProfiles).map((profile) => profile.image).filter(Boolean))].forEach((src) => {
      const image = new Image();
      image.decoding = 'async';
      image.src = src;
    });
  };
  const inquirySection = document.querySelector('#inquire');
  if ('IntersectionObserver' in window && inquirySection) {
    const advisorWarmObserver = new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      warmAdvisorPortraits();
      observer.disconnect();
    }, { rootMargin: '500px 0px' });
    advisorWarmObserver.observe(inquirySection);
  } else {
    warmAdvisorPortraits();
  }

  const advisorSelect = document.querySelector('[data-advisor-select]');
  const advisorCard = document.querySelector('[data-advisor-card]');
  const advisorPhoto = document.querySelector('[data-advisor-photo]');
  const advisorCollage = document.querySelector('[data-advisor-collage]');
  const advisorIndex = document.querySelector('[data-advisor-index]');
  const advisorEyebrow = document.querySelector('[data-advisor-eyebrow]');
  const advisorName = document.querySelector('[data-advisor-name]');
  const advisorRole = document.querySelector('[data-advisor-role]');
  const advisorBio = document.querySelector('[data-advisor-bio]');
  const advisorTags = document.querySelector('[data-advisor-tags]');

  let advisorRenderTimer = null;
  let advisorCelebrateTimer = null;
  const renderAdvisorSelection = (key = 'no-preference', { celebrate = false, preview = false } = {}) => {
    const profile = advisorProfiles[key] || advisorProfiles['no-preference'];
    window.clearTimeout(advisorRenderTimer);
    advisorCard?.classList.add('is-changing');
    advisorCard?.classList.toggle('is-previewing', preview);
    advisorRenderTimer = window.setTimeout(() => {
      if (advisorIndex) advisorIndex.textContent = profile.index;
      if (advisorEyebrow) advisorEyebrow.textContent = preview ? 'Preview advisor' : profile.eyebrow;
      if (advisorName) advisorName.textContent = profile.name;
      if (advisorRole) advisorRole.textContent = profile.role;
      if (advisorBio) advisorBio.textContent = profile.bio;
      if (advisorTags) {
        advisorTags.replaceChildren(...profile.tags.map((tag) => {
          const span = document.createElement('span'); span.textContent = tag; return span;
        }));
      }
      if (profile.image && advisorPhoto) {
        advisorPhoto.src = profile.image;
        advisorPhoto.alt = `${profile.name}, ${profile.role}`;
        advisorPhoto.style.objectPosition = profile.position;
        advisorPhoto.hidden = false;
        if (advisorCollage) advisorCollage.hidden = true;
      } else {
        if (advisorPhoto) { advisorPhoto.hidden = true; advisorPhoto.alt = ''; }
        if (advisorCollage) advisorCollage.hidden = false;
      }
      advisorCard?.classList.remove('is-changing');
      if (celebrate && advisorCard && !reduceMotion) {
        window.clearTimeout(advisorCelebrateTimer);
        advisorCard.classList.remove('is-selected-moment');
        void advisorCard.offsetWidth;
        advisorCard.classList.add('is-selected-moment');
        advisorCelebrateTimer = window.setTimeout(() => advisorCard.classList.remove('is-selected-moment'), 1250);
      }
    }, preview ? 80 : 145);
  };
  advisorSelect?.addEventListener('change', () => renderAdvisorSelection(advisorSelect.value));

  /* Bespoke advisor picker — keeps the real select for form submission,
     but presents a fully styled, keyboard-accessible editorial listbox. */
  const advisorPicker = document.querySelector('[data-advisor-picker]');
  const advisorTrigger = document.querySelector('[data-advisor-trigger]');
  const advisorMenu = document.querySelector('[data-advisor-menu]');
  const advisorTriggerName = document.querySelector('[data-advisor-trigger-name]');
  const advisorTriggerMeta = document.querySelector('[data-advisor-trigger-meta]');
  const advisorOptions = [...document.querySelectorAll('[data-advisor-option]')];
  let advisorFocusIndex = 0;

  const getAdvisorOptionIndex = (key) => Math.max(0, advisorOptions.findIndex((option) => option.dataset.advisorOption === key));
  const syncAdvisorPicker = (key = 'no-preference') => {
    const profile = advisorProfiles[key] || advisorProfiles['no-preference'];
    advisorFocusIndex = getAdvisorOptionIndex(key);
    advisorOptions.forEach((option, index) => {
      const selected = index === advisorFocusIndex;
      option.classList.toggle('is-selected', selected);
      option.setAttribute('aria-selected', String(selected));
    });
    if (advisorTriggerName) advisorTriggerName.textContent = key === 'no-preference' ? 'No preference — match me with the best fit' : profile.name;
    if (advisorTriggerMeta) advisorTriggerMeta.textContent = key === 'no-preference' ? 'PERSONAL MATCH · MFM TEAM' : `${profile.index} · ${profile.role.toUpperCase()}`;
  };

  const setAdvisorPickerOpen = (open, focusMenu = false) => {
    if (!advisorPicker || !advisorTrigger || !advisorMenu) return;
    advisorPicker.classList.toggle('is-open', open);
    advisorTrigger.setAttribute('aria-expanded', String(open));
    if (open) {
      advisorFocusIndex = getAdvisorOptionIndex(advisorSelect?.value || 'no-preference');
      advisorOptions[advisorFocusIndex]?.classList.add('is-keyboard-focus');
      if (focusMenu) advisorOptions[advisorFocusIndex]?.focus({ preventScroll: true });
    } else {
      advisorOptions.forEach((option) => option.classList.remove('is-keyboard-focus'));
    }
  };

  let onManualAdvisorOverride = () => {};
  let updateInquiryContext = () => {};

  const chooseAdvisor = (key, returnFocus = true, source = 'manual') => {
    if (!advisorSelect) return;
    if (source === 'manual') onManualAdvisorOverride(key);
    advisorSelect.value = key;
    syncAdvisorPicker(key);
    renderAdvisorSelection(key, { celebrate: true });
    updateInquiryContext();
    advisorPicker?.classList.remove('has-selection-pulse');
    if (!reduceMotion) {
      void advisorPicker?.offsetWidth;
      advisorPicker?.classList.add('has-selection-pulse');
      window.setTimeout(() => advisorPicker?.classList.remove('has-selection-pulse'), 900);
    }
    setAdvisorPickerOpen(false);
    if (returnFocus) advisorTrigger?.focus({ preventScroll: true });
  };

  advisorTrigger?.addEventListener('click', () => {
    const open = advisorPicker?.classList.contains('is-open');
    setAdvisorPickerOpen(!open, !open);
  });

  advisorOptions.forEach((option) => {
    option.addEventListener('click', () => chooseAdvisor(option.dataset.advisorOption));
    option.addEventListener('mouseenter', () => {
      advisorOptions.forEach((item) => item.classList.remove('is-keyboard-focus'));
      option.classList.add('is-keyboard-focus');
      advisorFocusIndex = advisorOptions.indexOf(option);
      renderAdvisorSelection(option.dataset.advisorOption, { preview: true });
    });
    option.addEventListener('focus', () => {
      advisorFocusIndex = advisorOptions.indexOf(option);
      renderAdvisorSelection(option.dataset.advisorOption, { preview: true });
    });
  });
  advisorMenu?.addEventListener('mouseleave', () => {
    if (advisorPicker?.classList.contains('is-open')) renderAdvisorSelection(advisorSelect?.value || 'no-preference');
  });

  const moveAdvisorFocus = (nextIndex) => {
    advisorFocusIndex = (nextIndex + advisorOptions.length) % advisorOptions.length;
    advisorOptions.forEach((option, index) => option.classList.toggle('is-keyboard-focus', index === advisorFocusIndex));
    advisorOptions[advisorFocusIndex]?.focus({ preventScroll: true });
    advisorOptions[advisorFocusIndex]?.scrollIntoView({ block: 'nearest' });
  };

  const handleAdvisorKeys = (event) => {
    const isOpen = advisorPicker?.classList.contains('is-open');
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) setAdvisorPickerOpen(true, true);
      else moveAdvisorFocus(advisorFocusIndex + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Home' && isOpen) {
      event.preventDefault(); moveAdvisorFocus(0);
    } else if (event.key === 'End' && isOpen) {
      event.preventDefault(); moveAdvisorFocus(advisorOptions.length - 1);
    } else if ((event.key === 'Enter' || event.key === ' ') && isOpen && document.activeElement?.matches('[data-advisor-option]')) {
      event.preventDefault(); chooseAdvisor(advisorOptions[advisorFocusIndex].dataset.advisorOption);
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault(); setAdvisorPickerOpen(false); advisorTrigger?.focus({ preventScroll: true });
    }
  };
  advisorTrigger?.addEventListener('keydown', handleAdvisorKeys);
  advisorMenu?.addEventListener('keydown', handleAdvisorKeys);
  document.addEventListener('pointerdown', (event) => {
    if (advisorPicker?.classList.contains('is-open') && !advisorPicker.contains(event.target)) setAdvisorPickerOpen(false);
  });

  syncAdvisorPicker(advisorSelect?.value || 'no-preference');
  renderAdvisorSelection(advisorSelect?.value || 'no-preference');

  /* Premium contact + discovery-call controls. */
  const emailField = document.querySelector('[data-email-field]');
  const emailInput = emailField?.querySelector('input[name="email"]');
  const emailError = document.querySelector('[data-email-error]');
  const validateEmail = (show = true) => {
    if (!emailInput) return true;
    const value = emailInput.value.trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value);
    const state = !value ? false : valid;
    emailField?.classList.toggle('is-valid', state);
    emailField?.classList.toggle('is-invalid', Boolean(value) && !valid);
    if (emailError) emailError.textContent = show && value && !valid ? 'Please enter a valid email address.' : '';
    return valid;
  };
  emailInput?.addEventListener('blur', () => validateEmail(true));
  emailInput?.addEventListener('input', () => { if (emailField?.classList.contains('is-invalid')) validateEmail(true); });

  /* International phone composer. The dial code is separate visually but is
     included in the generated inquiry. North American numbers get familiar
     parentheses; other countries remain readable without forcing one mask. */
  const countryData = [
    ['US','United States','+1'],['CA','Canada','+1'],['GB','United Kingdom','+44'],['AU','Australia','+61'],['NZ','New Zealand','+64'],
    ['ID','Indonesia','+62'],['SG','Singapore','+65'],['MY','Malaysia','+60'],['TH','Thailand','+66'],['VN','Vietnam','+84'],['PH','Philippines','+63'],
    ['JP','Japan','+81'],['KR','South Korea','+82'],['CN','China','+86'],['HK','Hong Kong','+852'],['TW','Taiwan','+886'],['IN','India','+91'],
    ['AE','United Arab Emirates','+971'],['QA','Qatar','+974'],['SA','Saudi Arabia','+966'],['IL','Israel','+972'],['TR','Türkiye','+90'],
    ['FR','France','+33'],['IT','Italy','+39'],['ES','Spain','+34'],['PT','Portugal','+351'],['DE','Germany','+49'],['NL','Netherlands','+31'],['BE','Belgium','+32'],
    ['CH','Switzerland','+41'],['AT','Austria','+43'],['GR','Greece','+30'],['IE','Ireland','+353'],['IS','Iceland','+354'],['NO','Norway','+47'],['SE','Sweden','+46'],['DK','Denmark','+45'],['FI','Finland','+358'],
    ['CZ','Czechia','+420'],['PL','Poland','+48'],['HR','Croatia','+385'],['ZA','South Africa','+27'],['BW','Botswana','+267'],['KE','Kenya','+254'],['TZ','Tanzania','+255'],['MA','Morocco','+212'],['EG','Egypt','+20'],
    ['MX','Mexico','+52'],['BR','Brazil','+55'],['AR','Argentina','+54'],['CL','Chile','+56'],['PE','Peru','+51'],['CO','Colombia','+57'],['CR','Costa Rica','+506'],['BS','Bahamas','+1'],
    ['JM','Jamaica','+1'],['BB','Barbados','+1'],['DO','Dominican Republic','+1'],['PR','Puerto Rico','+1']
  ].map(([code,name,dial]) => ({ code, name, dial }));
  const flagFor = (code) => code.replace(/./g, char => String.fromCodePoint(127397 + char.charCodeAt(0)));
  const phoneField = document.querySelector('[data-phone-field]');
  const phoneInput = document.querySelector('[data-phone-input]');
  const countryTrigger = document.querySelector('[data-country-trigger]');
  const countryMenu = document.querySelector('[data-country-menu]');
  const countryFlag = document.querySelector('[data-country-flag]');
  const countryDial = document.querySelector('[data-country-dial]');
  const countryCodeDisplay = document.querySelector('[data-country-code-display]');
  const phoneCountry = document.querySelector('[data-phone-country]');
  const phoneDialCode = document.querySelector('[data-phone-dial-code]');
  let selectedCountry = countryData[0];

  const formatNationalPhone = (value, country = selectedCountry) => {
    const digits = value.replace(/\D/g,'').slice(0, 15);
    if (!digits) return '';
    if ((country.code === 'US' || country.code === 'CA' || country.dial === '+1') && digits.length <= 10) {
      if (digits.length <= 3) return digits.length === 3 ? `(${digits})` : digits;
      if (digits.length <= 6) return `(${digits.slice(0,3)}) ${digits.slice(3)}`;
      return `(${digits.slice(0,3)}) ${digits.slice(3,6)}-${digits.slice(6,10)}`;
    }
    if (country.code === 'GB') {
      if (digits.length <= 4) return digits;
      if (digits.length <= 7) return `${digits.slice(0,4)} ${digits.slice(4)}`;
      return `${digits.slice(0,4)} ${digits.slice(4,7)} ${digits.slice(7,11)}`;
    }
    return digits.replace(/(\d{3})(?=\d)/g,'$1 ').trim();
  };
  const paintCountry = (country) => {
    selectedCountry = country;
    if (countryFlag) countryFlag.textContent = flagFor(country.code);
    if (countryDial) countryDial.textContent = country.dial;
    if (countryCodeDisplay) countryCodeDisplay.textContent = country.code;
    if (phoneCountry) phoneCountry.value = country.code;
    if (phoneDialCode) phoneDialCode.value = country.dial;
    countryMenu?.querySelectorAll('[data-country-code]').forEach(btn => btn.classList.toggle('is-selected', btn.dataset.countryCode === country.code));
    if (phoneInput?.value) phoneInput.value = formatNationalPhone(phoneInput.value, country);
  };
  if (countryMenu) {
    const frag = document.createDocumentFragment();
    countryData.forEach(country => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'country-option'; btn.dataset.countryCode = country.code; btn.setAttribute('role','option');
      btn.innerHTML = `<span class="flag">${flagFor(country.code)}</span><b>${country.name}</b><small>${country.dial}</small>`;
      btn.addEventListener('click', () => { paintCountry(country); phoneField?.classList.remove('is-country-open'); countryTrigger?.setAttribute('aria-expanded','false'); phoneInput?.focus(); });
      frag.appendChild(btn);
    });
    countryMenu.appendChild(frag);
  }
  paintCountry(selectedCountry);
  countryTrigger?.addEventListener('click', () => {
    const open = !phoneField?.classList.contains('is-country-open');
    phoneField?.classList.toggle('is-country-open', open); countryTrigger.setAttribute('aria-expanded', String(open));
  });
  phoneInput?.addEventListener('input', () => { phoneInput.value = formatNationalPhone(phoneInput.value); });

  /* Bespoke calendar + time picker — avoids browser-native date/time chrome. */
  const callSchedule = document.querySelector('[data-call-schedule]');
  const callDate = document.querySelector('[data-call-date]');
  const callTime = document.querySelector('[data-call-time]');
  const dateTrigger = document.querySelector('[data-date-trigger]');
  const timeTrigger = document.querySelector('[data-time-trigger]');
  const dateDisplay = document.querySelector('[data-date-display]');
  const timeDisplay = document.querySelector('[data-time-display]');
  const datePopover = document.querySelector('[data-date-popover]');
  const timePopover = document.querySelector('[data-time-popover]');
  const calMonth = document.querySelector('[data-cal-month]');
  const calGrid = document.querySelector('[data-cal-grid]');
  const timeGrid = document.querySelector('[data-time-grid]');
  const dateControl = dateTrigger?.closest('.call-control');
  const timeControl = timeTrigger?.closest('.call-control');
  const today = new Date(); today.setHours(0,0,0,0);
  let calendarCursor = new Date(today.getFullYear(), today.getMonth(), 1);
  let selectedDate = null;

  const isoDate = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const friendlyDate = date => new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric'}).format(date);
  const closeCallPopovers = (except = null) => {
    [[dateControl,dateTrigger],[timeControl,timeTrigger]].forEach(([control,trigger]) => {
      if (control !== except) { control?.classList.remove('is-open'); trigger?.setAttribute('aria-expanded','false'); }
    });
  };
  const updateCallScheduleState = (celebrate = false) => {
    const complete = Boolean(callDate?.value && callTime?.value);
    callSchedule?.classList.toggle('is-complete', complete);
    if (complete && celebrate && callSchedule && !reduceMotion) {
      callSchedule.classList.remove('is-just-completed'); void callSchedule.offsetWidth; callSchedule.classList.add('is-just-completed');
    }
  };
  const renderCalendar = () => {
    if (!calGrid || !calMonth) return;
    calMonth.textContent = new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'}).format(calendarCursor);
    calGrid.replaceChildren();
    const first = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), 1);
    const last = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth()+1, 0);
    for (let i=0;i<first.getDay();i++){ const spacer=document.createElement('span'); calGrid.appendChild(spacer); }
    for (let day=1; day<=last.getDate(); day++) {
      const date = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), day); date.setHours(0,0,0,0);
      const btn = document.createElement('button'); btn.type='button'; btn.className='calendar-day'; btn.textContent=String(day);
      const value=isoDate(date); btn.dataset.date=value; btn.setAttribute('aria-label', friendlyDate(date));
      if (date < today) btn.disabled=true;
      if (date.getTime()===today.getTime()) btn.classList.add('is-today');
      if (selectedDate && isoDate(selectedDate)===value) btn.classList.add('is-selected');
      btn.addEventListener('click', () => {
        selectedDate=date; if(callDate) callDate.value=value; if(dateDisplay) dateDisplay.textContent=friendlyDate(date); dateTrigger?.classList.add('has-value');
        renderCalendar(); dateControl?.classList.remove('is-open'); dateTrigger?.setAttribute('aria-expanded','false'); updateCallScheduleState(true);
      });
      calGrid.appendChild(btn);
    }
  };
  document.querySelector('[data-cal-prev]')?.addEventListener('click', () => {
    const prev=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()-1,1);
    const floor=new Date(today.getFullYear(),today.getMonth(),1);
    if(prev>=floor){calendarCursor=prev;renderCalendar();}
  });
  document.querySelector('[data-cal-next]')?.addEventListener('click', () => { calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+1,1);renderCalendar(); });
  document.querySelector('[data-date-clear]')?.addEventListener('click', () => { selectedDate=null;if(callDate)callDate.value='';if(dateDisplay)dateDisplay.textContent='Select date';dateTrigger?.classList.remove('has-value');renderCalendar();dateControl?.classList.remove('is-open');dateTrigger?.setAttribute('aria-expanded','false');updateCallScheduleState(); });
  dateTrigger?.addEventListener('click', () => { const open=!dateControl?.classList.contains('is-open'); closeCallPopovers(open?dateControl:null);dateControl?.classList.toggle('is-open',open);dateTrigger.setAttribute('aria-expanded',String(open));if(open)renderCalendar(); });
  renderCalendar();

  const formatTime = value => {
    const [h,m]=value.split(':').map(Number); return new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(new Date(2020,0,1,h,m));
  };
  if (timeGrid) {
    for(let minutes=8*60;minutes<=20*60;minutes+=30){
      const h=Math.floor(minutes/60),m=minutes%60,value=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
      const btn=document.createElement('button');btn.type='button';btn.className='time-option';btn.dataset.time=value;btn.setAttribute('role','option');btn.textContent=formatTime(value);
      btn.addEventListener('click',()=>{if(callTime)callTime.value=value;if(timeDisplay)timeDisplay.textContent=formatTime(value);timeTrigger?.classList.add('has-value');timeGrid.querySelectorAll('.time-option').forEach(x=>x.classList.toggle('is-selected',x===btn));timeControl?.classList.remove('is-open');timeTrigger?.setAttribute('aria-expanded','false');updateCallScheduleState(true);});
      timeGrid.appendChild(btn);
    }
  }
  document.querySelector('[data-time-clear]')?.addEventListener('click',()=>{if(callTime)callTime.value='';if(timeDisplay)timeDisplay.textContent='Select time';timeTrigger?.classList.remove('has-value');timeGrid?.querySelectorAll('.time-option').forEach(x=>x.classList.remove('is-selected'));timeControl?.classList.remove('is-open');timeTrigger?.setAttribute('aria-expanded','false');updateCallScheduleState();});
  timeTrigger?.addEventListener('click',()=>{const open=!timeControl?.classList.contains('is-open');closeCallPopovers(open?timeControl:null);timeControl?.classList.toggle('is-open',open);timeTrigger.setAttribute('aria-expanded',String(open));});

  document.addEventListener('pointerdown', event => {
    if (phoneField?.classList.contains('is-country-open') && !phoneField.contains(event.target)) { phoneField.classList.remove('is-country-open'); countryTrigger?.setAttribute('aria-expanded','false'); }
    if (dateControl?.classList.contains('is-open') && !dateControl.contains(event.target)) { dateControl.classList.remove('is-open'); dateTrigger?.setAttribute('aria-expanded','false'); }
    if (timeControl?.classList.contains('is-open') && !timeControl.contains(event.target)) { timeControl.classList.remove('is-open'); timeTrigger?.setAttribute('aria-expanded','false'); }
  });


  /* Scroll-driven MFM Method. The chapter stays calm while the current
     planning stage gains emphasis and the progress hairline advances. */
  const methodSection = document.querySelector('[data-method-section]');
  const methodSteps = [...document.querySelectorAll('[data-method-step]')];
  const methodProgress = document.querySelector('[data-method-progress]');
  if (methodSection && methodSteps.length) {
    const setMethodStep = (step) => {
      const index = Math.max(0, methodSteps.indexOf(step));
      methodSteps.forEach((item, i) => item.classList.toggle('is-method-active', i === index));
      if (methodProgress) methodProgress.style.transform = `scaleY(${(index + 1) / methodSteps.length})`;
    };
    setMethodStep(methodSteps[0]);
    if ('IntersectionObserver' in window) {
      const methodObserver = new IntersectionObserver((entries) => {
        const visible = entries.filter(entry => entry.isIntersecting)
          .sort((a,b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setMethodStep(visible.target);
      }, { rootMargin: '-28% 0px -42% 0px', threshold: [0.15,0.35,0.6] });
      methodSteps.forEach(step => methodObserver.observe(step));
    }
  }

  /* Inquiry */
  const form = document.querySelector('[data-inquiry-form]');
  const formNote = document.querySelector('[data-form-note]');
  const inquiryDestinationField = form?.querySelector('input[name="destination"]');
  const inquiryMessageField = form?.querySelector('textarea[name="message"]');

  /* Inquiry state — automated choices are additive, while anything the
     visitor types by hand is treated as higher-priority and never overwritten. */
  const inquiryContext = form?.querySelector('[data-inquiry-context]');
  const contextAdvisor = form?.querySelector('[data-context-advisor]');
  const contextJourney = form?.querySelector('[data-context-journey]');
  const contextQuiz = form?.querySelector('[data-context-quiz]');
  const destinationSourceHint = form?.querySelector('[data-destination-source]');
  const messageSourceHint = form?.querySelector('[data-message-source]');
  const inquiryAutoState = {
    quiz: null,
    journey: null,
    destinationOwner: null,
    destinationAutoValue: '',
    lastAutoMessage: '',
    lastRenderedMessage: '',
    messageMode: 'auto',
    userAppendix: '',
    suppressMessageTracking: false,
    suppressDestinationTracking: false
  };

  const stripJourneyGreeting = (template = '') => template
    .replace(/^\s*(?:Hello|Hi) MFM team,\s*/i, '')
    .trim();

  const composeInquiryAutoMessage = () => {
    const quiz = inquiryAutoState.quiz;
    const journey = inquiryAutoState.journey;
    if (quiz && journey) {
      const journeyBody = stripJourneyGreeting(journey.template)
        .replace(/^I would love/i, 'I would also love');
      return [
        'Hi MFM team,',
        '',
        quiz.contextLine,
        quiz.advisorLine,
        'I’d love to hear your thoughts on where to start.',
        '',
        journeyBody
      ].join('\n').trim();
    }
    if (quiz) {
      return [
        'Hi MFM team,',
        '',
        quiz.contextLine,
        quiz.advisorLine,
        '',
        'I’d love to hear your thoughts on where to start.'
      ].join('\n');
    }
    if (journey) return journey.template.trim();
    return '';
  };

  updateInquiryContext = () => {
    if (!form) return;
    const advisorKey = advisorSelect?.value || 'no-preference';
    const advisorProfile = advisorProfiles[advisorKey] || advisorProfiles['no-preference'];
    const hasAdvisor = advisorKey !== 'no-preference';
    const hasJourney = Boolean(inquiryAutoState.journey);
    const hasQuiz = Boolean(inquiryAutoState.quiz);

    if (contextAdvisor) {
      contextAdvisor.hidden = !hasAdvisor;
      contextAdvisor.textContent = hasAdvisor ? `Advisor · ${advisorProfile.name}` : '';
    }
    if (contextJourney) {
      contextJourney.hidden = !hasJourney;
      contextJourney.textContent = hasJourney ? `${inquiryAutoState.journey.type === 'voyage' ? 'Voyage' : 'Departure'} · ${inquiryAutoState.journey.title}` : '';
    }
    if (contextQuiz) {
      contextQuiz.hidden = !hasQuiz;
      contextQuiz.textContent = hasQuiz ? 'Advisor match · added' : '';
    }
    const hasInquiryContext = hasAdvisor || hasJourney || hasQuiz;
    if (inquiryContext) inquiryContext.hidden = !hasInquiryContext;
    form.classList.toggle('has-inquiry-context', hasInquiryContext);

    if (destinationSourceHint) {
      const source = inquiryAutoState.destinationOwner;
      destinationSourceHint.hidden = !source || source === 'user';
      destinationSourceHint.textContent = source === 'journey'
        ? `From ${inquiryAutoState.journey?.title || 'your selected journey'} · edit freely`
        : source === 'quiz' ? 'Suggested by your match quiz · edit freely' : '';
    }
    if (messageSourceHint) {
      const hasAuto = hasJourney || hasQuiz;
      messageSourceHint.hidden = !hasAuto;
      messageSourceHint.textContent = inquiryAutoState.messageMode === 'custom'
        ? 'Your custom note is protected — new selections will not overwrite it'
        : inquiryAutoState.messageMode === 'append'
          ? 'Prefilled from your selections · your added note will be kept'
          : 'Prefilled from your selections · edit freely';
    }
  };

  const autoSizeInquiryMessage = () => {
    if (!inquiryMessageField) return;
    inquiryMessageField.style.height = 'auto';
    inquiryMessageField.style.height = `${Math.max(112, inquiryMessageField.scrollHeight + 2)}px`;
  };

  const renderInquiryAutoMessage = () => {
    if (!inquiryMessageField) return;
    const nextAuto = composeInquiryAutoMessage();
    inquiryAutoState.lastAutoMessage = nextAuto;

    /* Once the visitor has substantially rewritten the message, never replace
       their copy. Their selections still remain visible in the state summary
       and are included as structured fields when the email is prepared. */
    if (inquiryAutoState.messageMode === 'custom') {
      updateInquiryContext();
      autoSizeInquiryMessage();
      return;
    }

    const appendix = inquiryAutoState.userAppendix.trim();
    const nextMessage = [nextAuto, appendix].filter(Boolean).join('\n\n');
    inquiryAutoState.suppressMessageTracking = true;
    inquiryMessageField.value = nextMessage;
    inquiryAutoState.lastRenderedMessage = nextMessage;
    inquiryMessageField.dispatchEvent(new Event('input', { bubbles: true }));
    inquiryAutoState.suppressMessageTracking = false;
    updateInquiryContext();
  };

  inquiryMessageField?.addEventListener('input', () => {
    autoSizeInquiryMessage();
    if (inquiryAutoState.suppressMessageTracking) return;
    const current = inquiryMessageField.value;
    if (current === inquiryAutoState.lastRenderedMessage) return;

    if (inquiryAutoState.lastAutoMessage && current.startsWith(inquiryAutoState.lastAutoMessage)) {
      inquiryAutoState.messageMode = 'append';
      inquiryAutoState.userAppendix = current.slice(inquiryAutoState.lastAutoMessage.length).trim();
    } else {
      inquiryAutoState.messageMode = 'custom';
      inquiryAutoState.userAppendix = '';
    }
    inquiryAutoState.lastRenderedMessage = current;
    updateInquiryContext();
  });

  inquiryDestinationField?.addEventListener('input', () => {
    if (inquiryAutoState.suppressDestinationTracking) return;
    inquiryAutoState.destinationOwner = inquiryDestinationField.value.trim() ? 'user' : null;
    inquiryAutoState.destinationAutoValue = '';
    updateInquiryContext();
  });

  window.addEventListener('resize', autoSizeInquiryMessage, { passive: true });
  autoSizeInquiryMessage();
  updateInquiryContext();
  const journeyPlanLinks = [...document.querySelectorAll('[data-plan-journey]')];
  const destinationPlanLinks = [...document.querySelectorAll('[data-plan-destination]')];

  const setAutomatedDestination = (value, owner) => {
    if (!inquiryDestinationField) return false;
    const current = inquiryDestinationField.value.trim();
    const canReplace = !current || inquiryAutoState.destinationOwner === 'quiz' || inquiryAutoState.destinationOwner === 'journey';
    if (!canReplace) return false;
    inquiryAutoState.suppressDestinationTracking = true;
    inquiryDestinationField.value = value;
    inquiryAutoState.suppressDestinationTracking = false;
    inquiryAutoState.destinationOwner = owner;
    inquiryAutoState.destinationAutoValue = value;
    updateInquiryContext();
    return true;
  };

  const focusPrefilledForm = (noteText) => {
    if (formNote) formNote.textContent = noteText;
    document.getElementById('inquire')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => {
      inquiryMessageField?.focus({ preventScroll: true });
      if (inquiryMessageField?.setSelectionRange) {
        const len = inquiryMessageField.value.length;
        inquiryMessageField.setSelectionRange(len, len);
      }
    }, reduceMotion ? 0 : 360);
  };

  const prefillVoyageInquiry = (key) => {
    if (!form) return;
    const voyage = voyageEdits.find((item) => item.key === key);
    if (!voyage) return;
    inquiryAutoState.journey = { type: 'voyage', key, title: voyage.title, destination: voyage.destination, template: voyage.template };
    const destinationUpdated = setAutomatedDestination(voyage.destination, 'journey');
    renderInquiryAutoMessage();
    autoSizeInquiryMessage();
    focusPrefilledForm(destinationUpdated
      ? `${voyage.title} has been added — your preferred advisor has been kept.`
      : `${voyage.title} has been added. Your typed destination was kept, and your preferred advisor is unchanged.`);
  };

  const prefillDepartureInquiry = (key) => {
    if (!form) return;
    const edit = boardEdits.find(item => item.key === key) || boardEdits[0];
    if (!edit) return;

    inquiryAutoState.journey = { type: 'departure', key: edit.key, title: edit.title, destination: edit.title, template: edit.template };
    const destinationUpdated = setAutomatedDestination(edit.title, 'journey');
    renderInquiryAutoMessage();
    autoSizeInquiryMessage();
    focusPrefilledForm(destinationUpdated
      ? `${edit.title} has been added — your preferred advisor has been kept.`
      : `${edit.title} has been added. Your typed destination was kept, and your preferred advisor is unchanged.`);
  };


  /* Advisor-match quiz — integrated with the existing advisor picker and
     inquiry flow. The displayed
     result bio is read directly from the Team card in the DOM, so the wording
     stays verbatim with the Team section instead of becoming a second copy. */
  const advisorMatchQuiz = document.querySelector('[data-mfm-quiz]');
  if (advisorMatchQuiz) {
    const quizSteps = ['party', 'pace', 'focus', 'priority'];
    const quizAnswers = {};
    const quizResult = advisorMatchQuiz.querySelector('[data-quiz-result]');
    const quizProgressLabel = advisorMatchQuiz.querySelector('[data-quiz-progress-label]');
    const quizStepEls = Object.fromEntries(quizSteps.map(key => [key, advisorMatchQuiz.querySelector(`[data-quiz-step="${key}"]`)]));

    const quizTeamProfile = (key) => {
      const storyButton = document.querySelector(`[data-team-story-open="${key}"]`);
      const card = storyButton?.closest('[data-team-card]');
      if (!card) return null;
      return {
        key,
        name: advisorProfiles[key]?.name || card.querySelector('.team-name strong')?.textContent.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim() || '',
        role: advisorProfiles[key]?.role || card.querySelector('.team-name small')?.textContent.trim() || '',
        bio: card.querySelector('.team-card-detail > p')?.textContent.trim() || ''
      };
    };

    /* Balanced four-question advisor match. Every answer contributes
       independently to the final score. Question four is a meaningful planning-
       style signal, but no longer overrides the trip profile on its own. The
       336-path audit lands within 46-50 wins per advisor, while changing every
       individual question can change the result across substantial portions of
       the matrix. This prioritizes believable matching over artificial equality. */
    const quizMatchWeights = {
      party: {
        'Just the two of us': { maddy:3, neelie:2, amy:1, morgan:1 },
        'Family with kids': { lisi:5, neelie:1, morgan:1 },
        'A small group of friends': { morgan:2, amy:2, ellen:1, maddy:1 },
        'Traveling solo': { rachael:4, ellen:1, maddy:1 }
      },
      pace: {
        'Slow and immersive': { maddy:2, neelie:3, lisi:1, ellen:3 },
        'Packed with detail': { morgan:5, amy:2, rachael:2, ellen:1 },
        'A bit of both': { maddy:2, rachael:2, lisi:1, amy:1 }
      },
      focus: {
        'Coastal and warm': { neelie:5, morgan:2, maddy:1 },
        'City and culture': { amy:5, ellen:2, lisi:2, morgan:1 },
        'Wild and remote': { ellen:5, rachael:2, maddy:1 },
        'Not sure yet': { maddy:4, rachael:2, morgan:1 }
      },
      priority: {
        'A strong overall point of view': { maddy:3 },
        'Exceptional hotels and intuitive service': { neelie:3 },
        'Style, culture and thoughtful curation': { amy:3 },
        'Family ease and meaningful connection': { lisi:3 },
        'Research, hotels and every last detail': { morgan:3 },
        'Nature, culture and lived experience': { ellen:3 },
        'Precision, discovery and perspective': { rachael:3 }
      }
    };
    const quizTieOrder = ['lisi','neelie','rachael','amy','ellen','morgan','maddy'];
    const matchQuizAdvisor = () => {
      const scores = Object.fromEntries(quizTieOrder.map((key) => [key, 0]));
      quizSteps.forEach((field) => {
        const weights = quizMatchWeights[field]?.[quizAnswers[field]] || {};
        Object.entries(weights).forEach(([key, value]) => { scores[key] = (scores[key] || 0) + value; });
      });
      return quizTieOrder.reduce((best, key) => scores[key] > scores[best] ? key : best, quizTieOrder[0]);
    };

    const quizDestinationHint = () => {
      switch (quizAnswers.focus) {
        case 'Coastal and warm': return 'Somewhere coastal and warm';
        case 'City and culture': return 'A city with culture to explore';
        case 'Wild and remote': return 'Somewhere wild and remote';
        default: return 'Open to MFM’s recommendation';
      }
    };

    const showQuizStep = (key) => {
      const index = quizSteps.indexOf(key);
      quizSteps.forEach(stepKey => quizStepEls[stepKey]?.classList.toggle('is-active', stepKey === key));
      advisorMatchQuiz.setAttribute('data-quiz-step-index', String(index));
      if (quizProgressLabel) quizProgressLabel.textContent = `Question ${index + 1} of ${quizSteps.length}`;
    };

    const showQuizResult = () => {
      const key = matchQuizAdvisor();
      const profile = quizTeamProfile(key);
      advisorMatchQuiz.setAttribute('data-quiz-step-index', String(quizSteps.length));
      if (quizProgressLabel) quizProgressLabel.textContent = 'Your advisor match';
      quizSteps.forEach(stepKey => quizStepEls[stepKey]?.classList.remove('is-active'));
      if (!quizResult || !profile) return;
      quizResult.hidden = false;
      quizResult.dataset.matchedAdvisor = key;
      const resultName = quizResult.querySelector('[data-quiz-result-name]');
      const resultRole = quizResult.querySelector('[data-quiz-result-role]');
      const resultReason = quizResult.querySelector('[data-quiz-result-reason]');
      const resultCopy = quizResult.querySelector('[data-quiz-result-copy]');
      if (resultName) resultName.textContent = profile.name;
      if (resultRole) resultRole.textContent = profile.role;
      if (resultReason) {
        const party = quizAnswers.party || 'Your travel party';
        const pace = quizAnswers.pace || 'A flexible pace';
        const focus = quizAnswers.focus || 'An open destination';
        const priority = quizAnswers.priority || 'A personal planning style';
        resultReason.textContent = `${party} · ${pace} · ${focus} · ${priority}`;
      }
      if (resultCopy) resultCopy.textContent = profile.bio;
    };

    const applyQuizMatch = () => {
      const key = quizResult?.dataset.matchedAdvisor || matchQuizAdvisor();
      const profile = quizTeamProfile(key);
      const pace = quizAnswers.pace ? quizAnswers.pace.toLowerCase() : 'flexible';
      const focus = quizAnswers.focus ? quizAnswers.focus.toLowerCase() : 'somewhere new';

      inquiryAutoState.quiz = {
        advisorKey: key,
        advisorName: profile?.name || advisorProfiles[key]?.name || 'your matched advisor',
        contextLine: `A quick starting point from the advisor-match quiz: ${quizAnswers.party || 'I am planning a trip'}, ${pace} pace, drawn to ${focus}, and looking for ${(quizAnswers.priority || 'a personal planning style').toLowerCase()}.`,
        advisorLine: `I’d be happy to start the conversation with ${profile?.name || advisorProfiles[key]?.name || 'your matched advisor'}.`
      };

      /* Accepting a match uses the exact same picker logic/animation, but marks
         the source as quiz so it does not immediately clear its own prefill. */
      chooseAdvisor(key, false, 'quiz');

      /* A real Departure/Voyage selection or something the user typed wins over
         the quiz's generic destination hint. */
      if (!inquiryAutoState.journey) {
        setAutomatedDestination(quizDestinationHint(), 'quiz');
      }

      renderInquiryAutoMessage();
      autoSizeInquiryMessage();
      if (formNote) formNote.textContent = `${profile?.name || 'Your advisor match'} and your quiz answers have been added. A Departure or Voyage can be added without changing this advisor.`;

      form?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      window.setTimeout(() => {
        form?.querySelector('input[name="name"]')?.focus({ preventScroll: true });
      }, reduceMotion ? 0 : 420);
    };


    advisorMatchQuiz.addEventListener('click', event => {
      const answerButton = event.target.closest('[data-quiz-answer]');
      if (answerButton) {
        const field = answerButton.dataset.field;
        quizAnswers[field] = answerButton.dataset.value;
        answerButton.closest('.mfm-quiz-options')?.querySelectorAll('[data-quiz-answer]').forEach(button => {
          button.classList.toggle('is-picked', button === answerButton);
          button.setAttribute('aria-pressed', String(button === answerButton));
        });
        const nextIndex = quizSteps.indexOf(field) + 1;
        window.setTimeout(() => {
          if (nextIndex < quizSteps.length) showQuizStep(quizSteps[nextIndex]);
          else showQuizResult();
        }, reduceMotion ? 0 : 220);
        return;
      }

      const backButton = event.target.closest('[data-quiz-back]');
      if (backButton) {
        const activeStep = backButton.closest('[data-quiz-step]')?.dataset.quizStep;
        const activeIndex = quizSteps.indexOf(activeStep);
        if (activeIndex > 0) showQuizStep(quizSteps[activeIndex - 1]);
        return;
      }

      if (event.target.closest('[data-quiz-restart]')) {
        Object.keys(quizAnswers).forEach(key => delete quizAnswers[key]);
        quizResult.hidden = true;
        delete quizResult.dataset.matchedAdvisor;
        advisorMatchQuiz.querySelectorAll('[data-quiz-answer].is-picked').forEach(button => { button.classList.remove('is-picked'); button.setAttribute('aria-pressed', 'false'); });
        showQuizStep(quizSteps[0]);
        return;
      }

      if (event.target.closest('[data-quiz-apply]')) applyQuizMatch();
    });

    showQuizStep(quizSteps[0]);
  }

  /* A manual advisor change means the visitor has intentionally overridden the
     quiz recommendation. Remove only quiz-owned automation; never rewrite a
     message the visitor has substantially customized. */
  onManualAdvisorOverride = (newAdvisorKey) => {
    if (!inquiryAutoState.quiz) {
      updateInquiryContext();
      return;
    }

    const previousQuiz = inquiryAutoState.quiz;
    inquiryAutoState.quiz = null;

    if (inquiryAutoState.destinationOwner === 'quiz' && !inquiryAutoState.journey && inquiryDestinationField) {
      inquiryAutoState.suppressDestinationTracking = true;
      inquiryDestinationField.value = '';
      inquiryAutoState.suppressDestinationTracking = false;
      inquiryAutoState.destinationOwner = null;
      inquiryAutoState.destinationAutoValue = '';
    }

    if (inquiryAutoState.messageMode !== 'custom') {
      renderInquiryAutoMessage();
    } else if (inquiryMessageField) {
      /* Even in a custom message, remove only the exact lines owned by the quiz.
         Everything else the visitor wrote is preserved byte-for-byte. */
      const quizOwnedLines = new Set([
        previousQuiz.contextLine,
        previousQuiz.advisorLine,
        'I’d love to hear your thoughts on where to start.'
      ]);
      const cleaned = inquiryMessageField.value
        .split('\n')
        .filter(line => !quizOwnedLines.has(line.trim()))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      inquiryAutoState.suppressMessageTracking = true;
      inquiryMessageField.value = cleaned;
      inquiryAutoState.lastRenderedMessage = cleaned;
      inquiryAutoState.suppressMessageTracking = false;
      updateInquiryContext();
    }
    autoSizeInquiryMessage();

    const chosenName = newAdvisorKey === 'no-preference'
      ? 'No preference'
      : (advisorProfiles[newAdvisorKey]?.name || 'Your advisor');
    if (formNote) {
      formNote.textContent = inquiryAutoState.messageMode === 'custom'
        ? `${chosenName} is now your advisor preference. Only the quiz-generated lines were removed; your other edits were kept.`
        : inquiryAutoState.journey
          ? `${chosenName} is now your advisor preference. Your selected ${inquiryAutoState.journey.type === 'voyage' ? 'voyage' : 'departure'} stays in the inquiry.`
          : `${chosenName} is now your advisor preference. The quiz recommendation was removed.`;
    }
  };

  journeyPlanLinks.forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      prefillVoyageInquiry(link.dataset.planJourney || '');
    });
  });

  destinationPlanLinks.forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      prefillDepartureInquiry(link.dataset.planDestination || '');
    });
  });

  /* Reviewable email draft. Nothing is sent from this page: the visitor can
     copy the inquiry or explicitly open it in their own email app. */
  const INQUIRY_TO = 'maddy@MFMLuxuryTravel.com';
  const draftPanel = document.querySelector('[data-inquiry-draft]');
  const draftTitle = document.getElementById('inquiry-draft-title');
  const draftTo = draftPanel?.querySelector('[data-draft-to]');
  const draftSubject = draftPanel?.querySelector('[data-draft-subject]');
  const draftBody = draftPanel?.querySelector('[data-draft-body]');
  const draftCopy = draftPanel?.querySelector('[data-draft-copy]');
  const draftOpen = draftPanel?.querySelector('[data-draft-open]');
  const draftStatus = draftPanel?.querySelector('[data-draft-status]');

  const buildInquiryDraft = () => {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const phoneDial = data.get('phoneDialCode') || '';
    const fullPhone = phone ? `${phoneDial} ${phone}`.trim() : '';
    const destination = String(data.get('destination') || '').trim();
    const callDateValue = data.get('callDate') || '';
    const callTimeValue = data.get('callTime') || '';
    const advisorKey = data.get('advisor') || 'no-preference';
    const advisor = advisorProfiles[advisorKey] || advisorProfiles['no-preference'];
    const advisorChoice = advisorKey === 'no-preference' ? 'No preference — please match me with the best fit' : `${advisor.name} — ${advisor.role}`;
    const message = String(data.get('message') || '');
    const preferredCall = callDateValue || callTimeValue ? `${callDateValue || 'Date flexible'}${callTimeValue ? ` at ${callTimeValue}` : ' · time flexible'}` : 'Not specified';
    const protectedContext = [];
    if (inquiryAutoState.messageMode === 'custom' && inquiryAutoState.quiz) {
      protectedContext.push(`Advisor-match context: ${inquiryAutoState.quiz.contextLine.replace(/^A quick starting point from the advisor-match quiz:\s*/i, '')}`);
    }
    if (inquiryAutoState.messageMode === 'custom' && inquiryAutoState.journey) {
      protectedContext.push(`Selected MFM ${inquiryAutoState.journey.type}: ${inquiryAutoState.journey.title}`);
    }
    const contextBlock = protectedContext.length ? `\n${protectedContext.join('\n')}` : '';
    return {
      subject: `Travel inquiry from ${name || 'a new client'}${destination ? ` — ${destination}` : ''}`,
      body: `Name: ${name}\nEmail: ${email}\nPhone: ${fullPhone || 'Not provided'}\nDestination / idea: ${destination}\nPreferred advisor: ${advisorChoice}\nPreferred call: ${preferredCall}${contextBlock}\n\n${message}`.trim()
    };
  };

  const paintInquiryDraft = () => {
    if (!form || !draftPanel) return null;
    const draft = buildInquiryDraft();
    if (draftTo) draftTo.textContent = INQUIRY_TO;
    if (draftSubject) draftSubject.textContent = draft.subject;
    if (draftBody) draftBody.textContent = draft.body;
    if (draftOpen) draftOpen.href = `mailto:${INQUIRY_TO}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
    return draft;
  };
  const refreshInquiryDraft = () => { if (draftPanel && !draftPanel.hidden) paintInquiryDraft(); };

  /* Keep an open draft in step with every later edit, including selections
     made elsewhere on the page (advisor, journey, quiz). */
  const baseUpdateInquiryContext = updateInquiryContext;
  updateInquiryContext = () => { baseUpdateInquiryContext(); refreshInquiryDraft(); };
  form?.addEventListener('input', refreshInquiryDraft);
  form?.addEventListener('change', refreshInquiryDraft);

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateEmail(true)) {
      emailInput?.focus();
      if (formNote) formNote.textContent = 'Please check the highlighted email address.';
      return;
    }
    paintInquiryDraft();
    if (draftPanel) draftPanel.hidden = false;
    if (draftStatus) draftStatus.textContent = '';
    if (formNote) formNote.textContent = 'Your draft is ready below. Nothing has been sent.';
    draftTitle?.focus({ preventScroll: true });
    draftPanel?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  const copyText = async (text) => {
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (_) { /* fall back below */ }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    area.remove();
    return ok;
  };
  draftCopy?.addEventListener('click', async () => {
    const draft = paintInquiryDraft();
    if (!draft) return;
    const ok = await copyText(`To: ${INQUIRY_TO}\nSubject: ${draft.subject}\n\n${draft.body}`);
    if (draftStatus) {
      draftStatus.textContent = ok
        ? 'Inquiry copied. Paste it into a new email when you are ready — nothing has been sent.'
        : 'Copying is blocked in this browser. Select the draft text above to copy it.';
    }
  });
  draftOpen?.addEventListener('click', () => {
    paintInquiryDraft();
    if (draftStatus) draftStatus.textContent = 'Your email app should open with this draft. Nothing is sent until you press Send there.';
  });

  document.querySelector('[data-inquiry-direct]')?.addEventListener('click', (event) => {
    event.preventDefault();
    form?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => form?.querySelector('input[name="name"]')?.focus({ preventScroll: true }), reduceMotion ? 0 : 380);
  });


})();
