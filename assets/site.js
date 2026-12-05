(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const params = new URLSearchParams(location.search);
  const safeStorage = {
    get(key, session = false) { try { return (session ? sessionStorage : localStorage).getItem(key); } catch { return null; } },
    set(key, value, session = false) { try { (session ? sessionStorage : localStorage).setItem(key, value); } catch {} }
  };
  let motionOff = params.get('opening') === 'off' || (params.get('opening') !== 'on' && safeStorage.get('pablo-motion') === 'off');
  const hero = document.querySelector('[data-opening]');
  const pause = hero?.querySelector('[data-motion-pause]');
  const replay = hero?.querySelector('[data-motion-replay]');
  const toggle = hero?.querySelector('[data-motion-disable]');
  let autoPaused = false;
  let entered = false;

  function motionControls() {
    document.documentElement.classList.toggle('motion-off', motionOff || reduced.matches);
    if (!hero) return;
    const state = hero.dataset.motion;
    if (pause) {
      pause.hidden = !['playing', 'paused'].includes(state);
      pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
    }
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(motionOff || reduced.matches));
      toggle.textContent = reduced.matches ? 'Reduced motion' : motionOff ? 'Motion on' : 'Motion off';
      toggle.disabled = reduced.matches;
    }
    if (replay) {
      replay.disabled = reduced.matches;
      replay.hidden = reduced.matches;
    }
  }
  function settleOpening() {
    if (!hero) return;
    hero.dataset.motion = 'static';
    autoPaused = false;
    motionControls();
  }
  function playOpening() {
    if (!hero || motionOff || reduced.matches || !entered) { settleOpening(); return; }
    hero.dataset.motion = 'static';
    void hero.offsetWidth;
    hero.dataset.motion = 'playing';
    autoPaused = false;
    motionControls();
  }
  function pauseOpening(automatic = false) {
    if (!hero || hero.dataset.motion !== 'playing') return;
    hero.dataset.motion = 'paused';
    autoPaused = automatic;
    motionControls();
  }
  function resumeOpening() {
    if (!hero || hero.dataset.motion !== 'paused' || motionOff || reduced.matches) return;
    hero.dataset.motion = 'playing';
    autoPaused = false;
    motionControls();
  }
  if (hero) {
    hero.querySelector('.hero__art')?.addEventListener('animationend', event => {
      if (event.animationName === 'opening-art') settleOpening();
    });
    pause?.addEventListener('click', () => hero.dataset.motion === 'paused' ? resumeOpening() : pauseOpening());
    replay?.addEventListener('click', () => {
      motionOff = false;
      safeStorage.set('pablo-motion', 'on');
      playOpening();
    });
    toggle?.addEventListener('click', () => {
      motionOff = !motionOff;
      safeStorage.set('pablo-motion', motionOff ? 'off' : 'on');
      if (motionOff) document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
      if (motionOff) settleOpening(); else playOpening();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) pauseOpening(true);
          else if (autoPaused && !document.hidden) resumeOpening();
        }
      }, { threshold: .08 }).observe(hero);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseOpening(true); else if (autoPaused) resumeOpening();
    });
    motionControls();
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      settleOpening();
      document.documentElement.classList.remove('js-motion');
      document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
    }
    motionControls();
  });

  const menuButton = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#mobile-nav');
  function closeMenu(returnFocus = false) {
    if (!menu || !menuButton) return;
    menu.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.textContent = 'Menu';
    if (returnFocus) menuButton.focus();
  }
  menuButton?.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.textContent = open ? 'Close' : 'Menu';
  });
  menu?.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu && !menu.hidden) closeMenu(true); });
  window.matchMedia('(min-width: 801px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

  if (!reduced.matches && !motionOff && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-motion');
    const revealObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    }, { threshold: .08, rootMargin: '0px 0px -20px 0px' });
    document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
  }

  function enterSite() {
    entered = true;
    if (!hero) return;
    const img = hero.querySelector('.hero__art img');
    if (!img || img.complete) playOpening();
    else img.addEventListener('load', playOpening, { once: true });
  }
  const age = document.querySelector('.age-dialog');
  if (age && safeStorage.get('pablo-age-verified', true) !== 'yes') {
    age.showModal();
    age.addEventListener('cancel', event => event.preventDefault());
    age.querySelector('[data-age-confirm]')?.addEventListener('click', () => {
      safeStorage.set('pablo-age-verified', 'yes', true);
      age.close();
      enterSite();
    });
    age.querySelector('[data-age-decline]')?.addEventListener('click', () => {
      age.querySelector('.age-actions').hidden = true;
      age.querySelector('.age-small').hidden = true;
      const denied = age.querySelector('.age-denied');
      denied.hidden = false;
      denied.setAttribute('tabindex', '-1');
      denied.focus();
    });
  } else enterSite();

  const flavorSelector = document.querySelector('[data-flavor-selector]');
  const resinSelector = document.querySelector('[data-resin-selector]');
  if (!flavorSelector && !resinSelector) return;
  fetch('assets/products.json').then(response => {
    if (!response.ok) throw new Error('Product data unavailable');
    return response.json();
  }).then(data => {
    if (flavorSelector) setupFlavors(data.flavors);
    if (resinSelector) setupResin(data.liveResin);
  }).catch(() => {
    // The HTML retains a complete default product when data cannot be loaded.
    const target = flavorSelector || resinSelector;
    const message = document.createElement('p');
    message.className = 'note';
    message.textContent = 'The rest of the collection could not load. Please refresh to try again.';
    target.appendChild(message);
    target.querySelectorAll('button').forEach(button => { button.disabled = true; });
  });

  function updateUrl(key, value) {
    const url = new URL(location.href);
    url.searchParams.set(key, value);
    history.replaceState(null, '', url);
  }
  function updateImage(img, source) {
    img.classList.remove('is-changing');
    img.src = source.src;
    img.alt = source.alt;
    img.width = source.width;
    img.height = source.height;
  }
  function setupFlavors(flavors) {
    const valid = new Map(flavors.map(flavor => [flavor.id, flavor]));
    let selected = valid.has(params.get('flavor')) ? params.get('flavor') : 'terp-taxi';
    let format = params.get('format') === 'cart' ? 'cart' : 'aio';
    const stage = flavorSelector.querySelector('.product-stage');
    const img = flavorSelector.querySelector('.selected-product');
    function render() {
      const product = valid.get(selected);
      if (!product || !product.images[format]) return;
      stage.style.setProperty('--accent', product.accent);
      flavorSelector.querySelectorAll('[data-flavor]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.flavor === selected)));
      flavorSelector.querySelectorAll('[data-format]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.format === format)));
      flavorSelector.querySelector('[data-selected-name]').textContent = product.name;
      flavorSelector.querySelector('[data-selected-description]').textContent = product.description;
      flavorSelector.querySelector('[data-selected-format]').textContent = format === 'aio' ? 'Rechargeable all-in-one' : '510 cartridge';
      updateImage(img, product.images[format]);
    }
    flavorSelector.addEventListener('click', event => {
      const flavorButton = event.target.closest('[data-flavor]');
      const formatButton = event.target.closest('[data-format]');
      if (flavorButton && valid.has(flavorButton.dataset.flavor)) {
        selected = flavorButton.dataset.flavor;
        updateUrl('flavor', selected);
        render();
      } else if (formatButton && ['aio', 'cart'].includes(formatButton.dataset.format)) {
        format = formatButton.dataset.format;
        updateUrl('format', format);
        render();
      }
    });
    render();
  }
  function setupResin(strains) {
    const valid = new Map(strains.map(strain => [strain.id, strain]));
    let selected = valid.has(params.get('strain')) ? params.get('strain') : strains[0].id;
    function render() {
      const strain = valid.get(selected);
      resinSelector.querySelectorAll('[data-resin]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.resin === selected)));
      resinSelector.querySelector('[data-resin-description]').textContent = strain.description;
      resinSelector.querySelectorAll('.resin-product').forEach((img, index) => updateImage(img, strain.images[['aio','cart','concentrate'][index]]));
    }
    resinSelector.addEventListener('click', event => {
      const button = event.target.closest('[data-resin]');
      if (!button || !valid.has(button.dataset.resin)) return;
      selected = button.dataset.resin;
      updateUrl('strain', selected);
      render();
    });
    render();
  }
})();
