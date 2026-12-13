const FALLBACK_VERSION = '1.1.25';
const REPO = 'yframed/TradingJournal-releases';
const LATEST_PAGE = `https://github.com/${REPO}/releases/latest`;
const FALLBACK_EXE = `${LATEST_PAGE}/download/TradingJournal-Setup-${FALLBACK_VERSION}.exe`;
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;

function setDownloadTarget(url) {
  for (const el of document.querySelectorAll('[data-download-link]')) {
    el.setAttribute('href', url);
  }
}

async function hydrateDownloadLinks() {
  setDownloadTarget(FALLBACK_EXE);
  try {
    const res = await fetch(API_URL, { headers: { accept: 'application/vnd.github+json' } });
    if (!res.ok) return;
    const rel = await res.json();
    const assets = rel.assets || [];
    const exe = assets.find((a) => /^TradingJournal-Setup-.*\.exe$/i.test(a.name));
    const zip = assets.find((a) => /^TradingJournal-.*\.zip$/i.test(a.name));
    if (exe?.browser_download_url) setDownloadTarget(exe.browser_download_url);

    const zipBtn = document.getElementById('zip-download-link');
    if (zipBtn && zip?.browser_download_url) {
      zipBtn.setAttribute('href', zip.browser_download_url);
      zipBtn.hidden = false;
    }
  } catch {
    // Keep static fallback URL pointing cleanly to the latest installer.
  }
}

/* Interactive Chart Review samples */
const CHART_SAMPLES = {
  winner: {
    pnl: '+$640.00',
    pnlClass: 'k-val pos mono',
    pnlSub: '+3.1R captured',
    grade: 'A+',
    badgeWarn: false,
    gradeSub: 'All rules met',
    fomo: '12 / 100',
    fomoClass: 'k-val pos mono',
    fomoSub: 'Clean entry',
    symbol: 'SPY 600C',
    setup: 'Breakout',
    setupClass: 'badge purple',
    frames: {
      '5m': {
        line: 'M0 78 C 44 74, 86 68, 128 60 C 166 53, 198 46, 232 34 C 272 22, 320 20, 380 12',
        levelY: 56,
        entry: [188, 48],
        exit: [338, 16],
      },
      '15m': {
        line: 'M0 74 C 48 70, 82 74, 126 64 C 166 56, 198 58, 232 42 C 268 25, 314 18, 380 14',
        levelY: 54,
        entry: [212, 50],
        exit: [336, 18],
      },
      '1h': {
        line: 'M0 80 C 60 76, 118 68, 174 62 C 224 55, 272 44, 326 28 C 350 22, 366 19, 380 16',
        levelY: 60,
        entry: [214, 54],
        exit: [344, 22],
      },
    },
    checks: [
      { cls: 'pos', text: 'Closed candle confirmed above prior day high' },
      { cls: 'pos', text: 'Bollinger Bands expanding (+34% above 20-bar low)' },
      { cls: 'pos', text: 'Captured 82% of the post-entry extension' },
    ],
  },
  chased: {
    pnl: '-$185.00',
    pnlClass: 'k-val neg mono',
    pnlSub: '-1.0R stopped',
    grade: 'C',
    badgeWarn: true,
    gradeSub: 'Stretched entry',
    fomo: '78 / 100',
    fomoClass: 'k-val neg mono',
    fomoSub: 'High FOMO risk',
    symbol: 'NVDA 140P',
    setup: 'Reversal',
    setupClass: 'badge warn',
    frames: {
      '5m': {
        line: 'M0 24 C 52 28, 98 38, 148 56 C 188 70, 226 66, 266 48 C 304 34, 340 28, 380 24',
        levelY: 42,
        entry: [188, 66],
        exit: [272, 46],
      },
      '15m': {
        line: 'M0 32 C 58 34, 112 46, 168 64 C 212 76, 256 60, 304 42 C 336 30, 360 28, 380 26',
        levelY: 44,
        entry: [198, 70],
        exit: [298, 44],
      },
      '1h': {
        line: 'M0 40 C 66 42, 130 50, 186 58 C 238 64, 286 52, 336 38 C 358 34, 370 30, 380 28',
        levelY: 46,
        entry: [204, 60],
        exit: [314, 43],
      },
    },
    checks: [
      { cls: 'warn', text: 'Entered extended far below the 5m 20 EMA' },
      { cls: 'warn', text: 'Climax volume spike appeared right before the bounce' },
      { cls: 'pos', text: 'Honored your max stop rule and exited cleanly' },
    ],
  },
};

