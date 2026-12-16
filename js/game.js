/* Job vs Startup 2 — game rules.
   Pure state logic: no DOM, no storage. The app handles the pretty lies. */
(function (root) {
  'use strict';

  const D = root.JVSData;
  const SAVE_VERSION = 2;
  const FEEDBACK_DAYS = [4, 9, 14, 19, 24];
  const MAX_FEEDBACK = 4;
  let rng = Math.random;

  function setRng(fn) {
    rng = typeof fn === 'function' ? fn : Math.random;
  }

  function random() {
    return rng();
  }

  function randInt(min, max) {
    return Math.floor(random() * (max - min + 1)) + min;
  }

  function randFloat(min, max) {
    return random() * (max - min) + min;
  }

  function chance(probability) {
    return random() < probability;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function snapshotStats(state) {
    return Object.assign({}, state.stats);
  }

  function diffStats(before, after) {
    const out = {};
    Object.keys(after).forEach(function (key) {
      const delta = Math.round((after[key] || 0) - (before[key] || 0));
      if (delta !== 0) out[key] = delta;
    });
    return out;
  }

  function getTrack(state) {
    return D.TRACKS[state.track];
  }

  function getMetric(state, key) {
    return getTrack(state).metrics.find(function (m) { return m.key === key; });
  }

  function getApp(state, appId) {
    return getTrack(state).apps.find(function (app) { return app.id === appId; });
  }

  function getAction(state, actionId) {
    const action = D.ACTIONS[actionId];
    if (!action) return null;
    const app = getApp(state, action.app);
    if (!app || !app.actions || !app.actions.includes(actionId)) return null;
    return action;
  }

  function getActionUses(state, actionId) {
    return state.actionCounts[actionId] || 0;
  }

  function pickDescription(action) {
    if (action && Array.isArray(action.descs) && action.descs.length) {
      return action.descs[randInt(0, action.descs.length - 1)];
    }
    return action ? action.desc : '';
  }

  function getConversion(state) {
    const product = state.stats.product || 0;
    const trust = state.stats.trust || 0;
    return clamp(0.05 + product * 0.0017 + trust * 0.0008 + (state.landingBoost || 0), 0.04, 0.55);
  }

  function getAudienceGain(state, action) {
    if (!action.audience) return null;
    const uses = getActionUses(state, action.id);
    const fatigue = action.maxUses ? Math.max(0.52, 1 - uses * 0.11) : Math.max(0.6, 1 - uses * 0.08);
    const reach = Math.max(1, Math.round(action.audience.reach * fatigue));
    const users = Math.round(reach * getConversion(state) * action.audience.conv);
    return { reach: reach, users: users, fatigue: fatigue };
  }

  function createGame(trackId) {
    const track = D.TRACKS[trackId];
    if (!track) throw new Error('Unknown track: ' + trackId);
    const state = {
      version: SAVE_VERSION,
      track: trackId,
      day: 1,
      daysLeft: track.duration,
      stats: Object.assign({}, track.starting),
      status: 'playing',
      winReason: null,
      actionCounts: {},
      feedback: [],
      feedbackSeq: 0,
      passiveReach: 0,
      landingBoost: 0,
      talkStreak: 0,
      codeStreak: 0,
      recentEvents: [],
      log: [],
      history: [],
      startedAt: Date.now(),
      endedAt: null
    };
    state.history.push({ day: 1, stats: snapshotStats(state) });
    return state;
  }

  function applyEffects(state, effects) {
    if (!effects) return;
    Object.keys(effects).forEach(function (key) {
      if (key === 'passiveReach') {
        state.passiveReach = (state.passiveReach || 0) + effects[key];
        return;
      }
      if (key === 'landingBoost') {
        state.landingBoost = (state.landingBoost || 0) + effects[key];
        return;
      }
      if (typeof state.stats[key] !== 'number') return;
      const min = 0;
      const max = (key === 'users' || key === 'reach') ? 999 : 100;
      state.stats[key] = clamp(state.stats[key] + effects[key], min, max);
    });
  }

  function canPerform(state, actionId) {
    if (!state || state.status !== 'playing') return { ok: false, reason: 'The simulation is over. The vibes are final.' };
    const action = getAction(state, actionId);
    if (!action) return { ok: false, reason: 'That move does not exist on this track.' };
    if (state.daysLeft < action.cost) {
      return { ok: false, reason: 'Not enough days. Time is the only currency and you are overdrawn.' };
    }
    const uses = getActionUses(state, actionId);
    if (action.maxUses && uses >= action.maxUses) {
      return { ok: false, reason: 'This move is used up. Like your enthusiasm.' };
    }
    return { ok: true, action: action };
  }

  function addLog(state, entry) {
    state.log.unshift(Object.assign({ day: state.day }, entry));
    if (state.log.length > 60) state.log.length = 60;
  }

  function spawnFeedback(state) {
    if (state.track !== 'startup' || state.feedback.length >= MAX_FEEDBACK) return null;
    if ((state.stats.reach || 0) < 25) return null;
    const used = state.feedback.map(function (f) { return f.poolId; });
    const available = D.FEEDBACK_POOL.filter(function (item) { return !used.includes(item.id); });
    if (!available.length) return null;
    const pool = available[randInt(0, available.length - 1)];
    const promised = randInt(pool.promised[0], pool.promised[1]);
    const item = {
      uid: 'fb_' + (++state.feedbackSeq),
      poolId: pool.id,
      title: pool.title,
      type: pool.type,
      icon: pool.icon,
      desc: pool.desc,
      effort: pool.effort,
      promised: promised,
      effects: Object.assign({}, pool.effects),
      vaporChance: pool.vaporChance,
      vaporText: pool.vaporText,
      createdDay: state.day,
      penalized: false
    };
    state.feedback.push(item);
    addLog(state, {
      type: 'feedback',
      icon: '📥',
      title: 'New feedback',
      text: promised + ' people say they would use “' + pool.title + '.” This is a legally non-binding promise.'
    });
    return item;
  }

  function applyUpkeep(state) {
    const notes = [];
    if (state.track === 'job') {
      if (state.stats.visibility > 0) {
        state.stats.visibility = Math.max(0, state.stats.visibility - 1);
      }
      return notes;
    }

    if (state.passiveReach) {
      state.stats.reach += state.passiveReach;
    }

    const users = state.stats.users || 0;
    if (users > 0) {
      const product = state.stats.product || 0;
      const trust = state.stats.trust || 0;
      const organic = Math.floor(users * (product / 4200));
      const churnRate = 0.006 + Math.max(0, 40 - product) * 0.0012 + Math.max(0, 45 - trust) * 0.0012;
      const churn = Math.floor(users * churnRate);
      const net = organic - churn;
      if (net !== 0) {
        state.stats.users = Math.max(0, users + net);
        notes.push({
          icon: net > 0 ? '🌱' : '📉',
          title: net > 0 ? 'Organic growth' : 'Churn',
          text: net > 0
            ? 'Word of mouth adds ' + net + ' user' + (net === 1 ? '' : 's') + '. Someone told someone. This is the whole growth strategy.'
            : Math.abs(net) + ' user' + (Math.abs(net) === 1 ? '' : 's') + ' quietly left. They did not write a review. They just stopped opening the app.',
          effects: { users: net }
        });
      }
    }

    state.feedback.forEach(function (item) {
      if (!item.penalized && state.day - item.createdDay >= 6) {
        item.penalized = true;
        state.stats.trust = clamp(state.stats.trust - 3, 0, 100);
        notes.push({
          icon: '⏳',
          title: 'A promise is aging',
          text: '“' + item.title + '” has been waiting for six days. A user followed up with “any update?” Their enthusiasm has decreased by 3 trust.',
          effects: { trust: -3 }
        });
      }
    });

    if (FEEDBACK_DAYS.includes(state.day) && state.feedback.length < MAX_FEEDBACK) {
      const item = spawnFeedback(state);
      if (item) {
        notes.push({
          icon: '📥',
          title: 'New feedback request',
          text: item.promised + ' people say they would use “' + item.title + '.” They have not used it, because it does not exist yet.',
          effects: {}
        });
      }
    }

    return notes;
  }

  function advanceDays(state, days) {
    const allNotes = [];
    for (let i = 0; i < days; i += 1) {
      if (state.daysLeft <= 0 || state.status !== 'playing') break;
      state.day += 1;
      state.daysLeft -= 1;
      allNotes.push.apply(allNotes, applyUpkeep(state));
      state.history.push({ day: state.day, stats: snapshotStats(state) });
    }
    return allNotes;
  }

  function maybeRandomEvent(state) {
    if (state.status !== 'playing') return null;
    if (!chance(0.38)) return null;
    const pool = state.track === 'job' ? D.JOB_EVENTS : D.STARTUP_EVENTS;
    let eligible = pool.filter(function (event) {
      return !event.when || event.when(state);
    });
    if (!eligible.length) return null;
    const fresh = eligible.filter(function (event) { return !state.recentEvents.includes(event.id); });
    if (fresh.length) eligible = fresh;
    const event = eligible[randInt(0, eligible.length - 1)];
    applyEffects(state, event.effects);
    state.recentEvents.push(event.id);
    if (state.recentEvents.length > 5) state.recentEvents.shift();
    addLog(state, { type: 'event', icon: event.icon, title: event.title, text: event.text });
    return {
      icon: event.icon,
      title: event.title,
      text: event.text,
      effects: Object.assign({}, event.effects)
    };
  }

  function updateJobStreak(state, action) {
    if (state.track !== 'job') return null;
    if (action.kind === 'code') {
      state.codeStreak += 1;
      state.talkStreak = 0;
      if (state.codeStreak >= 4) {
        state.codeStreak = 0;
        applyEffects(state, { visibility: -4, reputation: -3 });
        return {
          icon: '🫥',
          title: 'Where have you been?',
          text: 'You have coded for four moves in a row without saying anything. Your manager pings: “quick sync? haven’t seen you online.” You are online. You are always online.',
          effects: { visibility: -4, reputation: -3 }
        };
      }
    } else {
      state.talkStreak += 1;
      state.codeStreak = 0;
      if (state.talkStreak >= 4) {
        state.talkStreak = 0;
        applyEffects(state, { impact: -2, reputation: -3 });
        return {
          icon: '🗣️',
          title: 'You have become a meeting person',
          text: 'You have spent four moves in a row communicating and processing. Someone asks if you are “transitioning to management.” Your code editor files a missing-person report.',
          effects: { impact: -2, reputation: -3 }
        };
      }
    }
    return null;
  }

  function checkEnd(state) {
    if (state.status !== 'playing') return state.status;
    const track = getTrack(state);

    if (state.track === 'startup' && state.stats.users >= 100) {
      state.status = 'won';
      state.winReason = 'users';
      state.endedAt = Date.now();
      return 'won';
    }

    if (state.daysLeft <= 0) {
      if (state.track === 'job') {
        const status = getPromotionStatus(state);
        if (status.ready) {
          state.status = 'won';
          state.winReason = 'promotion';
        } else {
          state.status = 'lost';
          state.winReason = 'promotion_denied';
        }
      } else if (state.stats.users >= 100) {
        state.status = 'won';
        state.winReason = 'users';
      } else {
        state.status = 'lost';
        state.winReason = 'not_enough_users';
      }
      state.endedAt = Date.now();
    }
    return state.status;
  }

  function getPromotionStatus(state) {
    const track = getTrack(state);
    const criteria = track.metrics.filter(function (metric) { return metric.goal; }).map(function (metric) {
      const value = Math.round(state.stats[metric.key]);
      return {
        key: metric.key,
        label: metric.label,
        icon: metric.icon,
        value: value,
        goal: metric.goal,
        met: value >= metric.goal,
        gap: Math.max(0, metric.goal - value)
      };
    });
    return {
      criteria: criteria,
      ready: criteria.every(function (c) { return c.met; }),
      metCount: criteria.filter(function (c) { return c.met; }).length,
      total: criteria.length
    };
  }

  function getScore(state) {
    if (state.track === 'job') {
      const s = state.stats;
      return Math.round(s.impact + s.visibility + s.process + s.reputation + state.daysLeft * 4 + (state.status === 'won' ? 500 : 0));
    }
    const s = state.stats;
    return Math.round(s.users * 12 + s.product * 2 + s.trust * 2 + state.daysLeft * 4 + (state.status === 'won' ? 800 : 0));
  }

  function performAction(state, actionId) {
    const validation = canPerform(state, actionId);
    if (!validation.ok) return { ok: false, reason: validation.reason };
    const action = validation.action;
    const before = snapshotStats(state);
    const dayStart = state.day;
    const description = pickDescription(action);
    const lines = [description];
    const notes = [];

    state.actionCounts[actionId] = getActionUses(state, actionId) + 1;

    applyEffects(state, action.effects);

    if (action.audience) {
      const gain = getAudienceGain(state, action);
      state.stats.reach += gain.reach;
      state.stats.users += gain.users;
      lines.push('You reached about ' + gain.reach + ' people and gained ' + gain.users + ' active user' + (gain.users === 1 ? '' : 's') + '. Conversion is a fancy word for “some of them clicked.”');
    }

    if (action.effects && action.effects.landingBoost) {
      lines.push('The landing page gets slightly less embarrassing. Future visitors convert a little better.');
    }

    if (action.effects && action.effects.passiveReach) {
      lines.push('Search engines now send ' + action.effects.passiveReach + ' extra people per day. Slowly. Like a very patient intern.');
    }

    if (action.landingBoost) {
      state.landingBoost += action.landingBoost;
      lines.push('The landing page gets slightly less embarrassing. Future visitors convert a little better.');
    }

    if (action.passiveReach) {
      state.passiveReach += action.passiveReach;
      lines.push('Search engines now send ' + action.passiveReach + ' extra people per day. Slowly. Like a very patient intern.');
    }

    let outcome = null;
    if (action.outcomes && action.outcomes.length) {
      for (let i = 0; i < action.outcomes.length; i += 1) {
        const candidate = action.outcomes[i];
        if (chance(candidate.chance)) {
          outcome = candidate;
          applyEffects(state, candidate.effects);
          lines.push(candidate.text);
          break;
        }
      }
    }

    const streakEvent = updateJobStreak(state, action);
    if (streakEvent) notes.push(streakEvent);

    const upkeepNotes = advanceDays(state, action.cost);
    notes.push.apply(notes, upkeepNotes);

    if (action.feedbackBait && state.track === 'startup' && chance(0.34)) {
      const item = spawnFeedback(state);
      if (item) {
        notes.push({
          icon: '📥',
          title: 'The launch attracted feedback',
          text: item.promised + ' people say they would use “' + item.title + '.” This is not the same as using it.',
          effects: {}
        });
      }
    }

    const event = maybeRandomEvent(state);
    if (event) notes.push(event);

    const status = checkEnd(state);
    const after = snapshotStats(state);
    const deltas = diffStats(before, after);

    const result = {
      type: 'action',
      actionId: action.id,
      title: action.title,
      icon: action.icon,
      source: action.source,
      dayStart: dayStart,
      dayEnd: state.day,
      daysSpent: action.cost,
      daysLeft: state.daysLeft,
      description: description,
      narrative: lines.slice(1),
      outcome: outcome ? outcome.text : null,
      notes: notes,
      deltas: deltas,
      ended: state.status !== 'playing',
      status: state.status,
      winReason: state.winReason,
      promotionReady: state.track === 'job' ? getPromotionStatus(state).ready : false
    };

    addLog(state, {
      type: 'action',
      icon: action.icon,
      title: action.title,
      text: lines.join(' '),
      deltas: deltas
    });

    return { ok: true, result: result };
  }

  function buildFeedback(state, uid) {
    if (!state || state.status !== 'playing') return { ok: false, reason: 'The simulation is over.' };
    const index = state.feedback.findIndex(function (item) { return item.uid === uid; });
    if (index === -1) return { ok: false, reason: 'That feedback has already been dealt with, or was never real.' };
    const item = state.feedback[index];
    if (state.daysLeft < item.effort) {
      return { ok: false, reason: 'Not enough days to build this. Even the roadmap has a budget.' };
    }

    const before = snapshotStats(state);
    const dayStart = state.day;
    const notes = [];

    state.feedback.splice(index, 1);
    applyEffects(state, item.effects);

    const vaporized = chance(item.vaporChance || 0.2);
    const factor = vaporized ? randFloat(0.01, 0.06) : randFloat(0.18, 0.62);
    const actual = Math.max(0, Math.round(item.promised * factor));
    state.stats.users += actual;
    if (actual > 0) state.stats.trust = clamp(state.stats.trust + 1, 0, 100);

    const description = 'You shipped “' + item.title + '.” ' + item.promised + ' people said they would use it. ' + actual + ' actually showed up.';
    const lines = [description];
    if (vaporized) {
      lines.push(item.vaporText + ' Promised usage is not a metric. It is a feeling with a number attached.');
      notes.push({
        icon: '💨',
        title: 'Promised usage did not materialize',
        text: 'This is the most common bug in product research. The feature works. The promise does not.',
        effects: { users: actual }
      });
    } else {
      lines.push('The rest are “still interested.” They are not still interested. They are being polite.');
    }

    if (item.effects && item.effects.reach) {
      lines.push('The integration also put you in front of ' + item.effects.reach + ' new people. Some of them are even humans.');
    }

    const upkeepNotes = advanceDays(state, item.effort);
    notes.push.apply(notes, upkeepNotes);

    const event = maybeRandomEvent(state);
    if (event) notes.push(event);

    const status = checkEnd(state);
    const after = snapshotStats(state);
    const deltas = diffStats(before, after);

    const result = {
      type: 'feedback',
      title: 'Shipped: ' + item.title,
      icon: item.icon,
      source: 'FEEDBACK → PRODUCT',
      dayStart: dayStart,
      dayEnd: state.day,
      daysSpent: item.effort,
      daysLeft: state.daysLeft,
      description: description,
      narrative: lines.slice(1),
      notes: notes,
      deltas: deltas,
      feedback: {
        title: item.title,
        promised: item.promised,
        actual: actual,
        vaporized: vaporized
      },
      ended: state.status !== 'playing',
      status: state.status,
      winReason: state.winReason,
      promotionReady: false
    };

    addLog(state, {
      type: 'feedback-built',
      icon: item.icon,
      title: 'Shipped: ' + item.title,
      text: lines.join(' '),
      deltas: deltas
    });

    return { ok: true, result: result };
  }

  function submitPromotion(state) {
    if (!state || state.track !== 'job') return { ok: false, reason: 'Startups do not have promotion committees. They have boards.' };
    if (state.status !== 'playing') return { ok: false, reason: 'The simulation is over.' };
    const status = getPromotionStatus(state);
    if (!status.ready) {
      return { ok: false, reason: 'The packet is not ready. The committee can smell an incomplete brag doc.' };
    }
    state.status = 'won';
    state.winReason = 'promotion';
    state.endedAt = Date.now();
    addLog(state, {
      type: 'win',
      icon: '🏆',
      title: 'Promotion packet submitted',
      text: 'You formatted your achievements into a document. The committee approved it. This is how work becomes a career.'
    });
    const description = 'You turned a year of work into a document with headers. The committee read it, said “strong IC,” and everyone nodded. This is how work becomes a career.';
    return {
      ok: true,
      result: {
        type: 'promotion',
        title: 'Promotion packet submitted',
        icon: '🏆',
        description: description,
        dayStart: state.day,
        dayEnd: state.day,
        daysSpent: 0,
        daysLeft: state.daysLeft,
        narrative: ['You submitted the packet. The committee read it. Someone said “strong IC” and everyone nodded. You are promoted.'],
        deltas: {},
        notes: [],
        ended: true,
        status: 'won',
        winReason: 'promotion'
      }
    };
  }

  function getReviewLines(state) {
    const s = state.stats;
    if (state.track === 'job') {
      const lines = [];
      if (s.impact >= 60 && s.visibility < 40) lines.push('You did great work. Unfortunately, work is a social construct.');
      if (s.visibility >= 70 && s.impact < 40) lines.push('You were extremely visible. Nobody can remember what you shipped, but they remember you.');
      if (s.process >= 60) lines.push('The process has never been healthier. The product has never been more confused.');
      if (s.reputation < 35) lines.push('Your reputation is a cautionary tale in the team handbook.');
      if (state.status === 'won' && state.daysLeft > 8) lines.push('You got promoted with time to spare. The remaining days will be spent in meetings about your promotion.');
      if (!lines.length) lines.push('A perfectly balanced run. The committee is suspicious of anyone with no obvious weakness.');
      return lines;
    }
    const lines = [];
    if (s.product >= 60 && s.users < 60) lines.push('You built a beautiful product. Nobody came. This is called a “quality problem” by people who have never had one.');
    if (s.reach >= 150 && s.users < 80) lines.push('You went viral. The site did not survive. The lesson is that distribution without product is just a temporary spike.');
    if (s.users >= 100 && s.product < 50) lines.push('You got 100 users with a product held together by hope and one missing comma. Do not touch the comma.');
    if (state.status === 'won' && s.product >= 70) lines.push('You won with a product that mostly works. Investors call this “defensible.” Users call it “fine.”');
    if (state.status === 'won' && s.trust >= 70) lines.push('People trust you. Statistically, this is the rarest thing in the entire simulation.');
    if (s.users >= 120) lines.push('You blew past 100 users. Several of them are people who forgot to cancel. Growth is growth.');
    if (s.trust < 35) lines.push('Your trust score suggests users believe you are a weather event, not a company.');
    if (state.feedback.length) lines.push('You left ' + state.feedback.length + ' feedback request' + (state.feedback.length === 1 ? '' : 's') + ' unresolved. They have been added to the “we’ll do it after launch” folder. There is no after launch.');
    if (!lines.length) lines.push('A balanced run. The startup survived. That is more than most of them manage.');
    return lines;
  }

  root.JVSGame = {
    SAVE_VERSION: SAVE_VERSION,
    setRng: setRng,
    createGame: createGame,
    getTrack: getTrack,
    getMetric: getMetric,
    getApp: getApp,
    getAction: getAction,
    getActionUses: getActionUses,
    getConversion: getConversion,
    getAudienceGain: getAudienceGain,
    canPerform: canPerform,
    performAction: performAction,
    buildFeedback: buildFeedback,
    spawnFeedback: spawnFeedback,
    submitPromotion: submitPromotion,
    getPromotionStatus: getPromotionStatus,
    checkEnd: checkEnd,
    getScore: getScore,
    getReviewLines: getReviewLines,
    snapshotStats: snapshotStats
  };
})(typeof window !== 'undefined' ? window : globalThis);
