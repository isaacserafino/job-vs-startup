/* Job vs Startup 2 — content and tuning.
   All of the code is fake. The spreadsheet references are real. */
(function (root) {
  'use strict';

  const TRACKS = {
    job: {
      id: 'job',
      name: 'THE JOB',
      shortName: 'THE JOB',
      icon: '💼',
      color: '#ffcf3f',
      goalLabel: 'GET PROMOTED',
      duration: 30,
      starting: { impact: 15, visibility: 20, process: 12, reputation: 55 },
      metrics: [
        {
          key: 'impact', label: 'IMPACT', short: 'IMP', icon: '⚡', goal: 60, max: 100, color: '#ff6b35',
          tip: 'Actual work that shipped. The thing your promotion should be based on, but isn’t entirely.'
        },
        {
          key: 'visibility', label: 'VISIBILITY', short: 'VIS', icon: '👀', goal: 55, max: 100, color: '#6b8cff',
          tip: 'Whether anyone remembers you exist. Decays every day, like a Slack message and your will to live.'
        },
        {
          key: 'process', label: 'PROCESS', short: 'PROC', icon: '🗂️', goal: 40, max: 100, color: '#c084fc',
          tip: 'Tickets, docs, and rituals. The paperwork that proves the work happened.'
        },
        {
          key: 'reputation', label: 'REPUTATION', short: 'REP', icon: '🫶', goal: 50, max: 100, color: '#4ecdc4',
          tip: 'How much people trust and like working with you. Fragile. Like staging.'
        }
      ],
      apps: [
        {
          id: 'comms', label: 'PING', icon: '💬', color: '#ff8ab3', type: 'actions',
          tagline: 'Chat, meetings, and email. The holy trinity of “this could have been a message.”',
          actions: ['job_ping', 'job_standup', 'job_meeting', 'job_email']
        },
        {
          id: 'process', label: 'TICKET-ISH', icon: '🗂️', color: '#ffd84d', type: 'actions',
          tagline: 'Move tickets. Write docs. Feed the machine that measures whether you fed the machine.',
          actions: ['job_tickets', 'job_docs', 'job_backlog']
        },
        {
          id: 'code', label: 'GITGUD', icon: '</>', color: '#9b8cff', type: 'actions',
          tagline: 'Ship code. Review code. Apologize to production. The circle of life.',
          actions: ['job_ship', 'job_review', 'job_incident']
        },
        {
          id: 'promo', label: 'PROMO', icon: '📈', color: '#7ee0c3', type: 'promo',
          tagline: 'Your promotion packet: a document where achievements go to be formatted.'
        },
        {
          id: 'help', label: 'GUIDE', icon: '?', color: '#f4efe4', type: 'help',
          tagline: 'How to play, what the jargon means, and why everyone is like this.'
        }
      ]
    },

    startup: {
      id: 'startup',
      name: 'THE STARTUP',
      shortName: 'THE STARTUP',
      icon: '🚀',
      color: '#ff7fb6',
      goalLabel: '100 ACTIVE USERS',
      duration: 30,
      starting: { users: 0, reach: 0, product: 30, trust: 70 },
      metrics: [
        {
          key: 'users', label: 'ACTIVE USERS', short: 'USERS', icon: '🧍', goal: 100, max: 100, color: '#ff6b35',
          tip: 'People who actually opened the app this week. Not signups. Not waitlist. Not your mom’s three accounts. Okay, maybe one of your mom’s accounts.'
        },
        {
          key: 'reach', label: 'AUDIENCE', short: 'REACH', icon: '📡', goal: null, max: 300, color: '#6b8cff',
          tip: 'People who have seen the product. Reach is potential. Potential is not a business model.'
        },
        {
          key: 'product', label: 'PRODUCT', short: 'PROD', icon: '🧱', goal: null, max: 100, color: '#c084fc',
          tip: 'How good the thing actually is. Better product = more of your audience converts and fewer users churn.'
        },
        {
          key: 'trust', label: 'TRUST', short: 'TRUST', icon: '🫶', goal: null, max: 100, color: '#4ecdc4',
          tip: 'Whether people believe you will deliver. Ignored feedback and broken promises drain it. So does reality.'
        }
      ],
      apps: [
        {
          id: 'marketing', label: 'HYPE', icon: '📣', color: '#ff8ab3', type: 'actions',
          tagline: 'Passive marketing: telling people you made a thing and hoping they care.',
          actions: ['st_group', 'st_thread', 'st_mom']
        },
        {
          id: 'distribution', label: 'LAUNCH', icon: '🚀', color: '#ffd84d', type: 'actions',
          tagline: 'Distribution channels. Some cost one day. Some cost your dignity and two days.',
          actions: ['st_ph', 'st_hn', 'st_newsletter', 'st_seo', 'st_tiktok']
        },
        {
          id: 'product', label: 'BUILD', icon: '</>', color: '#9b8cff', type: 'actions',
          tagline: 'Make the software less embarrassing. Ship features. Fix the comma that deleted Omaha.',
          actions: ['st_onboarding', 'st_bug', 'st_landing', 'st_integration']
        },
        {
          id: 'feedback', label: 'FEEDBACK', icon: '!', color: '#7ee0c3', type: 'feedback',
          tagline: 'People telling you exactly what they want. Some of them are even telling the truth.'
        },
        {
          id: 'analytics', label: 'STATS', icon: '▥', color: '#ffb27a', type: 'analytics',
          tagline: 'A dashboard. The numbers are real. The confidence is not.'
        },
        {
          id: 'help', label: 'GUIDE', icon: '?', color: '#f4efe4', type: 'help',
          tagline: 'How to play, what the jargon means, and why everyone is like this.'
        }
      ]
    }
  };

  const ACTIONS = {
    /* ============ JOB: COMMUNICATION ============ */
    job_ping: {
      id: 'job_ping', app: 'comms', source: 'PING', icon: '💬', kind: 'talk', cost: 1,
      title: 'Clear the unread badge',
      desc: 'You have 47 unread messages. Three are from your manager. One is a GIF of a raccoon in a tiny suit. You reply to all of them with varying degrees of enthusiasm.',
      plain: 'Talk to coworkers so they remember you exist.',
      effects: { visibility: 8, reputation: 2, process: 1 },
      risk: 'Reply-all roulette',
      outcomes: [
        { chance: 0.15, effects: { reputation: -2 }, text: 'You replied “sounds good!” to the wrong thread. It is now a 14-person incident with a dedicated channel.' },
        { chance: 0.12, effects: { visibility: 3, reputation: 1 }, text: 'Your raccoon GIF lands in the leadership channel. Someone reacts with a fire emoji. This counts as executive visibility.' }
      ]
    },
    job_standup: {
      id: 'job_standup', app: 'comms', source: 'CALENDAR', icon: '🗣️', kind: 'talk', cost: 1,
      title: 'Say something in standup',
      desc: 'You unmute, say what you did yesterday, and describe what you will do today. A product manager says “great, let’s take that offline” about something that was already online.',
      plain: 'Show your face and give a status update.',
      effects: { visibility: 5, reputation: 1, process: 1 },
      risk: 'Hot-mic potential',
      outcomes: [
        { chance: 0.18, effects: { visibility: 3 }, text: 'You use the phrase “customer obsession” with a straight face. A director nods. You have been seen.' },
        { chance: 0.1, effects: { reputation: -2 }, text: 'You forget to mute while eating a granola bar. The crunch is now part of the team lore.' }
      ]
    },
    job_meeting: {
      id: 'job_meeting', app: 'comms', source: 'CALENDAR', icon: '📅', kind: 'talk', cost: 1,
      title: 'Attend “Quick Sync: Alignment”',
      desc: 'It is 45 minutes. There is a slide titled “Why We’re Here.” The first 12 minutes are spent finding the agenda. The last 8 are spent scheduling a follow-up.',
      plain: 'Sit in a meeting so people know you are a team player.',
      effects: { visibility: 6, process: 3 },
      risk: 'Someone says “circle back”',
      outcomes: [
        { chance: 0.2, effects: { process: 3 }, text: 'You are voluntold to take notes. Congratulations on your new role as The Person Who Has The Doc.' },
        { chance: 0.12, effects: { reputation: -1, impact: -1 }, text: 'You black out during a debate about the definition of “done.” You wake up as the owner of an action item.' }
      ]
    },
    job_email: {
      id: 'job_email', app: 'comms', source: 'INBOX', icon: '✉️', kind: 'talk', cost: 1,
      title: 'Reply-all to the email thread',
      desc: 'The thread is about whether the button should say “Submit” or “Send.” You contribute a thumbs-up emoji and a small piece of your soul. Eleven people reply-all to thank you.',
      plain: 'Send emails so the paper trail survives longer than you do.',
      effects: { visibility: 4, process: 4, reputation: -1 },
      risk: 'Reply-all disaster',
      outcomes: [
        { chance: 0.2, effects: { reputation: -3 }, text: 'You reply-all “please remove me from this thread” to a thread that cannot be left. The company now knows your name.' },
        { chance: 0.12, effects: { process: 2, visibility: 2 }, text: 'Your email becomes the official decision record. Nobody reads it, but it exists. This is the dream.' }
      ]
    },

    /* ============ JOB: PROCESS ============ */
    job_tickets: {
      id: 'job_tickets', app: 'process', source: 'TICKET-ISH', icon: '🎫', kind: 'talk', cost: 1,
      title: 'Move twelve tickets to Done',
      desc: 'Two are actually done. One is a duplicate of a duplicate. One says “fix everything” and has been open since 2019. You move them all. The board looks beautiful.',
      plain: 'Update the to-do list so it looks like progress happened.',
      effects: { process: 8, visibility: 2 },
      risk: 'Wrong ticket, wrong column',
      outcomes: [
        { chance: 0.15, effects: { impact: -2, reputation: -1 }, text: 'You close the wrong ticket. The customer who reported it notices within four minutes. Impressive, honestly.' },
        { chance: 0.12, effects: { process: 2 }, text: 'You add story points to a ticket that is literally “update the button color.” The board now has a velocity.' }
      ]
    },
    job_docs: {
      id: 'job_docs', app: 'process', source: 'DOCS', icon: '📝', kind: 'talk', cost: 1,
      title: 'Write a doc nobody reads',
      desc: 'You write “The Doc.” It has a table of contents, a decision log, a glossary, and a section called “Open Questions” that contains only questions. You share it with 34 people.',
      plain: 'Write documentation so future people can ignore it more efficiently.',
      effects: { process: 9, visibility: 4, reputation: 2 },
      risk: 'It might actually be useful',
      outcomes: [
        { chance: 0.18, effects: { visibility: 4, reputation: 2 }, text: 'Someone reads the doc and asks a good question. You are briefly the most powerful person in the channel.' },
        { chance: 0.1, effects: { process: -2 }, text: 'The doc is duplicated by another doc. There are now two sources of truth and neither is true.' }
      ]
    },
    job_backlog: {
      id: 'job_backlog', app: 'process', source: 'TICKET-ISH', icon: '🧹', kind: 'talk', cost: 1,
      title: 'Groom the backlog',
      desc: 'You spend the day sorting priorities. The backlog responds by growing three new heads. One is labeled “AI.” Nobody knows what it does, but it is P0.',
      plain: 'Organize the pile of future work. The pile does not shrink.',
      effects: { process: 6, visibility: 1, reputation: 1 },
      risk: 'Epic deletion',
      outcomes: [
        { chance: 0.1, effects: { process: -3, reputation: -2 }, text: 'You delete the wrong epic. A VP asks where “Project Lighthouse” went. You say “agile.”' },
        { chance: 0.12, effects: { process: 3, visibility: 2 }, text: 'You combine four duplicate tickets into one mega-ticket. It is now too powerful to estimate.' }
      ]
    },

    /* ============ JOB: CODE ============ */
    job_ship: {
      id: 'job_ship', app: 'code', source: 'PULL REQUEST', icon: '🚢', kind: 'code', cost: 2,
      title: 'Ship a feature PR',
      desc: 'You open a pull request with 1,400 lines of code. The description says “small cleanup.” Reviewers descend like pigeons. Forty-two comments. Eleven are about naming. One is a genuine bug.',
      plain: 'Build the actual thing. This is the part that sounds like work.',
      effects: { impact: 14, reputation: 3, visibility: 1 },
      risk: 'Staging has feelings',
      outcomes: [
        { chance: 0.2, effects: { impact: -4, reputation: -2 }, text: 'The feature works locally. In staging, it immediately breaks a page nobody knew existed. You have discovered a new page.' },
        { chance: 0.14, effects: { visibility: 5, reputation: 3 }, text: 'Your feature gets a shoutout in the all-hands. Your manager says “great work” and mispronounces your name.' }
      ]
    },
    job_review: {
      id: 'job_review', app: 'code', source: 'PULL REQUEST', icon: '🔍', kind: 'code', cost: 1,
      title: 'Review a teammate’s PR',
      desc: 'You read 600 lines of code, leave one comment — “nit: rename this?” — and approve. The teammate renames it. The feature ships two days late. Everyone feels productive.',
      plain: 'Look at someone else’s code and politely suggest changes.',
      effects: { impact: 4, reputation: 5, visibility: 2, process: 1 },
      risk: 'Nitpick war',
      outcomes: [
        { chance: 0.2, effects: { impact: 3, reputation: 2 }, text: 'You spot a real bug before it reaches production. You are now the team’s designated “have you looked at this?” person.' },
        { chance: 0.1, effects: { reputation: -2 }, text: 'Your “nit” sparks a 37-comment debate about tabs versus spaces. The PR is now a memorial.' }
      ]
    },
    job_incident: {
      id: 'job_incident', app: 'code', source: 'ON-CALL', icon: '🚨', kind: 'code', cost: 2,
      title: 'Fix production at 2 a.m.',
      desc: 'Production is on fire. You join the call, say “have we tried turning it off and on again,” and somehow fix it. The incident channel fills with 👏. You feel like a boss for nine minutes.',
      plain: 'Save the day when the software breaks. Lose sleep. Gain reputation.',
      effects: { impact: 11, reputation: 6, visibility: 5 },
      risk: 'You are now on fire',
      outcomes: [
        { chance: 0.24, effects: { impact: -4, reputation: -2 }, text: 'You restart the wrong service. The fire gets a friend. The postmortem will have a timeline and a villain: you.' },
        { chance: 0.15, effects: { reputation: 3 }, text: 'You write the postmortem. It is blameless, thorough, and accidentally makes you look like a staff engineer.' }
      ]
    },

    /* ============ STARTUP: MARKETING ============ */
    st_group: {
      id: 'st_group', app: 'marketing', source: 'GROUP CHAT', icon: '💬', kind: 'talk', cost: 1,
      title: 'Text the group chat',
      desc: 'You send: “hey, I made a thing, would love your thoughts.” Your friends reply with fire emojis and zero clicks. Your cousin asks if it is a pyramid scheme. You say “no” and then explain the referral program.',
      plain: 'Tell people you know about the product. Some of them will be polite.',
      effects: {},
      audience: { reach: 14, conv: 1 },
      risk: 'Friendship conversion rate',
      maxUses: 4,
      outcomes: [
        { chance: 0.18, effects: { reach: 8 }, text: 'A friend actually tries it and sends a screenshot. It is a screenshot of the signup screen. Still counts.' },
        { chance: 0.12, effects: { trust: -2 }, text: 'Your cousin asks if this is a pyramid scheme. You explain the referral program. He asks for an affiliate link.' }
      ]
    },
    st_thread: {
      id: 'st_thread', app: 'marketing', source: 'SOCIAL', icon: '🧵', kind: 'talk', cost: 1,
      title: 'Post a build-in-public thread',
      desc: 'You post a thread with a screenshot, a chart, and the word “journey.” A stranger replies “congrats on the launch.” You have not launched. You reply with a rocket emoji and a profound sense of dread.',
      plain: 'Post about building the product on social media. The algorithm decides your fate.',
      effects: {},
      audience: { reach: 24, conv: 0.9 },
      risk: 'Cringe exposure',
      maxUses: 5,
      outcomes: [
        { chance: 0.16, effects: { reach: 24 }, text: 'The thread escapes your bubble. A person with a real job quote-tweets it. You gain 24 reach and a new fear of being perceived.' },
        { chance: 0.1, effects: { trust: -2 }, text: 'Your thread uses the phrase “10x your workflow.” Three people unfollow you. One of them is your old manager.' }
      ]
    },
    st_mom: {
      id: 'st_mom', app: 'marketing', source: 'REAL LIFE', icon: '☎️', kind: 'talk', cost: 1,
      title: 'Call your mom',
      desc: 'You call your mom. She says she is proud of you and will tell her book club. Three of her friends sign up and immediately ask for tech support. One asks if you can make the font bigger. All of it.',
      plain: 'Ask a supportive relative to share the product with people who trust her.',
      effects: {},
      audience: { reach: 9, conv: 1.45 },
      risk: 'Unpaid support tier',
      maxUses: 2,
      outcomes: [
        { chance: 0.22, effects: { users: 3 }, text: 'Your mom creates two additional accounts “for morale.” You count them. You feel nothing.' },
        { chance: 0.12, effects: { trust: -1 }, text: 'A book club member calls you directly to ask why the password field is so small. The call lasts 38 minutes.' }
      ]
    },

    /* ============ STARTUP: DISTRIBUTION ============ */
    st_ph: {
      id: 'st_ph', app: 'distribution', source: 'PRODUCT HUNT', icon: '🐱', kind: 'talk', cost: 2,
      title: 'Launch on Product Hunt',
      desc: 'You launch. For 24 hours, you refresh the page like it owes you money. A person named Chad leaves a comment about synergies. You reply “great point, Chad!” with the enthusiasm of a hostage.',
      plain: 'Post the product on a big launch site where strangers vote on it.',
      effects: { trust: 3 },
      audience: { reach: 86, conv: 1.15 },
      risk: 'One shot. Chad is watching.',
      maxUses: 1,
      feedbackBait: true,
      outcomes: [
        { chance: 0.22, effects: { reach: 28, trust: 2 }, text: 'You get a “#4 Product of the Day” badge. You put it on the landing page before the day ends. It is the most productive you have ever been.' },
        { chance: 0.14, effects: { trust: -4, reach: -12 }, text: 'The launch flops. A commenter asks “is this just a wrapper around a database?” You close the tab and open it again. Same comment.' }
      ]
    },
    st_hn: {
      id: 'st_hn', app: 'distribution', source: 'SHOW HN', icon: '🧠', kind: 'talk', cost: 1,
      title: 'Post “Show HN”',
      desc: 'You post “Show HN: I built a thing nobody asked for.” The comments are either brutal or weirdly supportive. There is no middle ground. Someone asks about your database choice. Someone else asks if you have considered therapy.',
      plain: 'Post the product on a site for developers. They will inspect everything.',
      effects: {},
      audience: { reach: 62, conv: 0.9 },
      risk: 'Developer scrutiny',
      maxUses: 1,
      feedbackBait: true,
      outcomes: [
        { chance: 0.2, effects: { reach: 35, trust: 3 }, text: 'The post hits the front page. Your server immediately begins to sweat. You gain 35 reach and a new understanding of load balancing.' },
        { chance: 0.18, effects: { trust: -4, reach: -18 }, text: 'The top comment is “cool project, but why?” You try to answer. You cannot. The thread moves on without you.' }
      ]
    },
    st_newsletter: {
      id: 'st_newsletter', app: 'distribution', source: 'NEWSLETTER', icon: '📬', kind: 'talk', cost: 1,
      title: 'Swap newsletter mentions',
      desc: 'You find a newsletter with 4,000 subscribers and a very specific opinion about productivity. You offer to mention them to your 11 subscribers. They say yes for some reason.',
      plain: 'Trade a mention with someone else’s audience.',
      effects: {},
      audience: { reach: 36, conv: 1 },
      risk: 'Their audience is mostly bots',
      maxUses: 2,
      feedbackBait: true,
      outcomes: [
        { chance: 0.18, effects: { reach: 14 }, text: 'The newsletter owner actually likes your product and writes a whole paragraph about it. You screenshot the paragraph. You will look at it later.' },
        { chance: 0.12, effects: { trust: -2 }, text: 'Half the clicks come from one IP address. You choose not to investigate. Growth is growth.' }
      ]
    },
    st_seo: {
      id: 'st_seo', app: 'distribution', source: 'SEO', icon: '🔎', kind: 'talk', cost: 2,
      title: 'Write the “Ultimate Guide”',
      desc: 'You write “The Ultimate Guide to [Category] in 2026.” It ranks on page 9, right below a forum post from 2004 and a competitor’s AI-generated listicle. You add “ultimate” twice more for luck.',
      plain: 'Write a search-friendly article that will bring visitors slowly, forever.',
      effects: { passiveReach: 3 },
      audience: { reach: 30, conv: 0.8 },
      risk: 'Slow burn',
      maxUses: 1,
      outcomes: [
        { chance: 0.18, effects: { passiveReach: 2 }, text: 'The article starts ranking for a long-tail keyword. Three people per day find you while searching for something adjacent. It is not nothing.' },
        { chance: 0.12, effects: { trust: -1 }, text: 'A competitor copies your article and outranks you within a week. Their version has a better stock photo.' }
      ]
    },
    st_tiktok: {
      id: 'st_tiktok', app: 'distribution', source: 'SHORT VIDEO', icon: '📱', kind: 'talk', cost: 1,
      title: 'Film a 12-second demo',
      desc: 'You film a demo with trending audio and captions. The algorithm decides your fate based on whether the first frame contains a face, a hook, and a reason to stop scrolling. You have two of the three.',
      plain: 'Make a short video about the product. The algorithm is a coin flip with opinions.',
      effects: {},
      audience: { reach: 46, conv: 0.55 },
      risk: 'Algorithm roulette',
      maxUses: 3,
      outcomes: [
        { chance: 0.15, effects: { reach: 55 }, text: 'The video gets 40,000 views. 39,900 people scroll past. 100 people click the link. 11 sign up. Three are real. This is called virality.' },
        { chance: 0.18, effects: { reach: -16, trust: -2 }, text: 'The video gets 12 views. One is your mom. One is you. The other 10 are bots with no taste.' }
      ]
    },

    /* ============ STARTUP: PRODUCT ============ */
    st_onboarding: {
      id: 'st_onboarding', app: 'product', source: 'PRODUCT', icon: '🚪', kind: 'code', cost: 1,
      title: 'Fix onboarding',
      desc: 'You remove three steps from onboarding. Users can now sign up before they remember why they wanted to. A new user completes the flow in 40 seconds and says “huh, that was easy.” You frame the quote.',
      plain: 'Make it easier for new people to start using the product.',
      effects: { product: 10, trust: 1 },
      risk: 'You might break signup',
      outcomes: [
        { chance: 0.18, effects: { product: 3 }, text: 'A user who abandoned signup last month comes back and finishes. They do not tell you. You see it in the analytics and quietly celebrate.' },
        { chance: 0.1, effects: { product: -2 }, text: 'You accidentally remove the password reset link. Two users notice immediately. One is your mom.' }
      ]
    },
    st_bug: {
      id: 'st_bug', app: 'product', source: 'PRODUCT', icon: '🩹', kind: 'code', cost: 1,
      title: 'Fix the data-loss bug',
      desc: 'You find the bug that deletes user data. It was a single missing comma. You fix it, deploy it, and tell no one. You feel like a boss. The comma feels nothing.',
      plain: 'Fix a serious bug before it makes people trust you less.',
      effects: { product: 13, trust: 7 },
      risk: 'One comma, infinite consequences',
      outcomes: [
        { chance: 0.12, effects: { product: -3, trust: -2 }, text: 'Your fix introduces a new bug. It only affects users whose names contain an apostrophe. Somewhere, O’Brien is furious.' },
        { chance: 0.18, effects: { trust: 3 }, text: 'A user emails “hey, whatever you did, it works now.” You save the email in a folder called “evidence.”' }
      ]
    },
    st_landing: {
      id: 'st_landing', app: 'product', source: 'PRODUCT', icon: '🎯', kind: 'code', cost: 1,
      title: 'Rewrite the landing page',
      desc: 'You change the headline from “Revolutionary Platform for Modern Teams” to “It does the thing.” Conversion improves immediately. A growth person asks if you can A/B test the word “the.”',
      plain: 'Make the website explain the product better so more visitors sign up.',
      effects: { product: 5, landingBoost: 0.04 },
      risk: 'Copywriting is a personality now',
      outcomes: [
        { chance: 0.18, effects: { landingBoost: 0.03 }, text: 'A visitor replies to your welcome email: “I finally understand what this does.” You print the email and tape it to your monitor.' },
        { chance: 0.1, effects: { trust: -1 }, text: 'You accidentally publish the lorem ipsum version for 20 minutes. Nobody notices. That is somehow worse.' }
      ]
    },
    st_integration: {
      id: 'st_integration', app: 'product', source: 'PRODUCT', icon: '🔌', kind: 'code', cost: 2,
      title: 'Build the Slack integration',
      desc: 'You build the integration everyone asked for. It takes two days and one existential crisis. Now the product can post to Slack, where it will be ignored with the same love as everything else.',
      plain: 'Connect the product to another tool people already use. This takes longer than it sounds.',
      effects: { product: 7, reach: 18, trust: 2 },
      risk: 'Two days, one API',
      outcomes: [
        { chance: 0.2, effects: { reach: 20, trust: 2 }, text: 'The integration gets mentioned in a Slack community with 8,000 members. You gain 20 reach and a deep appreciation for OAuth.' },
        { chance: 0.12, effects: { product: -2, trust: -1 }, text: 'The integration breaks whenever someone uses an emoji in a channel name. You add it to the list of things that are “technically fine.”' }
      ]
    }
  };

  /* Alternate descriptions. Each action keeps its original desc and gets three
     more, so repeat plays do not read like the same meeting twice. */
  const DESC_VARIANTS = {
    job_ping: [
      'Your badge says 47 unread. You reply to the three that matter and archive the rest. Archiving is a form of closure, allegedly.',
      'You spend the morning catching up on threads. Two decisions were made without you. You react with a thumbs-up so history records your participation.',
      'A channel named #random-firehose has 300 messages. You read all of them. This counts as visibility because someone sees the read receipt.'
    ],
    job_standup: [
      'You say “no blockers” while actively blocked by three people and a database. Nobody follows up. The meeting moves on.',
      'You describe yesterday in 40 seconds. A manager asks a follow-up question that turns it into 11 minutes. The standup is now a workshop.',
      'You unmute, forget what day it is, and say “same as yesterday.” Everyone nods. Nobody remembers yesterday.'
    ],
    job_meeting: [
      'The meeting could have been an email. It is now a recurring meeting with a pre-read email. Both are optional.',
      'You join a call titled “Quick Sync.” Forty-five minutes later, someone says “let’s take the rest offline.” The rest is your afternoon.',
      'You are added to a meeting about reducing meetings. The organizer asks everyone to prepare a slide. The slide deck has 22 slides.'
    ],
    job_email: [
      'You write a careful email, delete the exclamation points for professionalism, and add them back so nobody thinks you are angry.',
      'The thread has 31 replies and no decision. You add the 32nd reply: “+1.” Your legacy grows.',
      'You cc the person who should have been on the thread three weeks ago. They reply “looping in someone.” The loop expands.'
    ],
    job_tickets: [
      'You drag tickets across a board until it looks like progress. The board is the only thing that has ever believed in you.',
      'You close eight tickets: three duplicates, two bygones, and one that was actually fixed last quarter. Velocity is a visual art.',
      'A ticket titled “figure out what this ticket is” has been open since 2021. You assign it to yourself and immediately feel older.'
    ],
    job_docs: [
      'You open a blank doc and title it “Final_v3_REAL.” The doc becomes the source of truth until someone makes Final_v4.',
      'You write a decision doc nobody will read. In six months it will be cited in an argument by someone who also did not read it.',
      'You add a table of contents to a doc with three sections. The table is longer than the doc. This is called structure.'
    ],
    job_backlog: [
      'You sort the backlog by urgency. Everything is urgent. You sort it by vibes instead. The vibes are also urgent.',
      'You merge six tickets into one. It is now too large to estimate, too important to close, and too cursed to reopen.',
      'You label twelve tickets “P2.” A director asks why nothing is P0. You promote three tickets to P0. The board is now a hierarchy.'
    ],
    job_ship: [
      'You ship a feature behind a flag. The flag is off. In your heart, it is live.',
      'You open a PR, wait for reviews, address the comments, and merge. The feature works. This will not be mentioned in the all-hands.',
      'You write 1,400 lines of code and describe it as “small cleanup.” A reviewer asks if the cleanup is in the room with us.'
    ],
    job_review: [
      'You leave a comment that begins “not blocking, but…” Everyone knows it is blocking. The PR sits for two more days.',
      'You review 400 lines in nine minutes and approve. Later, production reviews them for you.',
      'You suggest a rename in a PR that has already been merged. The author replies with a single emoji. The emoji is not positive.'
    ],
    job_incident: [
      'The pager goes off. You join the bridge, discover a config change from three weeks ago, and fix it. You go back to bed at 3 a.m.',
      'Production is down. You are the only one awake. You restart something and the graph goes green. Nobody will remember this tomorrow.',
      'You type “have we tried turning it off and on again” into the incident channel as a joke. It works. It is now in the runbook.'
    ],
    st_group: [
      'You post the link in the group chat with “no pressure!!” Two friends heart it. One asks what it does. You write a paragraph. He leaves you on read.',
      'You tell the group chat about the product. Your friends are supportive, unemployed, or both. Their clicks are measured in vibes.',
      'You send a voice note explaining the product. It is four minutes long. Your friends reply with a single thumbs-up. The thumbs-up is not a metric.'
    ],
    st_thread: [
      'You post a build-in-public update with a graph that goes up and to the right. The graph is mostly labels.',
      'You write a thread about the journey. A stranger asks about pricing. You say “TBD” and feel the algorithm lose interest.',
      'You tweet “day 1 of building in public.” It is day 14. A reply asks why day 1 took two weeks. You call it a soft launch.'
    ],
    st_mom: [
      'Your mom shares the link with her book club. Three members sign up. One calls to ask why the app needs a password. You explain passwords.',
      'You call your mom. She is proud, confused, and already telling people. This is distribution with unconditional love.',
      'Your mom asks if the product is “on the Google.” You say yes. She tells her friend. Her friend becomes your most active user.'
    ],
    st_ph: [
      'You launch on Product Hunt. You prepare a first comment, a GIF, and a prayer. The prayer is the most technically sound part.',
      'Product Hunt day. You refresh the page every 90 seconds. A commenter named Chad asks about your go-to-market. You do not have one.',
      'You schedule the launch for 12:01 a.m. Pacific. You live in another time zone. You wake up at 3 a.m. to reply to a comment about your favicon.'
    ],
    st_hn: [
      'You post Show HN. Within an hour, someone has rewritten your architecture in the comments and called it a learning opportunity.',
      'You write “Show HN: a small tool for a specific problem.” The comments are 40% useful, 40% hostile, and 20% about Rust.',
      'You post on Hacker News and immediately mute notifications. The notifications find you anyway. They are in your inbox and your soul.'
    ],
    st_newsletter: [
      'You swap mentions with a newsletter that has 4,000 subscribers and strong opinions about inbox zero. You have 11 subscribers and a dream.',
      'You write a blurb for someone else’s newsletter. They write one for yours. Both audiences are mostly bots with excellent taste.',
      'The newsletter owner asks for a 50-word description. You send 400 words. They publish “a useful tool.” That is the whole campaign.'
    ],
    st_seo: [
      'You optimize an article for a keyword with 12 monthly searches. Two are you. You rank first anyway.',
      'You publish “The Ultimate Guide” and submit it to search engines. It enters the queue behind 40 million other ultimate guides.',
      'You add internal links, alt text, and a FAQ section. The article ranks on page nine. You celebrate page nine like it is the front page.'
    ],
    st_tiktok: [
      'You film a 12-second demo. The first second is a face. The second second is a hook. The remaining ten are you explaining the product to a camera.',
      'You post a short video with trending audio. It gets 200 views, 3 likes, and one comment asking if this is an ad. It is.',
      'You spend an hour editing a 12-second video. It gets 11 views. One is you. You watch it twice to improve the retention metric.'
    ],
    st_onboarding: [
      'You remove two fields and a checkbox from signup. Completion goes up. The checkbox is furious.',
      'You watch a new user try to sign up. They fail twice, then succeed. You remove the step that made them fail and feel like a wizard.',
      'You rewrite the empty state so it tells users what to do. Three users do it. You screenshot the funnel and send it to no one.'
    ],
    st_bug: [
      'The bug only affects users with an apostrophe in their name. You fix it. O’Brien can finally save his data.',
      'You trace the data-loss bug to a missing comma. One character has been deleting customer records. The comma has no comment.',
      'You reproduce the bug on the third try, fix it on the fourth, and deploy on the fifth. The sixth try is you checking if it is really fixed.'
    ],
    st_landing: [
      'You rewrite the headline from “platform” to “it does the thing.” Signups go up. A growth person asks if you tested the word “thing.”',
      'You remove three buzzwords from the landing page. Conversion improves. The buzzwords are now in a doc about brand voice.',
      'You add a screenshot of the actual product. It is the first time the landing page has contained the product. Conversion notices.'
    ],
    st_integration: [
      'You build the Slack integration. It posts a notification every time something happens. Something happens constantly. Everyone mutes it.',
      'You spend two days on OAuth so the product can live where your users already are. The users are in Slack, ignoring the integration.',
      'The integration works in staging. In production it works for everyone except the one customer who asked for it. You add that to the list.'
    ]
  };

  Object.keys(DESC_VARIANTS).forEach(function (id) {
    const action = ACTIONS[id];
    if (!action) return;
    action.descs = [action.desc].concat(DESC_VARIANTS[id]);
  });

  const FEEDBACK_POOL = [
    {
      id: 'fb_dark', title: 'Dark mode', type: 'feature', icon: '🌙', effort: 1,
      desc: '“I’d use this if it had dark mode. My eyes are very sensitive and my apartment is very dark.”',
      promised: [16, 34], effects: { product: 7 },
      vaporChance: 0.2, vaporText: 'It turns out the dark mode people were mostly just nocturnal. They have gone back to sleep.'
    },
    {
      id: 'fb_mobile', title: 'A mobile app', type: 'channel', icon: '📱', effort: 2,
      desc: '“I only use apps. I have never opened a website. I am not sure websites exist.”',
      promised: [26, 46], effects: { product: 6, reach: 20 },
      vaporChance: 0.22, vaporText: 'The mobile users installed the app, opened it once, and immediately asked for a desktop version.'
    },
    {
      id: 'fb_slack', title: 'Slack integration', type: 'integration', icon: '💬', effort: 2,
      desc: '“I’d use it every day if it lived in Slack. I live in Slack. I have a Slack for my Slack.”',
      promised: [20, 38], effects: { product: 6, reach: 16 },
      vaporChance: 0.2, vaporText: 'The Slack integration shipped. It now sends one notification per day. Everyone mutes it.'
    },
    {
      id: 'fb_ai', title: 'Add AI', type: 'feature', icon: '🤖', effort: 2,
      desc: '“This is cool, but can you add AI? I don’t know what it would do, but I’d use it if it had AI.”',
      promised: [24, 42], effects: { product: 3, trust: -1 },
      vaporChance: 0.38, vaporText: 'You added AI. Three people tried it. Two asked why it was slower. The third asked if it could write their emails. It cannot.'
    },
    {
      id: 'fb_export', title: 'CSV export', type: 'feature', icon: '📤', effort: 1,
      desc: '“I love it, but I need to export my data. I have no plans to leave. I just like knowing I could.”',
      promised: [14, 28], effects: { product: 8, trust: 2 },
      vaporChance: 0.14, vaporText: 'The CSV export shipped. Most of the promised users downloaded a file and never opened it. Freedom is a spreadsheet.'
    },
    {
      id: 'fb_calendar', title: 'Calendar sync', type: 'integration', icon: '📅', effort: 2,
      desc: '“I’d switch if it synced with my calendar. My calendar is the only source of truth in my life.”',
      promised: [18, 32], effects: { product: 7, reach: 12 },
      vaporChance: 0.24, vaporText: 'Calendar sync works. The promised users are too busy to try it. Their calendars are full of meetings about trying things.'
    },
    {
      id: 'fb_api', title: 'A public API', type: 'feature', icon: '🔌', effort: 2,
      desc: '“I’d build on top of this if there were an API. I have an idea. I will not tell you what it is.”',
      promised: [12, 26], effects: { product: 6, reach: 14 },
      vaporChance: 0.32, vaporText: 'You shipped the API. One developer signed up, called it “promising,” and disappeared into a hackathon.'
    },
    {
      id: 'fb_free', title: 'A free tier', type: 'feature', icon: '🆓', effort: 1,
      desc: '“I’d definitely use this if it were free. I would also probably not use it.”',
      promised: [30, 50], effects: { product: 2, trust: 3 },
      vaporChance: 0.34, vaporText: 'The free tier launched. Signups doubled. Usage did not. You have acquired 23 people who enjoy owning an account.'
    },
    {
      id: 'fb_theme', title: 'Custom themes', type: 'feature', icon: '🎨', effort: 1,
      desc: '“The product is great. I just need to make it pink. Not for work. For me.”',
      promised: [10, 22], effects: { product: 4, trust: 1 },
      vaporChance: 0.2, vaporText: 'Custom themes shipped. Four users made everything pink. One made it unreadable. That one is still active.'
    },
    {
      id: 'fb_offline', title: 'Offline mode', type: 'feature', icon: '✈️', effort: 2,
      desc: '“I work on planes. If it worked offline, I’d use it constantly. I am on a plane right now.”',
      promised: [15, 30], effects: { product: 8, trust: 2 },
      vaporChance: 0.25, vaporText: 'Offline mode shipped. The people who asked for it are still on planes. They will sync eventually. Probably.'
    }
  ];

  const JOB_EVENTS = [
    {
      id: 'ev_coffee', icon: '☕', title: 'The coffee machine works',
      text: 'A small miracle. You drink a free latte and feel briefly optimistic about your career.',
      effects: { reputation: 2 }, when: () => true
    },
    {
      id: 'ev_reorg', icon: '🔄', title: 'Surprise reorg',
      text: 'Your team is now part of a new org called “Growth Platforms.” Your new manager has a favorite framework and a standing meeting.',
      effects: { visibility: -5, process: 2 }, when: () => true
    },
    {
      id: 'ev_ci', icon: '🧨', title: 'CI is red',
      text: 'Nobody knows why. It has been red since Tuesday. A senior engineer says “it’s probably flaky.” It is not flaky. It is a warning.',
      effects: { impact: -2 }, when: () => true
    },
    {
      id: 'ev_credit_low', icon: '🫥', title: 'Credit where it isn’t due',
      text: 'Someone presents your work in the all-hands. They mispronounce your name. You are technically visible. Technically.',
      effects: { impact: -2, reputation: -3 }, when: (s) => s.stats.visibility < 40
    },
    {
      id: 'ev_credit_high', icon: '🌟', title: 'Executive visibility',
      text: 'Your manager mentions your work in the all-hands. A director reacts with a thumbs-up. The thumb is worth more than your last three PRs.',
      effects: { reputation: 4, visibility: 4 }, when: (s) => s.stats.visibility >= 40
    },
    {
      id: 'ev_donuts', icon: '🍩', title: 'Donuts in the kitchen',
      text: 'Someone brought donuts. There is one left. It is the one nobody wants. You eat it anyway. Team morale improves by a rounding error.',
      effects: { reputation: 2 }, when: () => true
    },
    {
      id: 'ev_skip', icon: '🕵️', title: 'Skip-level ambush',
      text: 'A skip-level asks what you do all day. You say “a bit of everything.” They nod slowly and write something down.',
      effects: { reputation: 3 }, when: (s) => s.stats.visibility >= 45
    },
    {
      id: 'ev_skip_low', icon: '🕵️', title: 'Skip-level ambush',
      text: 'A skip-level asks what you do all day. You say “a bit of everything.” They nod slowly and write something down. You do not like the writing.',
      effects: { reputation: -2 }, when: (s) => s.stats.visibility < 45
    },
    {
      id: 'ev_recruiter', icon: '📞', title: 'A recruiter slides in',
      text: 'They say you are “perfect for a role that doesn’t exist yet.” You feel desired for 11 seconds. Then you remember the equity vesting schedule.',
      effects: { reputation: 1 }, when: () => true
    },
    {
      id: 'ev_old_ticket', icon: '🦴', title: 'Ancient ticket found',
      text: 'A ticket from 2019 is still open. You close it. Nobody notices. You feel like an archaeologist.',
      effects: { process: 2, reputation: 1 }, when: () => true
    },
    {
      id: 'ev_long_standup', icon: '🕰️', title: 'Standup runs long',
      text: 'Standup is 38 minutes. You lose the will to ship. The meeting ends with “let’s take the rest offline.” The rest is your entire day.',
      effects: { visibility: 2, impact: -1 }, when: () => true
    },
    {
      id: 'ev_promo_high', icon: '📋', title: 'Promo committee convenes',
      text: 'They ask for “more scope.” You point at the roadmap. They blink. One of them writes “strong IC” in a document you will never see.',
      effects: { reputation: 3 }, when: (s) => s.stats.impact >= 50
    },
    {
      id: 'ev_promo_low', icon: '📋', title: 'Promo committee convenes',
      text: 'They ask for “more impact.” You point at your fourteen open tickets. They blink. One of them writes “needs visibility” in a document you will never see.',
      effects: { reputation: -3 }, when: (s) => s.stats.impact < 50
    },
    {
      id: 'ev_wifi', icon: '📡', title: 'The Wi-Fi dies',
      text: 'The office Wi-Fi goes down for 20 minutes. You experience a brief, terrifying moment of silence. Then you remember you have 47 unread messages on your phone.',
      effects: { process: -1, visibility: -1 }, when: () => true
    },
    {
      id: 'ev_laptop', icon: '💻', title: 'Laptop fan goes brrr',
      text: 'Your laptop fan sounds like a tiny helicopter. IT says it is “within spec.” You now work next to a tiny helicopter.',
      effects: { impact: -1 }, when: () => true
    },
    {
      id: 'ev_meeting_cancel', icon: '🎉', title: 'A meeting is cancelled',
      text: 'You gain 30 minutes and lose the ability to focus. You spend the time reading a document about focus.',
      effects: { reputation: 1 }, when: () => true
    }
  ];

  const STARTUP_EVENTS = [
    {
      id: 'ev_reddit_high', icon: '👽', title: 'Someone posts you on Reddit',
      text: 'A stranger shares your product with the caption “this is actually kind of useful.” The comments are 60% nice, 40% asking about your stack.',
      effects: { reach: 18, users: 3 }, when: (s) => s.stats.product >= 45
    },
    {
      id: 'ev_reddit_low', icon: '👽', title: 'Someone posts you on Reddit',
      text: 'A stranger shares your product with the caption “this is actually kind of useful.” The top comment is “it broke when I clicked the button.”',
      effects: { reach: 8, trust: -3 }, when: (s) => s.stats.product < 45
    },
    {
      id: 'ev_competitor', icon: '🥊', title: 'A competitor launches',
      text: 'They raised $20 million to do the same thing, worse, with a better landing page. Their CEO says “we’re not competitors, we’re complementary.” You are not.',
      effects: { trust: -3 }, when: () => true
    },
    {
      id: 'ev_mom', icon: '👩', title: 'Your mom made another account',
      text: 'She wanted to “help with the metrics.” You explain that active users have to actually use the product. She asks what “active” means. You change the subject.',
      effects: { users: 1 }, when: () => true
    },
    {
      id: 'ev_bill', icon: '🧾', title: 'The server bill arrives',
      text: 'It is $43. You pay it with optimism. Your runway is now 29 days and one very supportive parent.',
      effects: {}, when: () => true
    },
    {
      id: 'ev_vc', icon: '🕶️', title: 'A VC says “love the space”',
      text: 'They ask for your deck, your metrics, and your “vision for the next decade.” They do not invest. They do follow you on LinkedIn.',
      effects: { trust: 2 }, when: () => true
    },
    {
      id: 'ev_tuesday_bug', icon: '🗓️', title: 'A bug that only happens on Tuesdays',
      text: 'A user reports that the app breaks every Tuesday. You cannot reproduce it. It is Tuesday. You close the ticket and hope for Wednesday.',
      effects: { product: -2 }, when: () => true
    },
    {
      id: 'ev_hn_comment', icon: '💬', title: 'A Hacker News commenter speaks',
      text: '“This is just a CRUD app with a landing page.” You check. They are right. You add “AI-powered” to the landing page.',
      effects: { trust: -2 }, when: () => true
    },
    {
      id: 'ev_newsletter', icon: '📰', title: 'A tiny newsletter features you',
      text: 'It has 300 subscribers and a very specific audience. Twelve people click. One signs up. He immediately emails a feature request. This is growth.',
      effects: { reach: 12, users: 1 }, when: () => true
    },
    {
      id: 'ev_churn', icon: '🚪', title: 'Two users churn',
      text: 'One left a survey response: “It’s fine.” The other did not leave a response. You spend an hour analyzing the difference.',
      effects: { users: -2, trust: -1 }, when: (s) => s.stats.users > 20
    },
    {
      id: 'ev_influencer', icon: '🤳', title: 'An influencer offers a shoutout',
      text: 'They have 12 followers and want equity. You say no. They post about how founders are “gatekeepers.” You gain 8 reach and a headache.',
      effects: { reach: 8 }, when: () => true
    },
    {
      id: 'ev_downtime', icon: '🔥', title: 'The hug of death',
      text: 'Your site goes down for 40 minutes. Your uptime graph looks like a cliff. A user emails “is it down?” You reply “we’re aware.” You are not aware of anything.',
      effects: { trust: -4, users: -2 }, when: (s) => s.stats.reach >= 60 && s.stats.product < 50
    },
    {
      id: 'ev_support', icon: '📨', title: 'A user needs support',
      text: '“How do I export my data?” You do not have export. You mark it as “planned.” You have never planned it. It is now planned.',
      effects: { trust: -2 }, when: () => true
    },
    {
      id: 'ev_praise', icon: '💚', title: 'A real user says something nice',
      text: '“Honestly, this saved me an hour today.” You screenshot it. You look at it for longer than is professionally necessary. The product is working.',
      effects: { trust: 3 }, when: (s) => s.stats.product >= 55
    },
    {
      id: 'ev_chad', icon: '🧑‍💼', title: 'Chad has thoughts',
      text: 'Chad from Product Hunt emails to say he “sees a lot of potential here” and would love to “jump on a quick call.” There is no call. There is only Chad.',
      effects: {}, when: () => true
    }
  ];

  root.JVSData = {
    TRACKS,
    ACTIONS,
    FEEDBACK_POOL,
    JOB_EVENTS,
    STARTUP_EVENTS
  };
})(typeof window !== 'undefined' ? window : globalThis);