let activeSample = 'winner';
let activeTf = '15m';

function renderChartPreview() {
  const s = CHART_SAMPLES[activeSample];
  const f = s.frames[activeTf];
  const el = (id) => document.getElementById(id);

  el('pv-pnl').textContent = s.pnl;
  el('pv-pnl').className = s.pnlClass;
  el('pv-pnl-sub').textContent = s.pnlSub;

  el('pv-grade').textContent = s.grade;
  el('pv-grade-sub').textContent = s.gradeSub;
  el('pv-fomo').textContent = s.fomo;
  el('pv-fomo').className = s.fomoClass;
  el('pv-fomo-sub').textContent = s.fomoSub;

  const badge = el('pv-badge');
  badge.textContent = s.grade;
  badge.classList.toggle('warn', s.badgeWarn);

  el('pv-symbol').textContent = s.symbol;
  const setup = el('pv-setup');
  setup.textContent = s.setup;
  setup.className = s.setupClass;

  el('pv-line').setAttribute('d', f.line);
  el('pv-area').setAttribute('d', `${f.line} L 380 96 L 0 96 Z`);
  el('pv-level').setAttribute('y1', f.levelY);
  el('pv-level').setAttribute('y2', f.levelY);

  const [ex, ey] = f.entry;
  const [xx, xy] = f.exit;
  el('pv-entry').setAttribute('cx', ex);
  el('pv-entry').setAttribute('cy', ey);
  el('pv-entry-ring').setAttribute('cx', ex);
  el('pv-entry-ring').setAttribute('cy', ey);
  el('pv-exit').setAttribute('cx', xx);
  el('pv-exit').setAttribute('cy', xy);
  el('pv-exit-ring').setAttribute('cx', xx);
  el('pv-exit-ring').setAttribute('cy', xy);

  el('pv-checks').replaceChildren(
    ...s.checks.map((item) => {
      const li = document.createElement('li');
      const dot = document.createElement('span');
      dot.className = `dot-ind ${item.cls}`;
      const txt = document.createElement('span');
      txt.textContent = item.text;
      li.append(dot, txt);
      return li;
    }),
  );
}

/* FOMO Check tab */
const FOMO_DATA = {
  calm: {
    title: 'Disciplined Pullback Entry',
    score: '14',
    scoreClass: 'mono fomo-num pos',
    tag: 'Low Risk',
    tagClass: 'badge',
    barWidth: '14%',
    barHigh: false,
    note: 'Entered within 0.4 ATR of the 5m 20 EMA after a 2-bar rest, risking normal size.',
    checks: [
      { cls: 'pos', text: 'Distance from 5m 20 EMA: normal (+0.4 ATR)' },
      { cls: 'pos', text: 'No climax volume exhaustion spike at entry' },
      { cls: 'pos', text: 'Position size matched your baseline risk' },
    ],
  },
  tilt: {
    title: 'Chased Green Candle After Loss',
    score: '82',
    scoreClass: 'mono fomo-num neg',
    tag: 'High FOMO',
    tagClass: 'badge warn',
    barWidth: '82%',
    barHigh: true,
    note: 'Entered 4 minutes after a losing trade into extended resistance with 1.8x normal contracts.',
    checks: [
      { cls: 'warn', text: 'Stretched +1.9 ATR above the 5m 20 EMA on bar 5' },
      { cls: 'warn', text: 'Revenge-sized (+80% contracts right after a red trade)' },
      { cls: 'warn', text: 'Entered directly underneath prior day high' },
    ],
  },
};

