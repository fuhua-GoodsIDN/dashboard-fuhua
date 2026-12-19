/**
 * Fuhua Enterprise Portal — Interactive Bento Dashboard Controller
 * Mengelola multibahasa (ID / EN / ZH), bar launcher dinamis, pencarian real-time,
 * filter kategori tersinkron, mode direct / tab baru, cursor spotlight, dan jam real-time.
 */
(function () {
  'use strict';

  const APPS = Array.isArray(window.FUHUA_APPS) ? window.FUHUA_APPS : [];
  const I18N = window.FUHUA_I18N || {};
  const STORAGE_KEY_NEWTAB = 'fuhua_portal_new_tab';
  const STORAGE_KEY_LANG = 'fuhua_portal_lang';
  const STORAGE_KEY_THEME = 'fuhua_portal_theme';
  const SUPPORTED_LANGS = ['id', 'en', 'zh'];
  const SUPPORTED_THEMES = ['dark', 'light'];

  const state = {
    lang: 'id',
    theme: 'dark',
    category: 'all',
    query: '',
    newTab: true,
    hoveredBarAppId: null
  };

  // DOM References
  const appCards = Array.from(document.querySelectorAll('.app-card'));
  const miniTiles = Array.from(document.querySelectorAll('.mini-tile'));
  const ecoIndBtns = Array.from(document.querySelectorAll('.eco-ind-btn'));
  const langButtons = Array.from(document.querySelectorAll('.lang-btn'));
  const themeSwitcher = document.getElementById('themeSwitcher');
  const themeButtons = Array.from(document.querySelectorAll('.theme-btn'));
  const metaThemeColor = document.getElementById('metaThemeColor');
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
  const tabToggleLabel = document.getElementById('tabToggleLabel');
  const liveClock = document.getElementById('liveClock');
  const footerYear = document.getElementById('footerYear');

  const mobileMedia = window.matchMedia('(max-width: 680px)');
  const finePointerMedia = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ========================================================================
     0. I18N HELPERS (ID / EN / ZH)
     ======================================================================== */
  function dict() {
    return I18N[state.lang] || I18N.id || {};
  }

  function localized(field) {
    if (field && typeof field === 'object') {
      return field[state.lang] || field.id || field.en || '';
    }
    return String(field || '');
  }

  function loadLanguagePreference() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_LANG);
      if (SUPPORTED_LANGS.includes(saved)) {
        state.lang = saved;
        return;
      }
    } catch (_) {
      // Ignore storage restrictions
    }
    state.lang = 'id';
  }

  function setLanguage(nextLang, persist) {
    if (!SUPPORTED_LANGS.includes(nextLang)) return;
    state.lang = nextLang;

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY_LANG, nextLang);
      } catch (_) {
        // Ignore storage restrictions
      }
    }

    const t = dict();
    document.documentElement.lang = t.htmlLang || nextLang;
    if (t.pageTitle) document.title = t.pageTitle;

    // Update all plain text i18n nodes
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && typeof t[key] === 'string') {
        el.textContent = t[key];
      }
    });

    // Update HTML i18n nodes (e.g. hero multi-line heading)
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      if (key && typeof t[key] === 'string') {
        el.innerHTML = t[key];
      }
    });

    // Update attributes (placeholders, tooltips, aria-labels)
    if (searchInput) {
      if (t.searchPlaceholder) searchInput.placeholder = t.searchPlaceholder;
      if (t.searchAria) searchInput.setAttribute('aria-label', t.searchAria);
    }
    if (searchClear && t.searchClearAria) {
      searchClear.setAttribute('aria-label', t.searchClearAria);
    }
    if (tabToggleLabel && t.newTabTitle) {
      tabToggleLabel.title = t.newTabTitle;
    }
    if (newTabToggle && t.newTabTitle) {
      newTabToggle.setAttribute('aria-label', t.newTabTitle);
    }

    // Update Theme Switcher labels in active language
    if (themeSwitcher && t.themeGroupAria) {
      themeSwitcher.setAttribute('aria-label', t.themeGroupAria);
    }
    themeButtons.forEach((btn) => {
      const mode = btn.dataset.themeValue;
      const label = mode === 'light' ? t.themeLightLabel : t.themeDarkLabel;
      if (label) {
        btn.title = label;
        btn.setAttribute('aria-label', label);
      }
    });

    // Update app card aria-labels in active language
    appCards.forEach((card) => {
      const app = APPS.find((item) => item.id === card.dataset.appId);
      if (app && typeof t.openAppAria === 'function') {
        card.setAttribute('aria-label', t.openAppAria(localized(app.name), app.domain));
      }
    });

    // Update Language Switcher Buttons
    langButtons.forEach((btn) => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    // Rebuild localized bars & re-sync dropdown + readout
    buildEcosystemBars();
    applyLinkTargets();
    applyFilters();
  }

  /* ========================================================================
     1. BUILD INTERACTIVE GREEN VERTICAL BARS (ECOSYSTEM LAUNCHER)
     ======================================================================== */
  function buildEcosystemBars() {
    if (!ecoBarsContainer || !APPS.length) return;
    ecoBarsContainer.innerHTML = '';
    const t = dict();

    APPS.forEach((app, index) => {
      const appName = localized(app.name);
      const shortName = localized(app.shortName);
      const barLabel = localized(app.barLabel) || shortName;

      const link = document.createElement('a');
      link.href = app.url;
      link.className = `eco-bar-item tone-${app.barTone || 'pale'}`;
      link.dataset.appId = app.id;
      link.dataset.category = app.category;
      link.style.setProperty('--bar-h', `${app.barHeight || 72}%`);
      link.style.setProperty('--bar-idx', String(index));
      const ariaText = typeof t.openAppAria === 'function'
        ? t.openAppAria(appName, app.domain)
        : `${appName} (${app.domain})`;
      link.setAttribute('aria-label', ariaText);

      link.innerHTML = `
        <span class="eco-bar-tip" aria-hidden="true">${escapeHtml(shortName)} ↗</span>
        <span class="eco-bar-column" aria-hidden="true">
          <span class="eco-bar-num">${escapeHtml(app.number)}</span>
        </span>
        <span class="eco-bar-label">${escapeHtml(barLabel)}</span>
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
     2. FILTERING & LIVE MULTILINGUAL SEARCH LOGIC
     ======================================================================== */
  function getMatchingApps() {
    const q = state.query.trim().toLowerCase();
    return APPS.filter((app) => {
      const catMatch = state.category === 'all' || app.category === state.category;
      if (!catMatch) return false;
      if (!q) return true;

      const allNames = Object.values(app.name || {});
      const allShort = Object.values(app.shortName || {});
      const allCats = Object.values(app.categoryLabel || {});
      const allTags = Object.values(app.tagline || {});

      const haystack = [
        ...allNames,
        ...allShort,
        ...allCats,
        ...allTags,
        app.domain,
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
    const t = dict();

    if (hoveredApp) {
      ecoBigNum.textContent = hoveredApp.number;
      ecoUnitMain.textContent = localized(hoveredApp.shortName);
      ecoUnitSub.textContent = t.ecoHoverOpen || 'Klik Buka ↗';
      ecoPreviewSubtitle.textContent = `${localized(hoveredApp.tagline)} · ${hoveredApp.domain}`;
      return;
    }

    const activeCount = typeof countOverride === 'number' ? countOverride : getMatchingApps().length;
    ecoBigNum.textContent = String(activeCount);
    ecoUnitMain.textContent = t.ecoUnitMain || 'Apps';
    ecoUnitSub.textContent = state.category === 'all' && !state.query
      ? (t.ecoUnitOnline || 'Online')
      : (t.ecoUnitMatch || 'Cocok');

    const labelMap = {
      all: t.ecoSubAll,
      operasional: t.ecoSubOps,
      'it-infra': t.ecoSubIt,
      'hr-arsip': t.ecoSubHr
    };
    const trimmed = state.query.trim();
    ecoPreviewSubtitle.textContent = trimmed && typeof t.ecoSearchResult === 'function'
      ? t.ecoSearchResult(trimmed, activeCount)
      : (labelMap[state.category] || t.ecoSubAll || '');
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
     3. NEW TAB MODE (Default: Always Active on System Open)
     ======================================================================== */
  function loadNewTabPreference() {
    state.newTab = true;
    try {
      window.localStorage.removeItem(STORAGE_KEY_NEWTAB);
    } catch (_) {
      // Ignore storage restrictions
    }
    if (newTabToggle) newTabToggle.checked = true;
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
     3B. DARK / LIGHT THEME CONTROLLER (Persisted Safely in localStorage)
     ======================================================================== */
  let themeTransitionTimer = null;

  function loadThemePreference() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_THEME);
      if (SUPPORTED_THEMES.includes(saved)) {
        state.theme = saved;
        return;
      }
    } catch (_) {
      // Ignore storage restrictions
    }
    const attrTheme = document.documentElement.getAttribute('data-theme');
    state.theme = SUPPORTED_THEMES.includes(attrTheme) ? attrTheme : 'dark';
  }

  function setTheme(nextTheme, persist, animate) {
    if (!SUPPORTED_THEMES.includes(nextTheme)) return;
    state.theme = nextTheme;

    if (animate && !reducedMotionMedia.matches) {
      document.documentElement.classList.add('theme-transitioning');
      if (themeTransitionTimer) window.clearTimeout(themeTransitionTimer);
      themeTransitionTimer = window.setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning');
      }, 300);
    }

    document.documentElement.setAttribute('data-theme', nextTheme);

    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', nextTheme === 'light' ? '#ECEFF4' : '#111216');
    }

    themeButtons.forEach((btn) => {
      const active = btn.dataset.themeValue === nextTheme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY_THEME, nextTheme);
      } catch (_) {
        // Ignore storage restrictions
      }
    }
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
    // Dark / Light Theme Switcher Buttons
    themeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.dataset.themeValue;
        if (nextTheme && nextTheme !== state.theme) {
          setTheme(nextTheme, true, true);
        }
      });
    });

    // Language Switcher Buttons (ID / EN / 中文)
    langButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = btn.dataset.lang;
        if (nextLang && nextLang !== state.lang) {
          setLanguage(nextLang, true);
        }
      });
    });

    // Mini 2x2 Category Filter Tiles
    miniTiles.forEach((tile) => {
      tile.addEventListener('click', () => {
        const next = tile.dataset.filter;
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

    // New Tab Mode Toggle (Active by default every time dashboard opens; user can still toggle per session)
    if (newTabToggle) {
      newTabToggle.addEventListener('change', (e) => {
        state.newTab = Boolean(e.target.checked);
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
  loadThemePreference();
  setTheme(state.theme, false, false);
  loadLanguagePreference();
  loadNewTabPreference();
  setupCardSpotlights();
  bindEvents();
  updateClock();
  window.setInterval(updateClock, 15000);
  setLanguage(state.lang, false);
})();
