/* Job vs Startup 2 — interface, sound, storage, and the illusion of control. */
(function () {
  'use strict';

  const D = window.JVSData;
  const G = window.JVSGame;
  const SAVE_KEY = 'jvs2.save.v2';
  const PREFS_KEY = 'jvs2.prefs.v2';
  const BEST_KEY = 'jvs2.best.v2';

  const EFFECT_META = {
    impact: { label: 'IMPACT', short: 'IMP', icon: '⚡' },
    visibility: { label: 'VISIBILITY', short: 'VIS', icon: '👀' },
    process: { label: 'PROCESS', short: 'PROC', icon: '🗂️' },
    reputation: { label: 'REPUTATION', short: 'REP', icon: '🫶' },
    users: { label: 'USERS', short: 'USERS', icon: '🧍' },
    reach: { label: 'REACH', short: 'REACH', icon: '📡' },
    product: { label: 'PRODUCT', short: 'PROD', icon: '🧱' },
    trust: { label: 'TRUST', short: 'TRUST', icon: '🫶' }
  };

  const GLOSSARY = [
    ['PR', 'Pull request. A polite request for strangers to judge your code, and by extension, you.'],
    ['CI', 'Continuous integration. A robot that runs your tests and then tells everyone you broke them.'],
    ['Standup', 'A daily meeting where everyone says what they did and pretends it took less time.'],
    ['Sprint', 'A two-week period in which everything is urgent and nothing is finished.'],
    ['Story points', 'Imaginary units used to estimate work. Fibonacci numbers, but with more anxiety.'],
    ['Backlog', 'The place where good ideas go to be re-prioritized forever.'],
    ['LGTM', 'Looks good to me. The highest form of praise and the lowest form of code review.'],
    ['On-call', 'You are the person who gets woken up when the software is sad.'],
    ['Promo committee', 'A group of people who decide whether your work was “impactful” enough to be called senior.'],
    ['Visibility', 'Whether people remember your work. It decays daily, like a Slack thread.'],
    ['Impact', 'Work that shipped. Ideally by you. Ideally before the promotion deadline.'],
    ['Active user', 'Someone who actually used the product. Not a signup. Not a waitlist. Not your mom.'],
    ['Reach', 'People who saw the product. Potential customers, bots, and at least one relative.'],
    ['Conversion', 'The percentage of people who do the thing you want. Usually lower than the deck says.'],
    ['Churn', 'Users leaving. The silent review that says “it’s fine.”'],
    ['PMF', 'Product-market fit. The moment people use the thing without you begging.'],
    ['Runway', 'How many months until the money runs out. At this company, measured in days and optimism.'],
    ['SEO', 'Making search engines like you. Takes months. Results on page nine.'],
    ['Product Hunt', 'A launch site where people upvote your product and then ask for a free trial.'],
    ['Show HN', 'Posting your project to Hacker News. The comments will find your insecurities.'],
    ['Vaporware', 'A feature people promised to use before it existed. It is now a ghost.'],
    ['API', 'A door for other software to use your software. Building one means writing docs nobody reads.'],
    ['Integration', 'Connecting your app to another app so both can ignore each other.']
  ];

  const App = {
    state: null,
    prefs: { muted: true, soundChosen: false, soundSuggestionDismissed: false, installSuggestionDismissed: false, explain: true, hasSeenIntro: false },
    ui: {
      openApp: null,
      modalOpen: false,
      modalDismissible: true,
      modalOnClose: null,
      lastFocused: null,
      flashDeltas: null,
      installPrompt: null,
      installed: false,
      lastDay: null
    },
    els: {}
  };

  /* ---------------- tiny utilities ---------------- */

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function plural(n, word) {
    return n + ' ' + word + (Math.abs(n) === 1 ? '' : 's');
  }

  function $(selector) {
    return document.querySelector(selector);
  }

  function $all(selector) {
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function loadPrefs() {
    const saved = readJSON(PREFS_KEY, null);
    if (saved && typeof saved === 'object') {
      App.prefs = Object.assign({}, App.prefs, saved);
      // Older saves defaulted sound to on. Treat sound as opt-in until the player explicitly chooses.
      if (!saved.soundChosen) App.prefs.muted = true;
    }
  }

  function savePrefs() {
    writeJSON(PREFS_KEY, App.prefs);
  }

  function getBest() {
    return readJSON(BEST_KEY, { job: 0, startup: 0 });
  }

  function setBest(track, score) {
    const best = getBest();
    if (!best[track] || score > best[track]) {
      best[track] = score;
      writeJSON(BEST_KEY, best);
      return true;
    }
    return false;
  }

  function persist() {
    if (!App.state) return;
    writeJSON(SAVE_KEY, App.state);
    const light = $('#saveLight');
    if (light) {
      light.classList.remove('pulse');
      void light.offsetWidth;
      light.classList.add('pulse');
    }
  }

  function loadSave() {
    const save = readJSON(SAVE_KEY, null);
    if (!save || save.version !== G.SAVE_VERSION || !save.track) return null;
    if (!D.TRACKS[save.track]) return null;
    return save;
  }

  /* ---------------- sound ---------------- */

  const Sound = (function () {
    let ctx = null;

    function getContext() {
      if (ctx && ctx.state === 'closed') ctx = null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          ctx = new AudioCtx();
        } catch (error) {
          ctx = null;
          return null;
        }
      }
      return ctx;
    }

    function schedule(audio, freq, duration, type, volume, delay) {
      const start = audio.currentTime + (delay || 0);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume || 0.08, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    function tone(freq, duration, type, volume, delay) {
      if (App.prefs.muted) return;
      const audio = getContext();
      if (!audio) return;
      if (audio.state === 'running') {
        schedule(audio, freq, duration, type, volume, delay);
        return;
      }
      const resumed = audio.resume();
      if (resumed && typeof resumed.then === 'function') {
        resumed.then(function () {
          if (!App.prefs.muted) schedule(audio, freq, duration, type, volume, delay);
        }).catch(function () {});
      } else {
        schedule(audio, freq, duration, type, volume, delay);
      }
    }

    return {
      unlock: function () {
        if (App.prefs.muted) return;
        const audio = getContext();
        if (audio && audio.state !== 'running') audio.resume().catch(function () {});
      },
      click: function () { tone(420, 0.055, 'square', 0.07); },
      open: function () { tone(520, 0.075, 'triangle', 0.08); tone(700, 0.065, 'triangle', 0.065, 0.05); },
      action: function () { tone(360, 0.085, 'sine', 0.09); tone(540, 0.1, 'sine', 0.08, 0.06); },
      success: function () {
        tone(392, 0.1, 'triangle', 0.1);
        tone(523, 0.1, 'triangle', 0.1, 0.09);
        tone(659, 0.18, 'triangle', 0.1, 0.18);
      },
      fail: function () {
        tone(220, 0.14, 'sawtooth', 0.08);
        tone(164, 0.24, 'sawtooth', 0.07, 0.12);
      },
      error: function () { tone(150, 0.08, 'square', 0.07); }
    };
  })();

  /* ---------------- boot ---------------- */

  function boot() {
    loadPrefs();
    document.body.classList.toggle('explain-mode', App.prefs.explain);
    cacheElements();
    bindGlobalEvents();
    updateSoundLabel();
    updateOfflineBadge();
    refreshResumeBanner();
    registerServiceWorker();
    setupInstallPrompt();
    if (location.hash === '#play' && !App.state) {
      // Deliberately do nothing. The landing screen is the onboarding.
    }
    window.addEventListener('beforeunload', persist);
  }

  function cacheElements() {
    App.els = {
      landing: $('#screen-landing'),
      game: $('#screen-game'),
      end: $('#screen-end'),
      metricRibbon: $('#metricRibbon'),
      dayStrip: $('#dayStrip'),
      dayStripNow: $('#dayStripNow'),
      dayStripFill: $('#dayStripFill'),
      dayStripLeft: $('#dayStripLeft'),
      dayStripTotal: $('#dayStripTotal'),
      desktopIcons: $('#desktopIcons'),
      goalNote: $('#goalNote'),
      windowLayer: $('#windowLayer'),
      taskbarTabs: $('#taskbarTabs'),
      trackPill: $('#trackPill'),
      modalRoot: $('#modalRoot'),
      toastRoot: $('#toastRoot'),
      soundBtn: $('#soundBtn'),
      saveLight: $('#saveLight'),
      autosaveLabel: $('#autosaveLabel'),
      resumeBanner: $('#resumeBanner'),
      resumeText: $('#resumeText'),
      desktopTip: $('#desktopTip'),
      offlineBadge: $('#offlineBadge'),
      installBtn: $('#installBtn'),
      installSuggestion: $('#installSuggestion'),
      soundSuggestion: $('#soundSuggestion')
    };
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;
    navigator.serviceWorker.register('./sw.js').catch(function () {
      /* Offline mode is a bonus, not a threat. */
    });
  }

  function isStandalone() {
    if (window.navigator.standalone === true) return true;
    return Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function isIosDevice() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function updateInstallSuggestion() {
    if (!App.els.installSuggestion) return;
    const canPrompt = Boolean(App.ui.installPrompt);
    const manualIosInstall = !canPrompt && isIosDevice();
    const show = !App.ui.installed && !isStandalone() && !App.prefs.installSuggestionDismissed && (canPrompt || manualIosInstall);
    App.els.installSuggestion.classList.toggle('hidden', !show);
    const copy = App.els.installSuggestion.querySelector('.install-suggestion-copy');
    if (copy) {
      copy.textContent = manualIosInstall
        ? 'Install the game: tap Share → Add to Home Screen.'
        : 'Install the game. Avoid work from your home screen.';
    }
    const action = $('#installSuggestionBtn');
    if (action) action.classList.toggle('hidden', manualIosInstall);
  }

  function dismissInstallSuggestion() {
    App.prefs.installSuggestionDismissed = true;
    savePrefs();
    updateInstallSuggestion();
  }

  function setupInstallPrompt() {
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      App.ui.installPrompt = event;
      showInstallButtons(true);
      updateInstallSuggestion();
    });
    window.addEventListener('appinstalled', function () {
      App.ui.installPrompt = null;
      App.ui.installed = true;
      showInstallButtons(false);
      updateInstallSuggestion();
      toast('Installed. Now you can avoid work from your home screen.', 'success');
    });
    if (window.matchMedia) {
      const media = window.matchMedia('(display-mode: standalone)');
      if (media.addEventListener) media.addEventListener('change', updateInstallSuggestion);
    }
    updateInstallSuggestion();
  }

  function showInstallButtons(show) {
    if (App.els.installBtn) App.els.installBtn.classList.toggle('hidden', !show);
    const helpInstall = document.querySelector('[data-install-in-help]');
    if (helpInstall) helpInstall.classList.toggle('hidden', !show);
  }

  function installFallback(message) {
    App.ui.installPrompt = null;
    showInstallButtons(false);
    updateInstallSuggestion();
    const iosHint = isIosDevice() ? 'Tap the Share button, then Add to Home Screen.' : 'Your browser has not offered an install prompt. Try the browser menu → Install app.';
    toast(message || iosHint, 'info');
  }

  function installApp() {
    if (!App.ui.installPrompt) {
      installFallback();
      return;
    }
    const promptEvent = App.ui.installPrompt;
    let promptResult;
    try {
      promptResult = promptEvent.prompt();
    } catch (error) {
      installFallback('The install prompt expired. Try the browser menu → Install app.');
      return;
    }
    Promise.resolve(promptResult).catch(function () {
      installFallback('The install prompt expired. Try the browser menu → Install app.');
    });
    promptEvent.userChoice.then(function (choice) {
      if (choice && choice.outcome === 'accepted') {
        toast('Installing. Your procrastination is now portable.', 'success');
      }
      App.ui.installPrompt = null;
      showInstallButtons(false);
      updateInstallSuggestion();
    }).catch(function () {
      installFallback('The install prompt expired. Try the browser menu → Install app.');
    });
  }

  function updateOfflineBadge() {
    if (!App.els.offlineBadge) return;
    if (!navigator.onLine) {
      App.els.offlineBadge.textContent = 'OFFLINE MODE: STILL BILLABLE';
      App.els.offlineBadge.classList.add('offline');
    } else {
      App.els.offlineBadge.textContent = 'OFFLINE-READY';
      App.els.offlineBadge.classList.remove('offline');
    }
  }

  function updateSoundLabel() {
    if (App.els.soundBtn) {
      App.els.soundBtn.textContent = App.prefs.muted ? 'SOUND: OFF' : 'SOUND: ON';
      App.els.soundBtn.setAttribute('aria-pressed', String(!App.prefs.muted));
    }
    updateSoundSuggestion();
  }

  function updateSoundSuggestion() {
    if (!App.els.soundSuggestion) return;
    App.els.soundSuggestion.classList.toggle('hidden', !App.prefs.muted || App.prefs.soundSuggestionDismissed);
  }

  function dismissSoundSuggestion() {
    App.prefs.soundSuggestionDismissed = true;
    savePrefs();
    updateSoundSuggestion();
  }

  function toggleSound() {
    App.prefs.soundChosen = true;
    App.prefs.muted = !App.prefs.muted;
    if (!App.prefs.muted) App.prefs.soundSuggestionDismissed = true;
    savePrefs();
    updateSoundLabel();
    if (!App.prefs.muted) Sound.open();
    toast(App.prefs.muted ? 'Sound off. The silence is also a metric.' : 'Sound on. The beeps are load-bearing.', 'info');
  }

  function toggleExplain() {
    App.prefs.explain = !App.prefs.explain;
    savePrefs();
    document.body.classList.toggle('explain-mode', App.prefs.explain);
    toast(App.prefs.explain ? 'Plain-English mode on. The jargon is now wearing a name tag.' : 'Plain-English mode off. Back to vibes.', 'info');
    renderGame();
  }

  /* ---------------- screens ---------------- */

  function showScreen(which) {
    [App.els.landing, App.els.game, App.els.end].forEach(function (el) {
      if (el) el.classList.add('hidden');
    });
    if (which === 'landing' && App.els.landing) App.els.landing.classList.remove('hidden');
    if (which === 'game' && App.els.game) App.els.game.classList.remove('hidden');
    if (which === 'end' && App.els.end) App.els.end.classList.remove('hidden');
    document.body.dataset.screen = which;
    window.scrollTo(0, 0);
  }

  function refreshResumeBanner() {
    const save = loadSave();
    const topBtn = $('#resumeTopBtn');
    if (!save || save.status !== 'playing') {
      if (App.els.resumeBanner) App.els.resumeBanner.classList.add('hidden');
      if (topBtn) topBtn.classList.add('hidden');
      return;
    }
    if (App.els.resumeBanner) {
      App.els.resumeBanner.classList.remove('hidden');
      const track = D.TRACKS[save.track];
      const day = Math.min(30, save.day);
      App.els.resumeText.textContent = 'Day ' + day + ' · ' + track.name + ' · ' + save.daysLeft + ' days left';
      if (topBtn) {
        topBtn.classList.remove('hidden');
        topBtn.textContent = 'Resume day ' + day;
      }
    }
  }

  function requestStartTrack(trackId) {
    const save = loadSave();
    if (save && save.status === 'playing') {
      showConfirm(
        'Abandon this run?',
        'You have an unfinished run on Day ' + save.day + '. Starting a new one will erase it. The old run will be remembered only by you and this localStorage key.',
        'ERASE & START',
        function () {
          startGame(trackId);
        },
        true
      );
      return;
    }
    startGame(trackId);
  }

  function startGame(trackId) {
    App.state = G.createGame(trackId);
    App.ui.openApp = null;
    App.ui.flashDeltas = null;
    App.ui.lastDay = null;
    persist();
    showScreen('game');
    renderGame();
    refreshResumeBanner();
    if (!App.prefs.hasSeenIntro) {
      App.prefs.hasSeenIntro = true;
      savePrefs();
      window.setTimeout(function () { showIntroModal(); }, 280);
    } else {
      toast('Day 1. The metrics start low. The expectations start high.', 'info');
    }
  }

  function resumeGame() {
    const save = loadSave();
    if (!save) {
      toast('There is no save. The past is gone. So is the present.', 'error');
      refreshResumeBanner();
      return;
    }
    App.state = save;
    App.ui.openApp = null;
    App.ui.lastDay = null;
    showScreen('game');
    renderGame();
    Sound.open();
    toast('Welcome back. Nothing has improved.', 'info');
  }

  function quitToTitle() {
    if (!App.state) {
      showScreen('landing');
      return;
    }
    persist();
    refreshResumeBanner();
    App.state = null;
    App.ui.openApp = null;
    showScreen('landing');
  }

  function eraseSave(silent) {
    try { localStorage.removeItem(SAVE_KEY); } catch (error) { /* localStorage is a suggestion */ }
    refreshResumeBanner();
    if (!silent) toast('Save erased. The slate is clean. The problem is still you.', 'info');
  }

  /* ---------------- game render ---------------- */

  function updateDayStrip(state, track) {
    const duration = track.duration || 30;
    const dayNow = Math.max(1, Math.min(state.day, duration));
    if (App.els.dayStripNow) App.els.dayStripNow.textContent = String(dayNow).padStart(2, '0');
    if (App.els.dayStripLeft) {
      App.els.dayStripLeft.textContent = state.daysLeft > 0
        ? state.daysLeft + ' day' + (state.daysLeft === 1 ? '' : 's') + ' left'
        : 'Time is up';
    }
    if (App.els.dayStripFill) {
      App.els.dayStripFill.style.width = Math.max(0, Math.min(100, (dayNow / duration) * 100)) + '%';
    }
    if (App.els.dayStripTotal) App.els.dayStripTotal.textContent = '/ ' + duration;
    App.ui.lastDay = state.day;
  }

  function pulseDayStrip() {
    if (!App.els.dayStrip) return;
    App.els.dayStrip.classList.remove('passed');
    void App.els.dayStrip.offsetWidth;
    App.els.dayStrip.classList.add('passed');
  }

  function renderGame() {
    if (!App.state) return;
    const state = App.state;
    const track = G.getTrack(state);
    document.body.dataset.track = state.track;
    document.body.classList.toggle('explain-mode', App.prefs.explain);

    App.els.trackPill.textContent = track.name;
    App.els.trackPill.style.setProperty('--track-color', track.color);
    if (App.els.game) App.els.game.classList.toggle('has-window', Boolean(App.ui.openApp));
    const desktop = $('#desktop');
    if (desktop) desktop.classList.toggle('has-window', Boolean(App.ui.openApp));
    renderMetrics();
    renderDesktopIcons();
    renderGoalNote();
    renderTaskbar();
    renderWindow();
    updateDayStrip(state, track);
    App.els.autosaveLabel.textContent = state.daysLeft <= 0 ? 'SIMULATION COMPLETE' : 'AUTOSAVED (ALLEGEDLY)';
    if (App.els.desktopTip) {
      App.els.desktopTip.classList.toggle('hidden', Boolean(App.ui.openApp));
    }
  }

  function metricValue(state, metric) {
    return Math.round(state.stats[metric.key] || 0);
  }

  function renderMetrics() {
    if (!App.els.metricRibbon || !App.state) return;
    const state = App.state;
    const track = G.getTrack(state);
    const flash = App.ui.flashDeltas || {};
    App.els.metricRibbon.innerHTML = track.metrics.map(function (metric) {
      const value = metricValue(state, metric);
      const pct = Math.max(0, Math.min(100, (value / metric.max) * 100));
      const goalPct = metric.goal ? Math.max(0, Math.min(100, (metric.goal / metric.max) * 100)) : null;
      const met = metric.goal && value >= metric.goal;
      const delta = flash[metric.key];
      let foot = '';
      if (metric.goal) {
        foot = met ? '<span class="metric-hit">GOAL HIT</span>' : Math.max(0, metric.goal - value) + ' TO GO';
      } else if (metric.key === 'reach') {
        foot = 'POTENTIAL, NOT PAYING CUSTOMERS';
      } else if (metric.key === 'product') {
        foot = 'HIGHER = FEWER APOLOGIES';
      } else {
        foot = 'DO NOT BREAK IT';
      }
      return '' +
        '<article class="metric-card' + (delta ? ' flash' : '') + '" data-key="' + metric.key + '" style="--m-color:' + metric.color + '" data-tip="' + esc(metric.tip) + '" title="' + esc(metric.tip) + '">' +
          '<div class="metric-head">' +
            '<span class="metric-icon" aria-hidden="true">' + metric.icon + '</span>' +
            '<span class="metric-label">' + metric.label + '</span>' +
            '<span class="metric-value">' + value + (metric.goal ? '<small>/' + metric.goal + '</small>' : '') + '</span>' +
          '</div>' +
          '<div class="metric-bar" role="img" aria-label="' + esc(metric.label + ': ' + value + (metric.goal ? ' of ' + metric.goal : '')) + '">' +
            '<span class="metric-fill" style="width:' + pct + '%"></span>' +
            (goalPct !== null ? '<i class="metric-goal" style="left:' + goalPct + '%"></i>' : '') +
          '</div>' +
          '<div class="metric-foot">' + foot + (delta ? '<b class="metric-delta ' + (delta > 0 ? 'up' : 'down') + '">' + (delta > 0 ? '+' : '') + delta + '</b>' : '') + '</div>' +
        '</article>';
    }).join('');
  }

  function appBadge(app) {
    if (!App.state) return '';
    if (app.id === 'feedback' && App.state.feedback.length) {
      return '<span class="icon-badge">' + App.state.feedback.length + '</span>';
    }
    if (app.id === 'promo') {
      const promo = G.getPromotionStatus(App.state);
      if (promo.ready) return '<span class="icon-badge ready">!</span>';
    }
    if (app.id === 'analytics' && App.state.track === 'startup' && App.state.stats.users >= 100) {
      return '<span class="icon-badge ready">★</span>';
    }
    return '';
  }

  function renderDesktopIcons() {
    if (!App.els.desktopIcons || !App.state) return;
    const track = G.getTrack(App.state);
    App.els.desktopIcons.innerHTML = track.apps.map(function (app) {
      const active = App.ui.openApp === app.id;
      const icon = app.icon === '</>' ? '<span class="code-glyph">&lt;/&gt;</span>' : '<span class="emoji-glyph">' + app.icon + '</span>';
      return '' +
        '<button class="desk-icon' + (active ? ' active' : '') + '" data-app="' + app.id + '" type="button" aria-label="Open ' + esc(app.label) + '">' +
          '<span class="desk-icon-tile" style="--app-color:' + app.color + '">' + icon + appBadge(app) + '</span>' +
          '<span class="desk-icon-label">' + app.label + '</span>' +
          '<span class="desk-icon-sub">' + esc(appShort(app.id)) + '</span>' +
        '</button>';
    }).join('');
  }

  function appShort(id) {
    const map = {
      comms: 'TALK TO HUMANS',
      process: 'FEED THE MACHINE',
      code: 'MAKE THE THING',
      promo: 'BEG FOR A TITLE',
      marketing: 'TELL PEOPLE',
      distribution: 'FIND PEOPLE',
      product: 'BUILD THE THING',
      feedback: 'LISTEN, SORT OF',
      analytics: 'STARE AT NUMBERS',
      help: 'READ THE ROOM'
    };
    return map[id] || '';
  }

  function renderGoalNote() {
    if (!App.els.goalNote || !App.state) return;
    const state = App.state;
    const track = G.getTrack(state);
    if (state.track === 'job') {
      const promo = G.getPromotionStatus(state);
      const items = promo.criteria.map(function (c) {
        return '<li class="' + (c.met ? 'done' : '') + '"><span>' + (c.met ? '✓' : '○') + '</span> ' + c.label + ' <b>' + c.value + '/' + c.goal + '</b></li>';
      }).join('');
      App.els.goalNote.innerHTML = '' +
        '<span class="note-pin" aria-hidden="true">📌</span>' +
        '<p class="note-kicker">PROMO CHECKLIST</p>' +
        '<div class="note-big">' + state.daysLeft + '<small>days left</small></div>' +
        '<ul class="note-list">' + items + '</ul>' +
        '<p class="note-foot">Visibility decays 1/day. The committee does not.</p>' +
        '<button class="note-btn" data-app="promo" type="button">' + (promo.ready ? 'SUBMIT THE PACKET →' : 'OPEN THE PACKET') + '</button>';
    } else {
      const users = Math.round(state.stats.users);
      const pct = Math.min(100, users);
      const conv = Math.round(G.getConversion(state) * 100);
      App.els.goalNote.innerHTML = '' +
        '<span class="note-pin" aria-hidden="true">📌</span>' +
        '<p class="note-kicker">THE ONLY DASHBOARD THAT MATTERS</p>' +
        '<div class="note-big">' + users + '<small>/100 users</small></div>' +
        '<div class="note-progress"><span style="width:' + pct + '%"></span></div>' +
        '<ul class="note-list">' +
          '<li><span>📡</span> ' + Math.round(state.stats.reach) + ' people reached</li>' +
          '<li><span>🎯</span> ' + conv + '% conversion</li>' +
          '<li><span>📥</span> ' + state.feedback.length + ' open feedback</li>' +
        '</ul>' +
        '<p class="note-foot">Revenue: $0. Valuation: vibes. Runway: this sentence.</p>' +
        '<button class="note-btn" data-app="feedback" type="button">CHECK FEEDBACK →</button>';
    }
  }

  function renderTaskbar() {
    if (!App.els.taskbarTabs) return;
    if (!App.state || !App.ui.openApp) {
      App.els.taskbarTabs.innerHTML = '<span class="taskbar-hint">TIP: OPEN A TOOL. SPEND A DAY.</span>';
      return;
    }
    const app = G.getApp(App.state, App.ui.openApp);
    if (!app) {
      App.els.taskbarTabs.innerHTML = '';
      return;
    }
    App.els.taskbarTabs.innerHTML = '<button class="taskbar-tab active" data-app="' + app.id + '" type="button"><span>' + (app.icon === '</>' ? '&lt;/&gt;' : app.icon) + '</span> ' + app.label + '</button>';
  }

  function renderWindow() {
    if (!App.els.windowLayer) return;
    if (!App.state || !App.ui.openApp) {
      App.els.windowLayer.innerHTML = '';
      return;
    }
    const app = G.getApp(App.state, App.ui.openApp);
    if (!app) {
      App.ui.openApp = null;
      App.els.windowLayer.innerHTML = '';
      return;
    }
    let body = '';
    if (app.type === 'actions') body = renderActionsApp(app);
    else if (app.type === 'promo') body = renderPromoApp(app);
    else if (app.type === 'feedback') body = renderFeedbackApp(app);
    else if (app.type === 'analytics') body = renderAnalyticsApp(app);
    else if (app.type === 'help') body = renderHelpApp(app);

    App.els.windowLayer.innerHTML = '' +
      '<div class="app-window" style="--app-color:' + app.color + '" role="region" aria-label="' + esc(app.label) + ' app">' +
        '<div class="window-titlebar">' +
          '<div class="traffic" aria-hidden="true"><span class="t-red"></span><span class="t-yellow"></span><span class="t-green"></span></div>' +
          '<div class="window-title"><span class="title-icon">' + (app.icon === '</>' ? '&lt;/&gt;' : app.icon) + '</span> ' + app.label + '.EXE</div>' +
          '<button class="window-close" data-close-app type="button" aria-label="Close window">×</button>' +
        '</div>' +
        '<div class="window-body">' + body + '</div>' +
      '</div>';
    const closeButton = App.els.windowLayer.querySelector('.window-close');
    if (closeButton) closeButton.focus({ preventScroll: true });
  }

  /* ---------------- app content ---------------- */

  function renderActionsApp(app) {
    const state = App.state;
    const actions = app.actions.map(function (id) { return G.getAction(state, id); }).filter(Boolean);
    return '' +
      '<header class="app-hero">' +
        '<div class="app-hero-icon" style="--app-color:' + app.color + '">' + (app.icon === '</>' ? '&lt;/&gt;' : app.icon) + '</div>' +
        '<div class="app-hero-copy">' +
          '<p class="app-kicker">' + esc(app.label) + ' / ' + esc(state.track === 'job' ? 'CAREER SIMULATION' : 'FOUNDER SIMULATION') + '</p>' +
          '<h2>' + esc(app.tagline) + '</h2>' +
          '<p class="app-hero-note">Every move costs days. There are no free moves. There is free coffee, but it is decaf.</p>' +
        '</div>' +
        '<div class="app-hero-meta"><b>' + state.daysLeft + '</b><span>DAYS LEFT</span></div>' +
      '</header>' +
      '<div class="action-grid">' + actions.map(renderActionCard).join('') + '</div>' +
      '<p class="app-footer-note"><span>ⓘ</span> Dotted words have definitions. The <button class="inline-link" data-app="help" type="button">survival guide</button> has the rest.</p>';
  }

  function effectChips(action) {
    const state = App.state;
    const chips = [];
    const effects = action.effects || {};
    Object.keys(effects).forEach(function (key) {
      if (key === 'landingBoost') {
        chips.push({ text: '+' + Math.round(effects[key] * 100) + '% CONVERSION', good: true });
        return;
      }
      if (key === 'passiveReach') {
        chips.push({ text: '+' + effects[key] + ' REACH/DAY', good: true });
        return;
      }
      const meta = EFFECT_META[key];
      if (!meta) return;
      chips.push({
        text: (effects[key] > 0 ? '+' : '') + effects[key] + ' ' + meta.label,
        good: effects[key] > 0
      });
    });
    if (action.audience) {
      const gain = G.getAudienceGain(state, action);
      chips.push({ text: '+' + gain.reach + ' REACH', good: true });
      chips.push({ text: '≈ ' + gain.users + ' USERS', good: gain.users > 0 });
    }
    return chips;
  }

  function renderActionCard(action) {
    const state = App.state;
    const validation = G.canPerform(state, action.id);
    const uses = G.getActionUses(state, action.id);
    const maxed = Boolean(action.maxUses && uses >= action.maxUses);
    const chips = effectChips(action);
    const usesLabel = action.maxUses
      ? (action.maxUses === 1 ? 'ONE SHOT' : (action.maxUses - uses) + ' USES LEFT')
      : 'REPEATABLE';
    return '' +
      '<article class="action-card' + (!validation.ok ? ' disabled' : '') + '">' +
        '<div class="action-top">' +
          '<span class="action-icon" aria-hidden="true">' + action.icon + '</span>' +
          '<span class="action-source">' + esc(action.source) + '</span>' +
          '<span class="action-uses">' + usesLabel + '</span>' +
          '<span class="action-cost">' + action.cost + ' DAY' + (action.cost === 1 ? '' : 'S') + '</span>' +
        '</div>' +
        '<h3>' + esc(action.title) + '</h3>' +
        '<p class="action-plain"><span>PLAIN ENGLISH</span> ' + esc(action.plain) + '</p>' +
        '<div class="effect-chips">' + chips.map(function (chip) {
          return '<span class="effect-chip ' + (chip.good ? 'good' : 'bad') + '">' + chip.text + '</span>';
        }).join('') + '</div>' +
        (action.risk ? '<p class="action-risk"><span>RISK</span> ' + esc(action.risk) + '</p>' : '') +
        '<div class="action-bottom">' +
          '<span class="action-reason">' + (validation.ok ? 'Costs ' + plural(action.cost, 'day') + '. No refunds.' : esc(validation.reason)) + '</span>' +
          '<button class="btn btn-action" data-action="' + action.id + '" type="button"' + (validation.ok ? '' : ' disabled') + '>' +
            (maxed ? 'USED UP' : 'DO IT <span>→</span>') +
          '</button>' +
        '</div>' +
      '</article>';
  }

  function renderPromoApp(app) {
    const state = App.state;
    const promo = G.getPromotionStatus(state);
    const criteria = promo.criteria.map(function (c) {
      const pct = Math.min(100, (c.value / c.goal) * 100);
      return '' +
        '<div class="criteria-card ' + (c.met ? 'met' : '') + '">' +
          '<div class="criteria-head"><span>' + c.icon + ' ' + c.label + '</span><b>' + c.value + '<small>/' + c.goal + '</small></b></div>' +
          '<div class="criteria-bar"><span style="width:' + pct + '%"></span></div>' +
          '<p>' + (c.met ? 'Requirement met. Do not touch it.' : c.gap + ' more needed. The committee is pretending not to look.') + '</p>' +
        '</div>';
    }).join('');
    const managerNote = getManagerNote(state);
    return '' +
      '<header class="app-hero promo-hero">' +
        '<div class="app-hero-icon" style="--app-color:' + app.color + '">📈</div>' +
        '<div class="app-hero-copy">' +
          '<p class="app-kicker">PROMO / INTERNAL USE ONLY</p>' +
          '<h2>Your promotion packet, formatted into a personality.</h2>' +
          '<p class="app-hero-note">The committee will review these four numbers. They will not review your feelings.</p>' +
        '</div>' +
        '<div class="app-hero-meta"><b>' + promo.metCount + '/' + promo.total + '</b><span>REQUIREMENTS</span></div>' +
      '</header>' +
      '<div class="promo-layout">' +
        '<div class="criteria-grid">' + criteria + '</div>' +
        '<aside class="manager-card">' +
          '<p class="manager-kicker">NOTE FROM YOUR MANAGER</p>' +
          '<blockquote>“' + esc(managerNote) + '”</blockquote>' +
          '<p class="manager-sign">— A person with 14 direct reports</p>' +
          '<div class="manager-rule"></div>' +
          '<p class="manager-small">Visibility decays <b>1 per day</b>. The promo cycle does not care about your sprint velocity.</p>' +
        '</aside>' +
      '</div>' +
      '<div class="submit-zone">' +
        '<div><h3>' + (promo.ready ? 'The packet is ready.' : 'The packet is not ready.') + '</h3>' +
        '<p>' + (promo.ready ? 'Submit it now, or keep working and risk the committee discovering a new requirement.' : 'You cannot submit a vibe. You can only submit numbers with a cover letter.') + '</p></div>' +
        '<button class="btn ' + (promo.ready ? 'btn-job' : 'btn-disabled') + '" data-submit-promo type="button"' + (promo.ready ? '' : ' disabled') + '>' + (promo.ready ? 'SUBMIT THE PACKET' : 'NOT READY YET') + '</button>' +
      '</div>' +
      '<div class="recent-log">' + renderLog(6) + '</div>';
  }

  function getManagerNote(state) {
    const s = state.stats;
    if (s.visibility < 30) return 'I never see you online. You are online. This is a visibility problem, not a presence problem.';
    if (s.impact < 35) return 'What did you ship this month? No, a meeting doesn’t count. No, the doc about the meeting doesn’t count either.';
    if (s.process < 30) return 'The team loves your work. The process does not know it exists. Can you put it in a ticket?';
    if (s.reputation < 40) return 'People are saying you’re “hard to reach.” You are extremely reachable. You are in 11 channels.';
    if (s.visibility > 80 && s.impact < 50) return 'You are extremely visible. The committee would love one example of what you actually shipped.';
    if (s.impact > 65 && s.visibility < 45) return 'Your work is strong. Unfortunately, the promotion process is a marketing channel and you have not opted in.';
    return 'Strong work. Keep doing that. Also do more of the other thing. And document both.';
  }

  function renderFeedbackApp(app) {
    const state = App.state;
    const items = state.feedback.slice().sort(function (a, b) { return a.createdDay - b.createdDay; });
    const cards = items.length ? items.map(function (item) {
      const age = Math.max(0, state.day - item.createdDay);
      const enoughDays = state.daysLeft >= item.effort;
      const effectChipsHtml = Object.keys(item.effects || {}).map(function (key) {
        const meta = EFFECT_META[key];
        if (!meta) return '';
        const amount = item.effects[key];
        return '<span class="effect-chip ' + (amount > 0 ? 'good' : 'bad') + '">' + (amount > 0 ? '+' : '') + amount + ' ' + meta.label + '</span>';
      }).join('');
      return '' +
        '<article class="feedback-card ' + (age >= 5 ? 'aging' : '') + '">' +
          '<div class="feedback-top">' +
            '<span class="feedback-icon" aria-hidden="true">' + item.icon + '</span>' +
            '<span class="feedback-type">' + esc(item.type.toUpperCase()) + '</span>' +
            (age >= 5 ? '<span class="aging-badge">AGING · ' + age + ' DAYS</span>' : '<span class="aging-badge quiet">' + age + ' DAY' + (age === 1 ? '' : 'S') + ' OLD</span>') +
          '</div>' +
          '<h3>' + esc(item.title) + '</h3>' +
          '<p class="feedback-quote">' + esc(item.desc) + '</p>' +
          '<div class="promise-box">' +
            '<span class="promise-number">' + item.promised + '</span>' +
            '<span>people say they’d use this.<br><b>Promised ≠ active.</b></span>' +
          '</div>' +
          '<div class="effect-chips">' + effectChipsHtml + '<span class="effect-chip">+' + item.effort + ' DAY' + (item.effort === 1 ? '' : 'S') + ' BUILD</span></div>' +
          '<div class="feedback-bottom">' +
            '<span class="feedback-effort">Effort: ' + plural(item.effort, 'day') + '.</span>' +
            '<button class="btn btn-action" data-feedback-build="' + item.uid + '" type="button"' + (enoughDays ? '' : ' disabled') + '>' +
              (enoughDays ? 'BUILD IT <span>→</span>' : 'NOT ENOUGH DAYS') +
            '</button>' +
          '</div>' +
        '</article>';
    }).join('') : '<div class="empty-state"><span>🦗</span><h3>No feedback yet.</h3><p>This is either product-market fit or nobody has seen the product. Get 25 people into your audience and the feature requests will start. That is the entire mystery.</p><button class="btn btn-paper" data-app="distribution" type="button">GO FIND PEOPLE</button></div>';

    return '' +
      '<header class="app-hero">' +
        '<div class="app-hero-icon" style="--app-color:' + app.color + '">!</div>' +
        '<div class="app-hero-copy">' +
          '<p class="app-kicker">FEEDBACK / DEMAND, ALLEGEDLY</p>' +
          '<h2>People telling you what they want. Some of them are telling the truth.</h2>' +
          '<p class="app-hero-note">Build a request to improve the product and maybe convert the people who promised to use it. Maybe.</p>' +
        '</div>' +
        '<div class="app-hero-meta"><b>' + state.feedback.length + '</b><span>OPEN REQUESTS</span></div>' +
      '</header>' +
      '<div class="feedback-grid">' + cards + '</div>' +
      '<p class="app-footer-note"><span>ⓘ</span> Promised usage is not a metric. It is a feeling with a number attached.</p>';
  }

  function renderAnalyticsApp(app) {
    const state = App.state;
    const track = G.getTrack(state);
    const users = Math.round(state.stats.users);
    const conv = Math.round(G.getConversion(state) * 100);
    const feedbackResolved = state.log.filter(function (entry) { return entry.type === 'feedback-built'; }).length;
    const chart = renderUserChart(state);
    return '' +
      '<header class="app-hero">' +
        '<div class="app-hero-icon" style="--app-color:' + app.color + '">▥</div>' +
        '<div class="app-hero-copy">' +
          '<p class="app-kicker">STATS / NUMBERS WITH FEELINGS</p>' +
          '<h2>Active users, and other things you refresh at 2 a.m.</h2>' +
          '<p class="app-hero-note">The dashboard is real. The confidence is a temporary side effect.</p>' +
        '</div>' +
        '<div class="app-hero-meta"><b>' + users + '</b><span>ACTIVE USERS</span></div>' +
      '</header>' +
      '<div class="analytics-grid">' +
        '<section class="chart-card">' +
          '<div class="chart-head"><div><p class="chart-kicker">ACTIVE USERS OVER TIME</p><h3>' + users + ' <small>/ 100</small></h3></div><span class="chart-goal">GOAL: 100</span></div>' +
          chart +
          '<p class="chart-note">The line goes up because you did things. It goes down because users are people.</p>' +
        '</section>' +
        '<aside class="stat-stack">' +
          '<div class="mini-stat"><span>CONVERSION</span><b>' + conv + '%</b><p>of reached people become users</p></div>' +
          '<div class="mini-stat"><span>FEEDBACK SHIPPED</span><b>' + feedbackResolved + '</b><p>promises converted into features</p></div>' +
          '<div class="mini-stat"><span>REVENUE</span><b>$0</b><p>pre-revenue is a lifestyle</p></div>' +
          '<div class="mini-stat"><span>DAYS LEFT</span><b>' + state.daysLeft + '</b><p>the only finite resource</p></div>' +
        '</aside>' +
      '</div>' +
      '<div class="analytics-bottom">' +
        '<div class="recent-log"><h3 class="section-mini">RECENT ACTIVITY</h3>' + renderLog(8) + '</div>' +
        '<aside class="runway-card"><span>RUNWAY</span><p>This is not financial advice. This is barely financial.</p><b>30 days of vibes</b><button class="btn btn-paper btn-small" data-app="feedback" type="button">CHECK FEEDBACK</button></aside>' +
      '</div>';
  }

  function renderUserChart(state) {
    const history = state.history || [];
    const width = 640;
    const height = 230;
    const padX = 34;
    const padY = 22;
    const max = 100;
    const points = history.length ? history : [{ day: 1, stats: state.stats }];
    const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
    const coords = points.map(function (point, index) {
      const value = Math.min(max, Math.max(0, point.stats.users || 0));
      const x = padX + index * stepX;
      const y = height - padY - (value / max) * (height - padY * 2);
      return { x: x, y: y, value: value };
    });
    const line = coords.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    const area = padX + ',' + (height - padY) + ' ' + line + ' ' + coords[coords.length - 1].x.toFixed(1) + ',' + (height - padY);
    const dots = coords.map(function (p) {
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.2" fill="#ff6b35" stroke="#171411" stroke-width="1.5"></circle>';
    }).join('');
    return '' +
      '<div class="chart-wrap">' +
        '<svg class="user-chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Active users over time, currently ' + Math.round(state.stats.users) + ' of 100">' +
          '<defs><pattern id="chartGrid" width="40" height="38" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 38" fill="none" stroke="#d8d0bf" stroke-width="1"/></pattern></defs>' +
          '<rect x="0" y="0" width="' + width + '" height="' + height + '" fill="url(#chartGrid)" opacity=".7"></rect>' +
          '<line x1="' + padX + '" y1="' + (height - padY) + '" x2="' + (width - padX) + '" y2="' + (height - padY) + '" stroke="#171411" stroke-width="2"></line>' +
          '<line x1="' + padX + '" y1="' + padY + '" x2="' + (width - padX) + '" y2="' + padY + '" stroke="#ff6b35" stroke-width="1.5" stroke-dasharray="6 5"></line>' +
          '<text x="' + (width - padX) + '" y="' + (padY - 6) + '" text-anchor="end" class="chart-label">100 USERS</text>' +
          '<polygon points="' + area + '" fill="#ff6b35" opacity=".12"></polygon>' +
          '<polyline points="' + line + '" fill="none" stroke="#171411" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"></polyline>' +
          dots +
          '<text x="' + padX + '" y="' + (height - 5) + '" class="chart-label">DAY 1</text>' +
          '<text x="' + (width - padX) + '" y="' + (height - 5) + '" text-anchor="end" class="chart-label">DAY ' + Math.min(30, state.day) + '</text>' +
        '</svg>' +
      '</div>';
  }

  function renderLog(limit) {
    if (!App.state || !App.state.log.length) {
      return '<div class="log-empty">Nothing has happened yet. This is the only moment of peace.</div>';
    }
    return '<div class="log-list">' + App.state.log.slice(0, limit).map(function (entry) {
      const deltaHtml = entry.deltas ? Object.keys(entry.deltas).map(function (key) {
        const meta = EFFECT_META[key];
        if (!meta) return '';
        return '<span class="log-delta ' + (entry.deltas[key] > 0 ? 'up' : 'down') + '">' + (entry.deltas[key] > 0 ? '+' : '') + entry.deltas[key] + ' ' + meta.short + '</span>';
      }).join('') : '';
      return '' +
        '<div class="log-entry">' +
          '<span class="log-icon">' + (entry.icon || '•') + '</span>' +
          '<div><p><b>DAY ' + (entry.day || 1) + '</b> · ' + esc(entry.title || 'Something happened') + '</p><span>' + esc(entry.text || '') + '</span></div>' +
          (deltaHtml ? '<div class="log-deltas">' + deltaHtml + '</div>' : '') +
        '</div>';
    }).join('') + '</div>';
  }

  function renderHelpApp(app) {
    const state = App.state;
    const track = G.getTrack(state);
    const glossary = GLOSSARY.map(function (item) {
      return '<div class="glossary-item"><dt>' + esc(item[0]) + '</dt><dd>' + esc(item[1]) + '</dd></div>';
    }).join('');
    const trackRules = state.track === 'job'
      ? [
          ['👀', 'Visibility decays 1 every day.', 'If you disappear into code for too long, people forget you. This is not a bug. It is a performance review.'],
          ['🗣️', 'Four communication/process moves in a row makes you “a meeting person.”', 'You lose a little impact and reputation. Alternate with actual work.'],
          ['🫥', 'Four code moves in a row makes you invisible.', 'Your manager asks where you have been. You were online. It does not matter.'],
          ['📈', 'Promotion needs all four metrics.', 'You can submit the packet from the PROMO app as soon as every requirement is met. Or wait until day 30 and let fate decide.']
        ]
      : [
          ['📥', 'Feedback is not demand.', 'People promise to use features that do not exist. When you build them, only some show up. Some promises are pure vaporware.'],
          ['⏳', 'Ignored feedback ages badly.', 'After six days, trust drops. The product can still be good. The relationship gets worse.'],
          ['📣', 'Channels fatigue.', 'Repeat the same marketing move and the audience shrinks. Distribution channels have one-shot limits.'],
          ['🧱', 'Product affects everything.', 'Better product improves conversion and reduces churn. Marketing without product is just a spike with a hangover.']
        ];
    const rules = trackRules.map(function (rule) {
      return '<div class="rule-card"><span>' + rule[0] + '</span><div><h4>' + esc(rule[1]) + '</h4><p>' + esc(rule[2]) + '</p></div></div>';
    }).join('');
    return '' +
      '<header class="app-hero">' +
        '<div class="app-hero-icon" style="--app-color:' + app.color + '">?</div>' +
        '<div class="app-hero-copy">' +
          '<p class="app-kicker">SURVIVAL GUIDE / NO CODING REQUIRED</p>' +
          '<h2>How to play, what the jargon means, and why everyone is like this.</h2>' +
          '<p class="app-hero-note">You do not need to be a developer to play. You only need to have been in a meeting.</p>' +
        '</div>' +
        '<div class="app-hero-meta"><b>30</b><span>DAYS. NO REFUNDS.</span></div>' +
      '</header>' +
      '<div class="help-layout">' +
        '<section class="help-main">' +
          '<div class="help-block">' +
            '<h3>THE RULES</h3>' +
            '<div class="rule-grid">' +
              '<div class="rule-card"><span>1</span><div><h4>Pick one move per turn.</h4><p>Open a tool, choose an action. Some actions cost two or three days. The clock advances immediately.</p></div></div>' +
              '<div class="rule-card"><span>⏳</span><div><h4>Time is the only currency.</h4><p>You cannot earn more days. You can only spend them slightly better than last time.</p></div></div>' +
              '<div class="rule-card"><span>📉</span><div><h4>Metrics move without you.</h4><p>Visibility decays. Users churn. Feedback ages. The simulation is not waiting for your approval.</p></div></div>' +
              '<div class="rule-card"><span>🎯</span><div><h4>Your goal: ' + esc(track.goalLabel) + '.</h4><p>Reach it before the 30 days are gone. The end screen will be honest about what happened.</p></div></div>' +
            '</div>' +
          '</div>' +
          '<div class="help-block">' +
            '<h3>THE ADVERSARIAL PART</h3>' +
            '<div class="rule-grid">' + rules + '</div>' +
          '</div>' +
          '<div class="help-block">' +
            '<h3>NERD TRANSLATOR</h3>' +
            '<p class="help-intro">Dotted words and app jargon, translated for people who have never opened a pull request. Developers: yes, this is what it feels like.</p>' +
            '<dl class="glossary">' + glossary + '</dl>' +
          '</div>' +
        '</section>' +
        '<aside class="help-side">' +
          '<div class="settings-card">' +
            '<h3>SETTINGS</h3>' +
            '<button class="setting-row" data-util="sound" type="button"><span>Sound effects</span><b>' + (App.prefs.muted ? 'OFF' : 'ON') + '</b></button>' +
            '<button class="setting-row" data-util="explain" type="button"><span>Plain-English mode</span><b>' + (App.prefs.explain ? 'ON' : 'OFF') + '</b></button>' +
            '<button class="setting-row" data-util="install" type="button" data-install-in-help><span>Install app</span><b>↗</b></button>' +
            '<button class="setting-row" data-util="restart" type="button"><span>Restart this run</span><b>↻</b></button>' +
            '<button class="setting-row" data-util="title" type="button"><span>Back to title</span><b>→</b></button>' +
          '</div>' +
          '<details class="hint-panel">' +
            '<summary><span class="tip-hand" aria-hidden="true">☞</span> Need a hint?</summary>' +
            '<div class="tip-card">' +
              '<h3>THE ONE WEIRD TRICK</h3>' +
              '<p>Alternate between doing the work, telling people about the work, and writing down that the work happened. In both tracks, this is somehow the whole job.</p>' +
            '</div>' +
          '</details>' +
          '<div class="save-card"><span>💾</span><p>This game autosaves locally. Your browser is now a witness.</p></div>' +
        '</aside>' +
      '</div>';
  }

  /* ---------------- actions ---------------- */

  function openApp(appId) {
    if (!App.state || !G.getApp(App.state, appId)) return;
    App.ui.openApp = appId;
    Sound.open();
    renderGame();
    const layer = App.els.windowLayer;
    if (layer) {
      layer.scrollTop = 0;
      const win = layer.querySelector('.app-window');
      if (win) win.classList.add('just-opened');
    }
  }

  function closeApp() {
    App.ui.openApp = null;
    renderGame();
  }

  function doAction(actionId) {
    if (!App.state || App.ui.modalOpen) return;
    const response = G.performAction(App.state, actionId);
    if (!response.ok) {
      Sound.error();
      toast(response.reason, 'error');
      return;
    }
    App.ui.flashDeltas = response.result.deltas;
    persist();
    renderGame();
    showResultModal(response.result);
  }

  function doBuildFeedback(uid) {
    if (!App.state || App.ui.modalOpen) return;
    const response = G.buildFeedback(App.state, uid);
    if (!response.ok) {
      Sound.error();
      toast(response.reason, 'error');
      return;
    }
    App.ui.flashDeltas = response.result.deltas;
    persist();
    renderGame();
    showResultModal(response.result);
  }

  function doSubmitPromotion() {
    if (!App.state || App.ui.modalOpen) return;
    const response = G.submitPromotion(App.state);
    if (!response.ok) {
      Sound.error();
      toast(response.reason, 'error');
      return;
    }
    persist();
    showResultModal(response.result);
  }

  /* ---------------- modals ---------------- */

  function showModal(inner, options) {
    const opts = options || {};
    App.ui.lastFocused = document.activeElement;
    App.ui.modalDismissible = opts.dismissible !== false;
    App.ui.modalOnClose = opts.onClose || null;
    App.ui.modalOpen = true;
    App.els.modalRoot.innerHTML = '<div class="modal-backdrop" data-modal-backdrop><div class="modal ' + (opts.className || '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.label || 'Dialog') + '">' + inner + '</div></div>';
    document.body.classList.add('modal-open');
    const focusTarget = App.els.modalRoot.querySelector('[data-autofocus], button:not([disabled])');
    if (focusTarget) {
      window.setTimeout(function () { focusTarget.focus({ preventScroll: true }); }, 30);
    }
    const backdrop = App.els.modalRoot.querySelector('[data-modal-backdrop]');
    if (backdrop) {
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop && App.ui.modalDismissible) closeModal();
      });
    }
    App.els.modalRoot.querySelectorAll('[data-modal-close]').forEach(function (button) {
      button.addEventListener('click', closeModal);
    });
  }

  function closeModal() {
    if (!App.ui.modalOpen) return;
    const onClose = App.ui.modalOnClose;
    App.ui.modalOpen = false;
    App.ui.modalOnClose = null;
    App.els.modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    if (App.ui.lastFocused && typeof App.ui.lastFocused.focus === 'function') {
      try { App.ui.lastFocused.focus({ preventScroll: true }); } catch (error) { /* focus is a suggestion */ }
    }
    App.ui.lastFocused = null;
    if (onClose) onClose();
  }

  function showIntroModal() {
    const state = App.state;
    if (!state) return;
    const track = G.getTrack(state);
    const trackRules = state.track === 'job'
      ? 'You are measured on impact, visibility, process, and reputation. Visibility decays every day. Four communication moves in a row makes you a meeting person. Four coding moves in a row makes you invisible.'
      : 'You are measured on active users, audience, product, and trust. Marketing brings people in. Product makes them stay. Feedback is a promise, not a conversion rate.';
    showModal(
      '<div class="intro-modal">' +
        '<div class="intro-top"><span class="intro-badge">' + track.icon + ' ' + track.name + '</span><span class="intro-day">DAY 01 / 30</span></div>' +
        '<h2>CLOCK IN.</h2>' +
        '<p class="intro-lede">' + (state.track === 'job'
          ? 'You have 30 days to get promoted at a company that has four internal chat apps and one working printer. The printer is not for you.'
          : 'You have 30 days to get 100 active users for a product that currently has a landing page and a dream. The dream has no revenue model.') + '</p>' +
        '<div class="intro-grid">' +
          '<div><b>1</b><span>Pick one move per turn.</span></div>' +
          '<div><b>⏳</b><span>Every move costs days. Some cost more.</span></div>' +
          '<div><b>📉</b><span>Metrics move on their own. Usually down.</span></div>' +
        '</div>' +
        '<p class="intro-rule">' + esc(trackRules) + '</p>' +
        '<p class="intro-plain"><b>No coding required.</b> The code is fake. The meetings are real. Dotted words have definitions, and the <b>GUIDE</b> app translates everything.</p>' +
        '<button class="btn btn-ink intro-btn" data-modal-close type="button" data-autofocus>CLOCK IN →</button>' +
      '</div>',
      { className: 'intro', label: 'How to play', dismissible: false }
    );
    Sound.open();
  }

  function showResultModal(result) {
    const deltas = Object.keys(result.deltas || {}).map(function (key) {
      const meta = EFFECT_META[key];
      if (!meta) return '';
      const delta = result.deltas[key];
      return '<span class="result-delta ' + (delta > 0 ? 'up' : 'down') + '">' + meta.icon + ' ' + (delta > 0 ? '+' : '') + delta + ' ' + meta.label + '</span>';
    }).join('');
    const notes = (result.notes || []).map(function (note) {
      return '' +
        '<div class="result-note">' +
          '<span class="result-note-icon">' + (note.icon || '•') + '</span>' +
          '<div><h4>' + esc(note.title || 'Something happened') + '</h4><p>' + esc(note.text || '') + '</p></div>' +
        '</div>';
    }).join('');
    const dayChanged = typeof result.dayStart === 'number' && typeof result.dayEnd === 'number' && result.dayEnd !== result.dayStart;
    const hasDay = typeof result.dayStart === 'number' && typeof result.dayEnd === 'number';
    const timeBox = hasDay
      ? '<div class="result-timebox' + (dayChanged ? ' passed' : '') + '">' +
          '<span class="result-timebox-icon" aria-hidden="true">⏳</span>' +
          '<div class="result-timebox-copy">' +
            '<span class="result-timebox-kicker">' + (dayChanged ? 'TIME PASSED' : 'NO TIME PASSED') + '</span>' +
            '<b>DAY ' + result.dayStart + (dayChanged ? ' → DAY ' + result.dayEnd : '') + '</b>' +
            '<em>' + plural(result.daysSpent || 0, 'day') + ' spent · ' + result.daysLeft + ' day' + (result.daysLeft === 1 ? '' : 's') + ' left</em>' +
          '</div>' +
        '</div>'
      : '';
    const ended = result.ended;
    const outcomeClass = ended ? (result.status === 'won' ? 'result-win' : 'result-lose') : '';
    const buttonLabel = ended ? 'SEE THE VERDICT →' : 'BACK TO WORK →';
    const feedbackLine = result.feedback
      ? '<div class="result-promise"><span>' + result.feedback.promised + ' promised</span><b>' + result.feedback.actual + ' showed up</b></div>'
      : '';
    const description = result.description
      ? '<p class="result-description">' + esc(result.description) + '</p>'
      : '';
    showModal(
      '<div class="result-modal ' + outcomeClass + '">' +
        '<div class="result-top">' +
          '<span class="result-source">' + esc(result.source || 'YOUR MOVE') + '</span>' +
          (ended ? '<span class="result-days">' + (result.status === 'won' ? 'OBJECTIVE COMPLETE' : 'SIMULATION OVER') + '</span>' : '') +
        '</div>' +
        timeBox +
        '<div class="result-title-row">' +
          '<span class="result-icon">' + (result.icon || '•') + '</span>' +
          '<div><p class="result-kicker">' + (ended ? (result.status === 'won' ? 'OBJECTIVE COMPLETE' : 'SIMULATION OVER') : 'WHAT HAPPENED') + '</p><h2>' + esc(result.title) + '</h2></div>' +
        '</div>' +
        '<div class="result-narrative">' + description + (result.narrative || []).map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('') + '</div>' +
        feedbackLine +
        (deltas ? '<div class="result-deltas">' + deltas + '</div>' : '<p class="result-no-change">Nothing changed. This is also a result.</p>') +
        (notes ? '<div class="result-notes">' + notes + '</div>' : '') +
        '<button class="btn btn-ink result-btn" data-result-continue type="button" data-autofocus>' + buttonLabel + '</button>' +
      '</div>',
      { className: 'result', label: 'Action result', dismissible: false }
    );

    const continueButton = App.els.modalRoot.querySelector('[data-result-continue]');
    if (continueButton) {
      continueButton.addEventListener('click', function () {
        closeModal();
        if (ended) {
          showEndScreen();
        } else {
          renderGame();
          pulseDayStrip();
        }
      });
    }
    if (ended) {
      if (result.status === 'won') Sound.success();
      else Sound.fail();
    } else {
      Sound.action();
    }
  }

  function showConfirm(title, body, confirmLabel, onConfirm, danger) {
    showModal(
      '<div class="confirm-modal">' +
        '<p class="confirm-kicker">HOLD ON</p>' +
        '<h2>' + esc(title) + '</h2>' +
        '<p>' + esc(body) + '</p>' +
        '<div class="confirm-actions">' +
          '<button class="btn btn-paper" data-confirm-cancel type="button" data-autofocus>NEVER MIND</button>' +
          '<button class="btn ' + (danger ? 'btn-danger' : 'btn-ink') + '" data-confirm-ok type="button">' + esc(confirmLabel) + '</button>' +
        '</div>' +
      '</div>',
      { className: 'confirm', label: title, dismissible: true }
    );
    App.els.modalRoot.querySelector('[data-confirm-cancel]').addEventListener('click', closeModal);
    App.els.modalRoot.querySelector('[data-confirm-ok]').addEventListener('click', function () {
      closeModal();
      onConfirm();
    });
  }

  /* ---------------- end screen ---------------- */

  function showEndScreen() {
    const state = App.state;
    if (!state) return;
    const track = G.getTrack(state);
    const won = state.status === 'won';
    const score = G.getScore(state);
    const best = getBest();
    const isNewBest = setBest(state.track, score);
    const bestScore = Math.max(best[state.track] || 0, score);
    const grade = getGrade(state, won);
    const title = won
      ? (state.track === 'job' ? 'PROMOTED' : '100 ACTIVE USERS')
      : (state.track === 'job' ? 'PROMOTION DENIED' : 'NOT ENOUGH USERS');
    const sub = won
      ? (state.track === 'job'
          ? 'You are now Senior Staff Engineer of Appearing Busy. The title is real. The raise is “being discussed.”'
          : 'You have product-market something. Revenue remains theoretical. Your mom has stopped asking when you’ll get a real job.')
      : (state.track === 'job'
          ? 'The committee loved your work. They just didn’t know it was yours. Better luck next performance cycle.'
          : 'Your runway is vibes and a supportive parent. The product was fine. The distribution was not.');
    const review = G.getReviewLines(state).map(function (line) { return '<p>' + esc(line) + '</p>'; }).join('');
    const metrics = track.metrics.map(function (metric) {
      const value = Math.round(state.stats[metric.key]);
      const pct = Math.min(100, (value / metric.max) * 100);
      const met = metric.goal ? value >= metric.goal : null;
      return '' +
        '<div class="end-metric">' +
          '<div class="end-metric-head"><span>' + metric.icon + ' ' + metric.label + '</span><b>' + value + (metric.goal ? '<small>/' + metric.goal + '</small>' : '') + '</b></div>' +
          '<div class="end-bar"><span style="width:' + pct + '%"></span></div>' +
          '<p>' + (met === true ? 'GOAL HIT' : met === false ? (metric.goal - value) + ' SHORT' : 'NO GOAL. JUST VIBES.') + '</p>' +
        '</div>';
    }).join('');
    const extra = state.track === 'startup'
      ? '<div class="end-extra"><span>FEEDBACK SHIPPED</span><b>' + state.log.filter(function (l) { return l.type === 'feedback-built'; }).length + '</b><span>PROMISES LEFT OPEN</span><b>' + state.feedback.length + '</b></div>'
      : '<div class="end-extra"><span>DAYS TO SPARE</span><b>' + state.daysLeft + '</b><span>MEETINGS SURVIVED</span><b>' + (state.actionCounts.job_meeting || 0) + '</b></div>';

    App.els.end.classList.toggle('win', won);
    App.els.end.classList.toggle('lose', !won);
    $('#endSticker').textContent = won ? (state.track === 'job' ? 'PROMOTION APPROVED' : 'PRODUCT-MARKET SOMETHING') : 'THE COMMITTEE HAS DECIDED';
    $('#endKicker').textContent = state.track === 'job' ? '30 days later · performance review' : '30 days later · postmortem';
    $('#endTitle').textContent = title;
    $('#endSub').textContent = sub;
    $('#endGrade').textContent = grade;
    $('#endGrid').innerHTML = metrics + extra;
    $('#endReview').innerHTML = '<p class="end-review-kicker">THE HONEST REVIEW</p>' + review + '<p class="end-score">SCORE: <b>' + score + '</b>' + (isNewBest ? ' · NEW PERSONAL BEST' : '') + '</p>';
    $('#endBest').textContent = 'PERSONAL BEST: ' + bestScore + ' · ' + track.name;
    $('#otherTrackBtn').textContent = state.track === 'job' ? 'TRY THE STARTUP' : 'TRY THE JOB';
    $('#endBest').classList.toggle('new-best', isNewBest);
    buildConfetti(won);
    showScreen('end');
    if (won) Sound.success();
    else Sound.fail();
    eraseSave(true);
  }

  function getGrade(state, won) {
    if (!won) {
      if (state.track === 'job') {
        const promo = G.getPromotionStatus(state);
        return promo.metCount >= 3 ? 'C' : 'D';
      }
      return state.stats.users >= 70 ? 'C' : 'D';
    }
    if (state.track === 'job') {
      if (state.daysLeft >= 8) return 'S';
      if (state.daysLeft >= 4) return 'A';
      return 'B';
    }
    if (state.stats.users >= 150) return 'S';
    if (state.stats.users >= 120) return 'A';
    return 'B';
  }

  function buildConfetti(won) {
    const holder = $('#confetti');
    if (!holder) return;
    holder.innerHTML = '';
    if (!won) return;
    const colors = ['#d7ff3f', '#ff6b35', '#6b8cff', '#ff8ab3', '#ffd84d', '#4ecdc4'];
    for (let i = 0; i < 70; i += 1) {
      const piece = document.createElement('i');
      piece.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
      piece.style.setProperty('--delay', (Math.random() * 1.8).toFixed(2) + 's');
      piece.style.setProperty('--dur', (2.8 + Math.random() * 2.2).toFixed(2) + 's');
      piece.style.setProperty('--color', colors[i % colors.length]);
      piece.style.setProperty('--rot', Math.round(Math.random() * 360) + 'deg');
      holder.appendChild(piece);
    }
  }

  function shareResult() {
    if (!App.state) return;
    const state = App.state;
    const score = G.getScore(state);
    const won = state.status === 'won';
    const title = won
      ? (state.track === 'job' ? 'I got promoted' : 'I got 100 active users')
      : (state.track === 'job' ? 'I did not get promoted' : 'I did not get 100 active users');
    const text = title + ' in Job vs Startup 2: Equity Harder. Score: ' + score + '. The code is fake. The dread is real.';
    if (navigator.share) {
      navigator.share({ title: 'Job vs Startup 2: Equity Harder', text: text, url: location.href }).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('Brag copied. Go tell someone who didn’t ask.', 'success');
      }).catch(function () {
        toast('Could not copy. The clipboard has boundaries.', 'error');
      });
    } else {
      toast(text, 'info');
    }
  }

  /* ---------------- toasts ---------------- */

  function toast(message, type) {
    if (!App.els.toastRoot) return;
    const item = document.createElement('div');
    item.className = 'toast ' + (type || 'info');
    item.innerHTML = '<span class="toast-dot"></span><span>' + esc(message) + '</span>';
    App.els.toastRoot.appendChild(item);
    window.setTimeout(function () {
      item.classList.add('leaving');
      window.setTimeout(function () { item.remove(); }, 260);
    }, 3800);
  }

  /* ---------------- events ---------------- */

  function bindGlobalEvents() {
    document.addEventListener('click', function (event) {
      const target = event.target.closest('button');
      if (!target) return;
      if (!target.disabled) Sound.click();
      if (target.matches('[data-track]')) {
        requestStartTrack(target.getAttribute('data-track'));
        return;
      }
      if (target.matches('[data-app]')) {
        openApp(target.getAttribute('data-app'));
        return;
      }
      if (target.matches('[data-close-app]')) {
        closeApp();
        return;
      }
      if (target.matches('[data-action]')) {
        doAction(target.getAttribute('data-action'));
        return;
      }
      if (target.matches('[data-feedback-build]')) {
        doBuildFeedback(target.getAttribute('data-feedback-build'));
        return;
      }
      if (target.matches('[data-submit-promo]')) {
        doSubmitPromotion();
        return;
      }
      if (target.matches('[data-util]')) {
        handleUtil(target.getAttribute('data-util'));
        return;
      }
      if (target.matches('[data-modal-close]')) {
        closeModal();
        return;
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (App.ui.modalOpen) {
          if (App.ui.modalDismissible) closeModal();
        } else if (App.ui.openApp) {
          closeApp();
        }
        return;
      }
      if (event.key === 'Tab' && App.ui.modalOpen) {
        const focusable = App.els.modalRoot.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!App.els.modalRoot.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    $('#landingHowBtn').addEventListener('click', function () {
      showLandingHelp();
    });
    $('#landingGlossaryBtn').addEventListener('click', function () {
      showGlossaryModal();
    });
    $('#landingResetBtn').addEventListener('click', function () {
      showConfirm('Erase the save?', 'This deletes your unfinished run. The game will not remember your sacrifices. Neither will the committee.', 'ERASE IT', function () {
        eraseSave(false);
      }, true);
    });
    $('#installBtn').addEventListener('click', installApp);
    const installSuggestionBtn = $('#installSuggestionBtn');
    if (installSuggestionBtn) installSuggestionBtn.addEventListener('click', installApp);
    const installSuggestionDismiss = $('#installSuggestionDismiss');
    if (installSuggestionDismiss) installSuggestionDismiss.addEventListener('click', dismissInstallSuggestion);
    $('#resumeBtn').addEventListener('click', resumeGame);
    $('#resumeTopBtn').addEventListener('click', resumeGame);
    $('#soundBtn').addEventListener('click', toggleSound);
    const soundSuggestionBtn = $('#soundSuggestionBtn');
    if (soundSuggestionBtn) {
      soundSuggestionBtn.addEventListener('click', function () {
        if (App.prefs.muted) toggleSound();
      });
    }
    const soundSuggestionDismiss = $('#soundSuggestionDismiss');
    if (soundSuggestionDismiss) {
      soundSuggestionDismiss.addEventListener('click', dismissSoundSuggestion);
    }
    document.addEventListener('pointerdown', function () { Sound.unlock(); }, { passive: true });
    document.addEventListener('keydown', function () { Sound.unlock(); });
    $('#gameHelpBtn').addEventListener('click', function () { openApp('help'); });
    $('#quitBtn').addEventListener('click', function () {
      showConfirm('Clock out?', 'Your run is autosaved. You can resume from the title screen. The metrics will not improve while you are gone. They will decay, actually.', 'CLOCK OUT', quitToTitle, false);
    });
    $('#startBtn').addEventListener('click', function () { openApp('help'); });
    $('#retryBtn').addEventListener('click', function () {
      const track = App.state ? App.state.track : 'job';
      startGame(track);
    });
    $('#otherTrackBtn').addEventListener('click', function () {
      const track = App.state && App.state.track === 'job' ? 'startup' : 'job';
      startGame(track);
    });
    $('#shareBtn').addEventListener('click', shareResult);
    $('#endHomeBtn').addEventListener('click', function () {
      App.state = null;
      refreshResumeBanner();
      showScreen('landing');
    });
    window.addEventListener('online', updateOfflineBadge);
    window.addEventListener('offline', updateOfflineBadge);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') persist();
    });
  }

  function handleUtil(util) {
    if (util === 'sound') {
      toggleSound();
      renderGame();
      if (App.ui.openApp === 'help') openApp('help');
    } else if (util === 'explain') {
      toggleExplain();
      if (App.ui.openApp === 'help') openApp('help');
    } else if (util === 'install') {
      installApp();
    } else if (util === 'restart') {
      showConfirm('Restart this run?', 'You will go back to Day 1 with the same track and none of the lessons. The metrics will not remember you.', 'RESTART', function () {
        const track = App.state ? App.state.track : 'job';
        startGame(track);
      }, true);
    } else if (util === 'title') {
      quitToTitle();
    }
  }

  function showLandingHelp() {
    showModal(
      '<div class="landing-help-modal">' +
        '<p class="confirm-kicker">HOW TO PLAY</p>' +
        '<h2>One game. Two bad decisions.</h2>' +
        '<div class="landing-help-grid">' +
          '<div><span>01</span><h3>Pick a track</h3><p>Get promoted at a job, or get 100 active users at a startup. Both last 30 days. Both require you to talk to people.</p></div>' +
          '<div><span>02</span><h3>Spend your days</h3><p>Open a tool. Choose one move. Every move costs at least one day; big moves cost more. Time does not care about your roadmap.</p></div>' +
          '<div><span>03</span><h3>Watch the side effects</h3><p>Metrics decay, feedback ages, promises expire, and meetings multiply. The game is the consequences, not the clicks.</p></div>' +
        '</div>' +
        '<p class="intro-plain"><b>No coding knowledge required.</b> This is a game about what developers actually do all day: communicate, prioritize, ship, and explain themselves. Dotted terms have definitions in the Nerd Translator.</p>' +
        '<button class="btn btn-ink" data-modal-close type="button">GOT IT. LET’S MAKE A MISTAKE.</button>' +
      '</div>',
      { className: 'landing-help', label: 'How to play' }
    );
  }

  function showGlossaryModal() {
    showModal(
      '<div class="glossary-modal">' +
        '<p class="confirm-kicker">NERD TRANSLATOR</p>' +
        '<h2>Developer words, translated.</h2>' +
        '<p class="glossary-intro">If a term in the game looks like it was invented by a committee, it probably was. Here is what it means.</p>' +
        '<dl class="glossary">' + GLOSSARY.map(function (item) { return '<div class="glossary-item"><dt>' + esc(item[0]) + '</dt><dd>' + esc(item[1]) + '</dd></div>'; }).join('') + '</dl>' +
        '<button class="btn btn-ink" data-modal-close type="button">BACK TO MY CAREER</button>' +
      '</div>',
      { className: 'glossary-modal-wrap', label: 'Nerd translator' }
    );
  }

  /* ---------------- go ---------------- */

  document.addEventListener('DOMContentLoaded', boot);
})();