function renderFomoMode(mode) {
  const d = FOMO_DATA[mode];
  const el = (id) => document.getElementById(id);
  el('fomo-title').textContent = d.title;
  el('fomo-score').textContent = d.score;
  el('fomo-score').className = d.scoreClass;
  el('fomo-tag').textContent = d.tag;
  el('fomo-tag').className = d.tagClass;
  const bar = el('fomo-bar');
  bar.style.width = d.barWidth;
  bar.classList.toggle('is-high', d.barHigh);
  el('fomo-note').textContent = d.note;
  el('fomo-checks').replaceChildren(
    ...d.checks.map((item) => {
      const li = document.createElement('li');
      const dot = document.createElement('span');
      dot.className = `dot-ind ${item.cls}`;
      const txt = document.createElement('span');
      txt.textContent = item.text;
      li.append(dot, txt);
      return li;
    }),
  );
}

/* Playbook tab */
const PLAYBOOK_DATA = {
  breakout: {
    title: 'Breakout Setup',
    grade: 'Avg Grade A',
    desc: 'Price pushes cleanly through a well-tested high or low with rising volume and holds above the level on closed candles.',
    exp: '+1.8R',
    expPos: true,
    win: '9:45 – 11:30 ET',
    trap: 'Chasing bar 4+',
  },
  pullback: {
    title: 'Pullback Setup',
    grade: 'Avg Grade A-',
    desc: 'In an active trend, price dips smoothly into rising EMA, VWAP, or reclaimed support before resuming direction.',
    exp: '+1.5R',
    expPos: true,
    win: '10:00 – 13:30 ET',
    trap: 'Catching falling knives',
  },
  reversal: {
    title: 'Reversal Setup',
    grade: 'Avg Grade C+',
    desc: 'An overextended move stalls at a key level and prints clear confirmation in the opposite direction.',
    exp: '-0.2R',
    expPos: false,
    win: 'Wait for close',
    trap: 'Guessing tops early',
  },
  range: {
    title: 'Range Setup',
    grade: 'Avg Grade B+',
    desc: 'Price rotates predictably between clear support and resistance while volatility stays balanced.',
    exp: '+1.2R',
    expPos: true,
    win: '11:00 – 14:45 ET',
    trap: 'Holding through break',
  },
};

function renderPlaybook(key) {
  const p = PLAYBOOK_DATA[key];
  const el = (id) => document.getElementById(id);
  el('pb-title').textContent = p.title;
  el('pb-grade').textContent = p.grade;
  el('pb-desc').textContent = p.desc;
  const expEl = el('pb-exp');
  expEl.textContent = p.exp;
  expEl.className = p.expPos ? 'pos mono' : 'neg mono';
  el('pb-win').textContent = p.win;
  el('pb-trap').textContent = p.trap;
}

/* Interactive 4-Step Workflow */
const WORKFLOW_DATA = {
  import: {
    pill: 'Automatic Import',
    heading: 'Pull fills straight from Schwab or drop statement exports',
    body: 'Multi-leg spreads, rolled contracts, and partial scale-outs are matched into clean round-trip trades automatically — along with live account balance tracking.',
    bullets: [
      'Supports Schwab Developer sync, Transactions CSV, and thinkorswim statements',
      'Splits verticals, condors, and multi-leg fills cleanly into individual legs',
      'Preserves every historical trade even when you import fresh weeks',
    ],
    stat: '100%',
    statSub: 'Round-trips rebuilt with entry, exits, fees, and hold duration',
  },
  chart: {
    pill: 'Zero Hindsight Bias',
    heading: 'Every chart indicator is evaluated strictly at entry time',
    body: 'Instead of judging a setup using candles that appeared later, TradingJournal freezes price action on closed bars right before your fill across 2m to weekly views.',
    bullets: [
      'Bollinger Bands, VWAP, moving averages, and key multi-day support/resistance',
      'Candle pattern detection across lower and higher timeframes simultaneously',
      'Play-by-play timeline showing max gain, drawdown, and exit capture',
    ],
    stat: '8',
    statSub: 'Timeframes analyzed simultaneously from 2-minute scalps to weekly swings',
  },
  grade: {
    pill: 'Transparent Scoring',
    heading: 'Fair A+ to F grades paired with FOMO chasing protection',
    body: 'Near misses receive partial credit instead of harsh cliff drops, so good execution shows clearly alongside areas worth tightening up.',
    bullets: [
      'Combines technical setup rules, risk % of account, R-multiple, and manual checks',
      'Flags extended chasing, revenge sizing, and resistance entries immediately',
      'Every threshold and weight stays completely editable in Settings',
    ],
    stat: '0–100',
    statSub: 'Live FOMO pressure score calibrated to your personal risk rules',
  },
  coach: {
    pill: 'Actionable Analysis',
    heading: 'See what is actually improving week over week',
    body: 'Compare recent performance against prior weeks with spotlighted Good Trades, Overall Wins, and calm suggestions — without noisy red alarm banners.',
    bullets: [
      'Recognizes when disciplined risk-taking is paying off cleanly',
      'Tracks performance per Playbook setup so winners stand out fast',
      'Syncs privately over home Wi-Fi to your iPhone for review anywhere',
    ],
    stat: 'Wi-Fi',
    statSub: 'End-to-end encrypted desktop-to-iPhone sync with zero cloud accounts',
  },
};

