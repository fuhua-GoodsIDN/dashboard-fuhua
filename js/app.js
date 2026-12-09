/**
 * Fuhua Enterprise Portal — Interactive Bento Dashboard Controller
 * Mengelola bar launcher dinamis, pencarian real-time, filter kategori tersinkron,
 * mode direct / tab baru, cursor spotlight, dan jam real-time.
 */
(function () {
  'use strict';

  const APPS = Array.isArray(window.FUHUA_APPS) ? window.FUHUA_APPS : [];
  const STORAGE_KEY_NEWTAB = 'fuhua_portal_new_tab';

  const state = {
    category: 'all',
    query: '',
    newTab: false,
    hoveredBarAppId: null
  };

  // DOM References
  const appCards = Array.from(document.querySelectorAll('.app-card'));
  const miniTiles = Array.from(document.querySelectorAll('.mini-tile'));
  const ecoIndBtns = Array.from(document.querySelectorAll('.eco-ind-btn'));
  const divisionDropdown = document.getElementById('divisionDropdown');
  const divisionTrigger = document.getElementById('divisionTrigger');
  const divisionCurrentText = document.getElementById('divisionCurrentText');
  const divisionMenu = document.getElementById('divisionMenu');
  const divisionOptions = divisionMenu
    ? Array.from(divisionMenu.querySelectorAll('.eco-dropdown-opt'))
    : [];
  const ecoBarsContainer = document.getElementById('ecoBarsContainer');
  const ecoBigNum = document.getElementById('ecoBigNum');
  const ecoUnitMain = document.getElementById('ecoUnitMain');
  const ecoUnitSub = document.getElementById('ecoUnitSub');
  const ecoPreviewSubtitle = document.getElementById('ecoPreviewSubtitle');

  const searchInput = document.getElementById('appSearch');
  const searchWrap = searchInput ? searchInput.closest('.search-wrap') : null;
  const searchClear = document.getElementById('searchClear');
  const searchEmpty = document.getElementById('searchEmpty');
  const searchQueryEcho = document.getElementById('searchQueryEcho');
  const resetFilterBtn = document.getElementById('resetFilterBtn');
  const newTabToggle = document.getElementById('newTabToggle');
  const liveClock = document.getElementById('liveClock');
  const footerYear = document.getElementById('footerYear');

  const mobileMedia = window.matchMedia('(max-width: 680px)');
  const finePointerMedia = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ========================================================================
     1. BUILD INTERACTIVE GREEN VERTICAL BARS (ECOSYSTEM LAUNCHER)
     ======================================================================== */
  function buildEcosystemBars() {
    if (!ecoBarsContainer || !APPS.length) return;
    ecoBarsContainer.innerHTML = '';

    APPS.forEach((app, index) => {
      const link = document.createElement('a');
      link.href = app.url;
      link.className = `eco-bar-item tone-${app.barTone || 'pale'}`;
      link.dataset.appId = app.id;
      link.dataset.category = app.category;
      link.style.setProperty('--bar-h', `${app.barHeight || 72}%`);
      link.style.setProperty('--bar-idx', String(index));
      link.setAttribute('aria-label', `Buka ${app.name} (${app.domain})`);

      link.innerHTML = `
        <span class="eco-bar-tip" aria-hidden="true">${escapeHtml(app.shortName)} ↗</span>
        <span class="eco-bar-column" aria-hidden="true">
          <span class="eco-bar-num">${escapeHtml(app.number)}</span>
        </span>
        <span class="eco-bar-label">${escapeHtml(app.barLabel || app.shortName)}</span>
      `;

      const handleEnter = () => {
        state.hoveredBarAppId = app.id;
        updateEcosystemReadout(app);
        highlightMatchingCard(app.id, true);
      };

      const handleLeave = () => {
        if (state.hoveredBarAppId === app.id) {
          state.hoveredBarAppId = null;
          updateEcosystemReadout(null);
          highlightMatchingCard(app.id, false);
        }
      };

      link.addEventListener('mouseenter', handleEnter);
      link.addEventListener('focus', handleEnter);
      link.addEventListener('mouseleave', handleLeave);
      link.addEventListener('blur', handleLeave);

      ecoBarsContainer.appendChild(link);
    });
  }

  function highlightMatchingCard(appId, active) {
    const card = appCards.find((el) => el.dataset.appId === appId);
    if (!card) return;
    card.classList.toggle('is-highlighted', active);
  }

  /* ========================================================================
     2. FILTERING & LIVE SEARCH LOGIC
     ======================================================================== */
  function getMatchingApps() {
    const q = state.query.trim().toLowerCase();
    return APPS.filter((app) => {
      const catMatch = state.category === 'all' || app.category === state.category;
      if (!catMatch) return false;
      if (!q) return true;

      const haystack = [
        app.name,
        app.shortName,
        app.domain,
        app.categoryLabel,
        app.tagline,
        app.description,
        ...(app.keywords || [])
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }

  function applyFilters() {
    const matches = getMatchingApps();
    const matchIds = new Set(matches.map((a) => a.id));
    const isFiltered = state.category !== 'all' || state.query.trim().length > 0;
    const isMobile = mobileMedia.matches;

    // Update App Cards
    appCards.forEach((card) => {
      const id = card.dataset.appId;
      const isMatch = matchIds.has(id);

      if (!isFiltered) {
        card.classList.remove('is-dimmed', 'is-highlighted', 'is-hidden');
        return;
      }

      if (isMobile) {
        card.classList.remove('is-dimmed', 'is-highlighted');
        card.classList.toggle('is-hidden', !isMatch);
      } else {
        card.classList.remove('is-hidden');
        card.classList.toggle('is-dimmed', !isMatch);
        card.classList.toggle('is-highlighted', isMatch);
      }
    });

    // Update Ecosystem Bars
    const barItems = ecoBarsContainer
      ? Array.from(ecoBarsContainer.querySelectorAll('.eco-bar-item'))
      : [];
    barItems.forEach((bar) => {
      const isMatch = matchIds.has(bar.dataset.appId);
      bar.classList.toggle('is-dimmed', isFiltered && !isMatch);
    });

    // Sync Mini Filter Tiles
    miniTiles.forEach((tile) => {
      const active = tile.dataset.filter === state.category;
      tile.classList.toggle('is-active', active);
      tile.setAttribute('aria-pressed', String(active));
    });

    // Sync Ecosystem Indicator Pills
    ecoIndBtns.forEach((btn) => {
      const active = btn.dataset.filter === state.category;
      btn.classList.toggle('is-active', active);
    });

    // Sync Custom Dropdown
    if (divisionOptions.length && divisionCurrentText) {
      divisionOptions.forEach((opt) => {
        const selected = opt.dataset.value === state.category;
        opt.classList.toggle('is-selected', selected);
        opt.setAttribute('aria-selected', String(selected));
        if (selected) {
          divisionCurrentText.textContent = opt.textContent;
        }
      });
    }

    // Empty Search State
    if (searchEmpty) {
      const showEmpty = matches.length === 0;
      searchEmpty.hidden = !showEmpty;
      if (showEmpty && searchQueryEcho) {
        searchQueryEcho.textContent = state.query.trim();
      }
    }

    // Update Ecosystem Readout when not hovering a bar
    if (!state.hoveredBarAppId) {
      updateEcosystemReadout(null, matches.length);
    }
  }

  function updateEcosystemReadout(hoveredApp, countOverride) {
    if (!ecoBigNum || !ecoUnitMain || !ecoUnitSub || !ecoPreviewSubtitle) return;

    if (hoveredApp) {
      ecoBigNum.textContent = hoveredApp.number;
      ecoUnitMain.textContent = hoveredApp.shortName;
      ecoUnitSub.textContent = 'Klik Buka ↗';
      ecoPreviewSubtitle.textContent = `${hoveredApp.tagline} · ${hoveredApp.domain}`;
      return;
    }

    const activeCount = typeof countOverride === 'number' ? countOverride : getMatchingApps().length;
    ecoBigNum.textContent = String(activeCount);
    ecoUnitMain.textContent = 'Apps';
    ecoUnitSub.textContent = state.category === 'all' && !state.query ? 'Online' : 'Cocok';

    const labelMap = {
      all: 'Pilih bar di bawah atau kartu mana saja untuk akses langsung',
      operasional: 'Menampilkan aplikasi divisi Operasional & Manajemen Aset',
      'it-infra': 'Menampilkan aplikasi divisi IT, Ticketing, Datacenter & DNS',
      'hr-arsip': 'Menampilkan aplikasi divisi HR, Rekrutmen & Arsip Digital'
    };
    ecoPreviewSubtitle.textContent = state.query.trim()
      ? `Hasil pencarian "${state.query.trim()}" (${activeCount} aplikasi)`
      : (labelMap[state.category] || labelMap.all);
  }

  function setCategory(nextCategory) {
    state.category = nextCategory || 'all';
    applyFilters();
  }

  function resetAllFilters() {
    state.category = 'all';
    state.query = '';
    if (searchInput) searchInput.value = '';
    syncSearchControls();
    applyFilters();
  }

  function syncSearchControls() {
    const hasVal = Boolean(searchInput && searchInput.value.trim().length > 0);
    if (searchWrap) searchWrap.classList.toggle('has-value', hasVal);
    if (searchClear) searchClear.hidden = !hasVal;
  }

  /* ========================================================================
     3. DIRECT REDIRECT / NEW TAB MODE (Default: Direct Redirect)
     ======================================================================== */
  function loadNewTabPreference() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_NEWTAB);
      state.newTab = saved === 'true';
    } catch (_) {
      state.newTab = false;
    }
    if (newTabToggle) newTabToggle.checked = state.newTab;
    applyLinkTargets();
  }

  function applyLinkTargets() {
    const allAppLinks = document.querySelectorAll('.app-card, .eco-bar-item');
    allAppLinks.forEach((link) => {
      if (state.newTab) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      } else {
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }
    });
  }

  /* ========================================================================
     4. SUBTLE CURSOR SPOTLIGHT ON DESKTOP POINTERS
     ======================================================================== */
  function setupCardSpotlights() {
    if (!finePointerMedia.matches || reducedMotionMedia.matches) return;

    appCards.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', `${x.toFixed(1)}%`);
        card.style.setProperty('--my', `${y.toFixed(1)}%`);
      });
    });
  }

  /* ========================================================================
     5. REAL-TIME CLOCK & FOOTER YEAR
     ======================================================================== */
  function updateClock() {
    if (!liveClock) return;
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    liveClock.textContent = `${hours}:${mins}`;
    liveClock.setAttribute('datetime', now.toISOString());
    if (footerYear) {
      footerYear.textContent = String(now.getFullYear());
    }
  }

  /* ========================================================================
     6. EVENT BINDINGS & KEYBOARD SHORTCUTS
     ======================================================================== */
  function bindEvents() {
    // Mini 2x2 Category Filter Tiles
    miniTiles.forEach((tile) => {
      tile.addEventListener('click', () => {
        const next = tile.dataset.filter;
        // Toggle back to 'all' if clicking an already-active non-all filter
        setCategory(state.category === next && next !== 'all' ? 'all' : next);
      });
    });

    // Ecosystem Pill Indicator Buttons
    ecoIndBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setCategory(btn.dataset.filter);
      });
    });

    // Ecosystem Custom Dropdown
    function setDropdownOpen(open) {
      if (!divisionDropdown || !divisionMenu || !divisionTrigger) return;
      divisionDropdown.classList.toggle('is-open', open);
      divisionMenu.hidden = !open;
      divisionTrigger.setAttribute('aria-expanded', String(open));
    }

    if (divisionTrigger && divisionMenu) {
      divisionTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        setDropdownOpen(divisionMenu.hidden);
      });

      divisionOptions.forEach((opt) => {
        opt.addEventListener('click', (e) => {
          e.stopPropagation();
          setCategory(opt.dataset.value);
          setDropdownOpen(false);
          divisionTrigger.focus();
        });
      });

      document.addEventListener('click', (e) => {
        if (divisionDropdown && !divisionDropdown.contains(e.target)) {
          setDropdownOpen(false);
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !divisionMenu.hidden) {
          setDropdownOpen(false);
          divisionTrigger.focus();
        }
      });
    }

    // Live Search Input
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.query = e.target.value;
        syncSearchControls();
        applyFilters();
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          resetAllFilters();
          searchInput.blur();
        } else if (e.key === 'Enter') {
          const matches = getMatchingApps();
          if (matches.length === 1) {
            e.preventDefault();
            if (state.newTab) {
              window.open(matches[0].url, '_blank', 'noopener,noreferrer');
            } else {
              window.location.href = matches[0].url;
            }
          }
        }
      });
    }

    if (searchClear) {
      searchClear.addEventListener('click', () => {
        state.query = '';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        syncSearchControls();
        applyFilters();
      });
    }

    if (resetFilterBtn) {
      resetFilterBtn.addEventListener('click', resetAllFilters);
    }

    // Global "/" Shortcut to Focus Search
    document.addEventListener('keydown', (e) => {
      if (
        e.key === '/' &&
        document.activeElement !== searchInput &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        if (searchInput) searchInput.focus();
      }
    });

    // New Tab Mode Toggle
    if (newTabToggle) {
      newTabToggle.addEventListener('change', (e) => {
        state.newTab = Boolean(e.target.checked);
        try {
          window.localStorage.setItem(STORAGE_KEY_NEWTAB, String(state.newTab));
        } catch (_) {
          // Ignore storage restrictions
        }
        applyLinkTargets();
      });
    }

    // Re-apply filter mode cleanly when crossing mobile/desktop breakpoint
    if (typeof mobileMedia.addEventListener === 'function') {
      mobileMedia.addEventListener('change', applyFilters);
    } else if (typeof mobileMedia.addListener === 'function') {
      mobileMedia.addListener(applyFilters);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ========================================================================
     INIT
     ======================================================================== */
  buildEcosystemBars();
  loadNewTabPreference();
  setupCardSpotlights();
  bindEvents();
  updateClock();
  window.setInterval(updateClock, 15000);
  applyFilters();
})();