function setWorkflowStep(key) {
  const d = WORKFLOW_DATA[key];
  const detail = document.getElementById('wf-detail');
  if (!d || !detail) return;
  detail.classList.add('is-switching');
  window.setTimeout(() => {
    document.getElementById('wf-pill').textContent = d.pill;
    document.getElementById('wf-heading').textContent = d.heading;
    document.getElementById('wf-body').textContent = d.body;
    document.getElementById('wf-big-stat').textContent = d.stat;
    document.getElementById('wf-sub-stat').textContent = d.statSub;
    document.getElementById('wf-bullets').replaceChildren(
      ...d.bullets.map((line) => {
        const li = document.createElement('li');
        li.textContent = line;
        return li;
      }),
    );
    detail.classList.remove('is-switching');
  }, 150);
}

/* Event wiring */
function wireTabs() {
  document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.previewMode;
      document.querySelectorAll('[data-preview-mode]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('[data-preview-panel]').forEach((p) => {
        p.hidden = p.dataset.previewPanel !== mode;
      });
    });
  });

  document.querySelectorAll('[data-tf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTf = btn.dataset.tf;
      document.querySelectorAll('[data-tf]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderChartPreview();
    });
  });

  document.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSample = btn.dataset.sample;
      document.querySelectorAll('[data-sample]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderChartPreview();
    });
  });

  document.querySelectorAll('[data-fomo-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-fomo-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderFomoMode(btn.dataset.fomoMode);
    });
  });

  document.querySelectorAll('[data-pb]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-pb]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderPlaybook(btn.dataset.pb);
    });
  });

  document.querySelectorAll('[data-wf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-wf]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      setWorkflowStep(btn.dataset.wf);
    });
  });

  document.querySelectorAll('[data-dl-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.dlMode;
      document.querySelectorAll('[data-dl-mode]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('[data-dl-panel]').forEach((p) => {
        p.hidden = p.dataset.dlPanel !== mode;
      });
    });
  });
}

function wireCopyButton() {
  const btn = document.getElementById('copy-ps');
  const code = document.getElementById('ps-cmd');
  if (!btn || !code) return;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent || '');
      btn.textContent = 'Copied ✓';
      window.setTimeout(() => {
        btn.textContent = 'Copy';
      }, 1800);
    } catch {}
  });
}

function wireSpotlightAndReveal() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveals = document.querySelectorAll('.reveal');
  if (reduced || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' },
    );
    reveals.forEach((el) => io.observe(el));
  }

  if (!reduced) {
    document.querySelectorAll('.spotlight-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });
  }
}

function wireExpandableCards() {
  document.querySelectorAll('.expandable-card').forEach((card) => {
    const toggle = () => {
      const next = !card.classList.contains('is-expanded');
      card.classList.toggle('is-expanded', next);
      card.setAttribute('aria-expanded', String(next));
      const glimpse = card.querySelector('.card-glimpse');
      if (glimpse) glimpse.setAttribute('aria-hidden', String(!next));
    };
    card.addEventListener('click', toggle);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });
}

wireTabs();
wireCopyButton();
wireExpandableCards();
wireSpotlightAndReveal();
void hydrateDownloadLinks();
