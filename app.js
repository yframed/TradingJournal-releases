const FALLBACK_VERSION = '1.1.50';
const REPO = 'yframed/TradingJournal-releases';
const LATEST_PAGE = `https://github.com/${REPO}/releases/latest`;
const FALLBACK_EXE = `https://github.com/${REPO}/releases/download/installer/TradingJournal-Installer.exe`;
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const LANG_KEY = 'tj-site-lang';
/* Download access code: only a salted SHA-256 of it lives here (change it with `npm run site:code`). */
const CODE_HASH = '1f7eda63a1e9a25b91092f149e4464ba361550e9decedc7a1922f2e71c22c6cc';
const UNLOCK_KEY = 'tj-site-unlock';
const GATE_TEXT = {
  en: { wrong: 'That code is not right. Check it and try again.', wait: 'Too many tries. Wait a few seconds.', ok: 'Unlocked. Your download is ready below.' },
  es: { wrong: 'Ese código no es correcto. Revísalo e inténtalo de nuevo.', wait: 'Demasiados intentos. Espera unos segundos.', ok: 'Desbloqueado. Tu descarga está lista abajo.' },
};
let downloadUrl = FALLBACK_EXE;
const isUnlocked = () => document.documentElement.hasAttribute('data-unlocked');
const normalizeCode = (v) => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function setDownloadTarget(url) {
  downloadUrl = url;
  // Until the code is entered every download button leads to the code box instead of the file.
  for (const el of document.querySelectorAll('[data-download-link]')) {
    el.setAttribute('href', isUnlocked() ? url : '#download');
  }
}

function unlockDownloads() {
  document.documentElement.setAttribute('data-unlocked', '');
  setDownloadTarget(downloadUrl);
}

/** The code box: compares a salted hash of what was typed, so the code itself is never in the page. */
/** Screenshot gallery: click a picture to enlarge it in a dialog (Esc closes it and focus goes back to the picture). */
function wireShots() {
  const dlg = document.getElementById('shot-dialog');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const big = document.getElementById('shot-big');
  const title = document.getElementById('shot-title');
  let opener = null;
  document.querySelectorAll('.shot-open').forEach((btn) => {
    btn.addEventListener('click', () => {
      const img = btn.querySelector('img');
      const cap = btn.closest('figure')?.querySelector('figcaption strong');
      opener = btn;
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      title.textContent = cap?.textContent ?? '';
      dlg.showModal();
    });
  });
  const close = () => dlg.close();
  document.getElementById('shot-close')?.addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // click on the dark backdrop
  dlg.addEventListener('close', () => { big.removeAttribute('src'); opener?.focus(); });
}

/** Phones: send yourself the link so the PC can download it. */
function wireCopyLink() {
  const btn = document.getElementById('copy-page-link');
  const msg = document.getElementById('copy-link-msg');
  if (!btn || !msg) return;
  btn.addEventListener('click', async () => {
    const url = location.href.split('#')[0];
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {}
    if (!ok && navigator.share) {
      try {
        await navigator.share({ url, title: 'TradingJournal' });
        ok = true;
      } catch {}
    }
    const es = activeLang === 'es';
    msg.textContent = ok ? (es ? 'Enlace copiado.' : 'Link copied.') : es ? 'No se pudo copiar. Mantén pulsado el enlace de la barra de direcciones.' : 'Could not copy. Press and hold the address bar link.';
  });
}

/**
 * Tabs: link every tab to its panel, keep one tab in the tab order and move between them with the arrow keys,
 * Home and End (the pattern screen readers and keyboard users expect from role="tablist").
 */
function enhanceTabs() {
  const groups = [
    { tab: '[data-preview-mode]', tabKey: 'previewMode', panel: '[data-preview-panel]', panelKey: 'previewPanel', name: 'pv' },
    { tab: '[data-dl-mode]', tabKey: 'dlMode', panel: '[data-dl-panel]', panelKey: 'dlPanel', name: 'dl' },
    { tab: '[data-wf]', tabKey: 'wf', panel: '#wf-detail', panelKey: null, name: 'wf' },
  ];
  for (const g of groups) {
    const tabs = [...document.querySelectorAll(g.tab)];
    if (!tabs.length) continue;
    const panels = [...document.querySelectorAll(g.panel)];
    tabs.forEach((tab, i) => {
      tab.id ||= `tab-${g.name}-${i}`;
      const panel = g.panelKey ? panels.find((p) => p.dataset[g.panelKey] === tab.dataset[g.tabKey]) : panels[0];
      if (panel) {
        panel.id ||= `panel-${g.name}-${g.panelKey ? tab.dataset[g.tabKey] : 'main'}`;
        panel.setAttribute('role', 'tabpanel');
        tab.setAttribute('aria-controls', panel.id);
        if (g.panelKey) panel.setAttribute('aria-labelledby', tab.id);
        panel.tabIndex = 0;
      }
    });
    const sync = () => {
      const sel = tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0];
      tabs.forEach((t) => (t.tabIndex = t === sel ? 0 : -1));
      if (!g.panelKey && panels[0]) panels[0].setAttribute('aria-labelledby', sel.id);
    };
    sync();
    const mo = new MutationObserver(sync);
    tabs.forEach((t) => mo.observe(t, { attributes: true, attributeFilter: ['aria-selected'] }));
    tabs[0].parentElement.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const key = e.key;
      let next = -1;
      if (key === 'ArrowRight' || key === 'ArrowDown') next = (i + 1) % tabs.length;
      else if (key === 'ArrowLeft' || key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
      else if (key === 'Home') next = 0;
      else if (key === 'End') next = tabs.length - 1;
      if (next < 0) return;
      e.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    });
  }
}

const LOCK_TEXT = {
  en: { wrong: 'That password is not right.', wait: 'Too many tries. Wait a moment and try again.' },
  es: { wrong: 'Esa contraseña no es correcta.', wait: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.' },
};

/** Whole-site password lock (soft: this is a static site, so it keeps casual visitors out rather than being real security). */
function wireSiteLock() {
  const form = document.getElementById('site-lock-form');
  const hash = document.querySelector('meta[name="site-lock"]')?.content;
  if (!form || !hash) return;
  const input = document.getElementById('site-lock-input');
  const msg = document.getElementById('site-lock-msg');
  let fails = 0;
  let lockedUntil = 0;
  const say = (kind) => {
    msg.textContent = LOCK_TEXT[activeLang === 'es' ? 'es' : 'en'][kind];
    msg.dataset.kind = kind;
  };
  if (document.documentElement.hasAttribute('data-locked')) setTimeout(() => input.focus(), 50);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (Date.now() < lockedUntil) return say('wait');
    const ok = input.value.length > 0 && (await sha256Hex(`tj-site-pw:${input.value}`)) === hash;
    if (!ok) {
      fails += 1;
      if (fails >= 4) lockedUntil = Date.now() + Math.min(30000, 3000 * 2 ** (fails - 4));
      input.setAttribute('aria-invalid', 'true');
      form.classList.remove('is-wrong');
      void form.offsetWidth;
      form.classList.add('is-wrong');
      input.select();
      return say('wrong');
    }
    try {
      localStorage.setItem('tj-site-pass', hash);
    } catch {}
    document.documentElement.removeAttribute('data-locked');
    // The site password also opens the download, so visitors are not asked twice.
    try {
      if (CODE_HASH) localStorage.setItem(UNLOCK_KEY, CODE_HASH);
    } catch {}
    unlockDownloads();
    window.scrollTo(0, 0);
  });
}

function wireGate() {
  const form = document.getElementById('gate');
  if (!form) return;
  const input = document.getElementById('gate-code');
  const msg = document.getElementById('gate-msg');
  let fails = 0;
  let lockedUntil = 0;
  const say = (kind) => {
    const dict = GATE_TEXT[activeLang === 'es' ? 'es' : 'en'];
    msg.textContent = dict[kind];
    msg.dataset.kind = kind;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (Date.now() < lockedUntil) return say('wait');
    const norm = normalizeCode(input.value);
    const ok = norm.length > 0 && CODE_HASH !== '' && (await sha256Hex(`tj-site:${norm}`)) === CODE_HASH;
    if (!ok) {
      fails += 1;
      if (fails >= 4) lockedUntil = Date.now() + Math.min(30000, 3000 * 2 ** (fails - 4));
      input.setAttribute('aria-invalid', 'true');
      form.classList.remove('is-wrong');
      void form.offsetWidth;
      form.classList.add('is-wrong');
      return say('wrong');
    }
    input.removeAttribute('aria-invalid');
    try {
      localStorage.setItem(UNLOCK_KEY, CODE_HASH);
    } catch {}
    unlockDownloads();
    say('ok');
    document.querySelector('[data-gated] [data-download-link]')?.focus();
  });
}

/** Someone who already entered the right code on this browser doesn't have to do it again. */
function restoreUnlock() {
  try {
    if (CODE_HASH && localStorage.getItem(UNLOCK_KEY) === CODE_HASH) document.documentElement.setAttribute('data-unlocked', '');
  } catch {}
}

async function hydrateDownloadLinks() {
  setDownloadTarget(FALLBACK_EXE);
  try {
    const res = await fetch(API_URL, { headers: { accept: 'application/vnd.github+json' } });
    if (!res.ok) return;
    const rel = await res.json();
    const assets = rel.assets || [];
    const exe = assets.find((a) => /^TradingJournal-Installer.*\.exe$/i.test(a.name));
    if (exe?.browser_download_url) setDownloadTarget(exe.browser_download_url);

    const zip = assets.find((a) => /^TradingJournal-.*\.zip$/i.test(a.name));
    const zipBtn = document.getElementById('zip-download-link');
    if (zipBtn && zip?.browser_download_url) {
      zipBtn.setAttribute('href', zip.browser_download_url);
      zipBtn.hidden = false;
    }
  } catch {
    // Keep static fallback URL pointing cleanly to the Fluent web installer.
  }
}

/* Spanish dictionary for static DOM elements and metadata */
const ES_META = {
  title: 'TradingJournal — Diario de trading de opciones y acciones',
  description:
    'Diario de trading local para opciones y acciones. Importa ejecuciones de Schwab y thinkorswim, analiza entradas en gráficos multitemporales sin sesgo retrospectivo, detecta FOMO, califica tus reglas y sincroniza de forma privada con tu iPhone.',
};

const ES_TEXT = {
  'nav.workflow': 'Flujo',
  'nav.features': 'Funciones',
  'nav.analysis': 'Análisis',
  'nav.privacy': 'Privacidad',
  'nav.download': 'Descargar',
  'hero.pill': 'Windows y iPhone · Bóveda privada sin conexión',
  'hero.title': 'Descubre el verdadero motivo detrás de cada ganancia y pérdida.',
  'hero.lead':
    'TradingJournal convierte tus ejecuciones en operaciones completas de apertura y cierre, analiza cada entrada y salida en gráficos multitemporales sin sesgo retrospectivo, detecta el FOMO antes de que se repita y califica tu ejecución según tus propias reglas.',
  'cta.download': 'Descargar para Windows',
  'hero.explore': 'Explorar el flujo',
  'hero.sub': 'App gratuita para computadora · Sin cuenta ni suscripciones · Tus datos nunca salen de tu red local',
  'preview.tab.chart': 'Gráfico',
  'preview.tab.fomo': 'Control FOMO',
  'preview.tab.playbook': 'Playbook',
  'pv.kpi.pnl': 'G/P operación',
  'pv.kpi.grade': 'Calificación',
  'pv.kpi.fomo': 'Riesgo FOMO',
  'pv.compare': 'Comparar ejemplo:',
  'pv.sample.winner': 'Ruptura A+',
  'pv.sample.chased': 'Reversión forzada',
  'fomo.kicker': 'Evaluación conductual',
  'fomo.btn.calm': 'Disciplinada',
  'fomo.btn.tilt': 'Perseguida',
  'fomo.scale': '/ 100 presión por perseguir',
  'pb.breakout.name': 'Ruptura',
  'pb.breakout.stat': '71% acierto',
  'pb.pullback.name': 'Retroceso',
  'pb.pullback.stat': '66% acierto',
  'pb.reversal.name': 'Reversión',
  'pb.reversal.stat': '48% acierto',
  'pb.range.name': 'Rango',
  'pb.range.stat': '62% acierto',
  'pb.lbl.exp': 'Expectativa',
  'pb.lbl.win': 'Mejor ventana',
  'pb.lbl.trap': 'Trampa común',
  'wf.eyebrow': 'Cómo funciona',
  'wf.title': 'De ejecuciones sin procesar a análisis claro en segundos',
  'wf.sub': 'Haz clic en cada etapa para ver cómo TradingJournal procesa cada sesión automáticamente.',
  'wf.s1.title': 'Sincroniza o suelta archivos',
  'wf.s1.sub': 'API de Schwab y CSVs',
  'wf.s2.title': 'Reconstruye el contexto',
  'wf.s2.sub': 'Verdad con velas cerradas',
  'wf.s3.title': 'Puntúa FOMO y califica',
  'wf.s3.sub': 'Tus reglas, sin conjeturas',
  'wf.s4.title': 'Detecta qué funciona',
  'wf.s4.sub': 'Revisión semanal clara',
  'wf.stat.lbl': 'Importado y emparejado',
  'feat.eyebrow': 'Capacidades',
  'feat.title': 'Diseñado para traders disciplinados de acciones y opciones',
  'feat.sub': 'Rapidez nativa en computadora, análisis útil y cero cuotas mensuales ni dependencia de la nube.',
  'feat.1.title': 'Schwab e importación CSV',
  'feat.1.body':
    'Sincroniza ejecuciones y saldo en vivo automáticamente con tu app de Schwab de solo lectura, o arrastra CSVs de bróker y estados de cuenta con división multipata integrada.',
  'feat.2.title': 'Revisión de 2m a semanal',
  'feat.2.body':
    'Inspecciona entradas y salidas en ocho temporalidades con Bandas de Bollinger, VWAP, niveles clave de soporte/resistencia y patrones de velas evaluados estrictamente en la entrada.',
  'feat.3.title': 'Calificación justa de reglas (A+ a F)',
  'feat.3.body':
    'Calificación equilibrada con crédito parcial cuando casi cumples: combina criterios técnicos, de riesgo y de FOMO automáticos con tu propia lista de reglas.',
  'feat.4.title': 'Playbook y análisis semanal',
  'feat.4.body':
    'Da seguimiento a setups de Ruptura, Retroceso, Reversión, Gap y continuación, Resultados, Rango, Tendencia y Rueda mientras destaca tus mejores operaciones y rachas.',
  'feat.5.title': 'App de iPhone por Wi-Fi',
  'feat.5.body':
    'Agrega TradingJournal a la pantalla de inicio de tu iPhone para revisar gráficos y notas en cualquier lugar, sincronizando de forma privada por tu red Wi-Fi sin servidores externos.',
  'feat.6.title': 'English y Español',
  'feat.6.body':
    'Alterna al instante entre inglés y español moderno y natural cuando quieras, manteniendo intactos los tickers, el horario del Este (ET) y tus notas personales.',
  'an.eyebrow': 'Análisis y claridad',
  'an.title': 'No confundas una racha de suerte con un proceso repetible',
  'an.sub':
    'Diagnósticos claros tras cada operación y tendencias alentadoras para saber en qué apoyarte y qué pulir.',
  'an.1.title': 'Diagnóstico de FOMO y persecución',
  'an.1.body':
    'Detecta entradas demasiado alejadas de las medias móviles, tardías respecto al rango diario, con picos de volumen clímax, frente a resistencia clave o con tamaño elevado tras una pérdida. Cada umbral es personalizable.',
  'an.2.title': 'Línea de tiempo y captura del movimiento',
  'an.2.body':
    'Sigue paso a paso cómo evolucionó la operación: ganancia máxima favorable, peor drawdown, niveles recuperados o rechazados mientras mantenías y qué porcentaje del movimiento capturaste.',
  'sec.eyebrow': 'Privacidad primero',
  'sec.title': 'Cifrado en tu disco. Invisible para todos los demás.',
  'sec.sub': 'Construido desde cero para que tu historial de trading sea estrictamente tuyo.',
  'sec.1.title': 'Bóveda cifrada con PIN',
  'sec.1.body':
    'Todas tus operaciones, notas, precios almacenados y credenciales se protegen con cifrado robusto derivado de tu PIN y bloqueo automático por inactividad.',
  'sec.2.title': 'Cero telemetría ni cuentas',
  'sec.2.body':
    'Sin registros, sin rastreadores y sin analíticas de terceros. Exporta copias de seguridad cifradas portátiles en cualquier momento y restáuralas en otra computadora.',
  'dl.eyebrow': 'App para Windows',
  'dl.title': '¿Listo para llevar tu diario con claridad?',
  'dl.lead':
    'Instalación gratuita por usuario con actualizaciones automáticas y conservación total de tus datos en cada mejora.',
  'dl.zip': 'ZIP portátil',
  'dl.tab.terminal': 'Instalación fluida por terminal',
  'dl.tab.browser': 'Consejo de descarga directa',
  'dl.copy': 'Copiar',
  'lock.title': 'TradingJournal',
  'lock.sub': 'Este sitio es privado. Escribe la contraseña para continuar.',
  'lock.label': 'Contraseña',
  'lock.submit': 'Desbloquear',
  'gate.label': 'Código de acceso',
  'gate.hint': 'Escribe tu código de acceso para ver la descarga.',
  'gate.submit': 'Desbloquear descarga',
  'a11y.skip': 'Saltar al contenido',
  "shots.phones": "La app para iPhone",
  "shot.dashboard.t": "Tus cifras",
  "shot.dashboard.c": "P&L, tasa de acierto y notas de un vistazo.",
  "shot.dashboard.alt": "Tarjetas del panel con saldo, P&L neto, tasa de acierto, nota media y entradas por FOMO.",
  "shot.trade-analysis.t": "Cada operación, calificada",
  "shot.trade-analysis.c": "Entrada, salida y revisión de FOMO sobre el gráfico.",
  "shot.trade-analysis.alt": "Gráfico de velas con marcas de entrada y salida y un veredicto: sin lateralización, bandas abiertas, en la banda inferior y sin FOMO.",
  "shot.calendar.t": "Calendario",
  "shot.calendar.c": "Cada día en verde o rojo.",
  "shot.calendar.alt": "Calendario donde cada día de trading se sombrea en verde o rojo con su ganancia o pérdida.",
  "shot.analysis.t": "Repaso semanal",
  "shot.analysis.c": "Qué funciona y qué corregir.",
  "shot.analysis.alt": "Un resumen semanal breve con ganancia realizada, tasa de acierto y nota de reglas frente al periodo anterior.",
  "shot.before-after.t": "Antes y después",
  "shot.before-after.c": "Mira si el diario te ayuda.",
  "shot.before-after.alt": "Ganancia y pérdida antes y después de empezar el diario, con un gráfico y las primeras filas de una tabla de métricas.",
  "shot.dashboard-light.t": "Claro u oscuro",
  "shot.dashboard-light.c": "Sigue a Windows, o tú eliges.",
  "shot.dashboard-light.alt": "Las tarjetas del panel con el tema claro.",
  "shot.phone-dashboard.t": "En tu iPhone",
  "shot.phone-dashboard.c": "Sincronizado desde tu PC por el Wi-Fi de casa.",
  "shot.phone-dashboard.alt": "Tarjetas del panel en una pantalla del tamaño de un iPhone.",
  "shot.phone-trade.t": "Operaciones, donde sea",
  "shot.phone-trade.c": "Calificación y detalles, incluso sin conexión.",
  "shot.phone-trade.alt": "Una operación en una pantalla del tamaño de un iPhone con su calificación y detalles.",
  "shots.eyebrow": "Míralo en acción",
  "shots.title": "La app real, con datos de ejemplo",
  "shots.sub": "Primeros planos de la app real, con datos de ejemplo inventados. Pulsa una para ampliarla.",
  "shots.close": "Cerrar",
  "nav.screens": "Capturas",
  'cta.mobile': 'Cómo tenerla en el iPhone',
  'mget.lead': 'TradingJournal para iPhone no está en una tienda de aplicaciones: la configuras desde la app de Windows en tu PC. Así se hace.',
  'mget.s1.title': 'Instálala en tu PC con Windows',
  'mget.s1.body': 'Abre esta página en tu computadora para descargarla, o envíate el enlace.',
  'mget.copy': 'Copiar el enlace de esta página',
  'mget.s2.title': 'Activa la app del teléfono',
  'mget.s2.body': 'En el PC, abre Configuración → App del teléfono, activa «En tu Wi-Fi» y elige una frase de sincronización.',
  'mget.s3.title': 'Escanea el código QR con tu iPhone',
  'mget.s3.body': 'Usa la cámara en el mismo Wi-Fi. Una página breve te guía para confiar en tu PC y añadir TradingJournal a tu pantalla de inicio.',
  'mget.s4.title': 'Ábrela y conéctala',
  'mget.s4.body': 'Elige un PIN para el teléfono y escribe tu frase de sincronización. Tus operaciones se sincronizan por tu Wi-Fi de casa y siguen disponibles sin conexión.',
  'mget.note': 'Hecha para iPhone y Safari. Tu diario nunca sale de tu propia red.',
  'footer.brand': 'TradingJournal · Diario local de opciones y acciones',
};

const ES_HTML = {
  'dl.terminal.body':
    'Ejecuta este comando en <strong>PowerShell</strong> o <strong>Windows Terminal</strong> para instalar sin avisos de descarga del navegador:',
  'dl.browser.body':
    '¿Prefieres hacer clic en <strong>Descargar para Windows</strong>? Si Windows pide confirmación al abrirlo por primera vez, solo haz clic en <strong>Más información → Ejecutar de todas formas</strong>.',
};

const ES_ARIA = {
  'shots.phones': 'La app para iPhone',
  'nav.aria': 'Navegación principal',
  'lang.aria': 'Idioma',
  'preview.aria': 'Vista previa interactiva de TradingJournal',
  'preview.tablist': 'Vista de ejemplo',
  'pv.tf.aria': 'Temporalidad del gráfico',
  'pb.aria': 'Setups del playbook',
  'wf.tablist': 'Pasos del flujo de trabajo',
  'dl.tablist': 'Método de instalación',
};

/* Dynamic widget datasets (shared geometry/classes + bilingual copy) */
const CHART_SAMPLES = {
  winner: {
    pnl: '+$640.00',
    pnlClass: 'k-val pos mono',
    grade: 'A+',
    badgeWarn: false,
    fomo: '12 / 100',
    fomoClass: 'k-val pos mono',
    symbol: 'SPY 600C',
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
    en: {
      pnlSub: '+3.1R captured',
      gradeSub: 'All rules met',
      fomoSub: 'Clean entry',
      setup: 'Breakout',
      checks: [
        { cls: 'pos', text: 'Closed candle confirmed above prior day high' },
        { cls: 'pos', text: 'Bollinger Bands expanding (+34% above 20-bar low)' },
        { cls: 'pos', text: 'Captured 82% of the post-entry extension' },
      ],
    },
    es: {
      pnlSub: '+3.1R capturado',
      gradeSub: 'Reglas cumplidas',
      fomoSub: 'Entrada limpia',
      setup: 'Ruptura',
      checks: [
        { cls: 'pos', text: 'Vela cerrada confirmada sobre el máximo del día anterior' },
        { cls: 'pos', text: 'Bandas de Bollinger ensanchándose (+34% sobre mínimo de 20 velas)' },
        { cls: 'pos', text: 'Capturó el 82% de la extensión posterior a la entrada' },
      ],
    },
  },
  chased: {
    pnl: '-$185.00',
    pnlClass: 'k-val neg mono',
    grade: 'C',
    badgeWarn: true,
    fomo: '78 / 100',
    fomoClass: 'k-val neg mono',
    symbol: 'NVDA 140P',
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
    en: {
      pnlSub: '-1.0R stopped',
      gradeSub: 'Stretched entry',
      fomoSub: 'High FOMO risk',
      setup: 'Reversal',
      checks: [
        { cls: 'warn', text: 'Entered extended far below the 5m 20 EMA' },
        { cls: 'warn', text: 'Climax volume spike appeared right before the bounce' },
        { cls: 'pos', text: 'Honored your max stop rule and exited cleanly' },
      ],
    },
    es: {
      pnlSub: '-1.0R por stop',
      gradeSub: 'Entrada extendida',
      fomoSub: 'Riesgo FOMO alto',
      setup: 'Reversión',
      checks: [
        { cls: 'warn', text: 'Entró demasiado extendida por debajo de la EMA 20 de 5m' },
        { cls: 'warn', text: 'Apareció un pico de volumen clímax justo antes del rebote' },
        { cls: 'pos', text: 'Respetó tu regla de stop máximo y salió limpiamente' },
      ],
    },
  },
};

const FOMO_DATA = {
  calm: {
    score: '14',
    scoreClass: 'mono fomo-num pos',
    tagClass: 'badge',
    barWidth: '14%',
    barHigh: false,
    en: {
      title: 'Disciplined Pullback Entry',
      tag: 'Low Risk',
      note: 'Entered within 0.4 ATR of the 5m 20 EMA after a 2-bar rest, risking normal size.',
      checks: [
        { cls: 'pos', text: 'Distance from 5m 20 EMA: normal (+0.4 ATR)' },
        { cls: 'pos', text: 'No climax volume exhaustion spike at entry' },
        { cls: 'pos', text: 'Position size matched your baseline risk' },
      ],
    },
    es: {
      title: 'Entrada disciplinada en retroceso',
      tag: 'Riesgo bajo',
      note: 'Entró dentro de 0.4 ATR respecto a la EMA 20 de 5m tras una pausa de 2 velas, con tamaño normal.',
      checks: [
        { cls: 'pos', text: 'Distancia respecto a la EMA 20 de 5m: normal (+0.4 ATR)' },
        { cls: 'pos', text: 'Sin pico clímax de agotamiento de volumen al entrar' },
        { cls: 'pos', text: 'El tamaño de la posición coincidió con tu riesgo base' },
      ],
    },
  },
  tilt: {
    score: '82',
    scoreClass: 'mono fomo-num neg',
    tagClass: 'badge warn',
    barWidth: '82%',
    barHigh: true,
    en: {
      title: 'Chased Green Candle After Loss',
      tag: 'High FOMO',
      note: 'Entered 4 minutes after a losing trade into extended resistance with 1.8x normal contracts.',
      checks: [
        { cls: 'warn', text: 'Stretched +1.9 ATR above the 5m 20 EMA on bar 5' },
        { cls: 'warn', text: 'Revenge-sized (+80% contracts right after a red trade)' },
        { cls: 'warn', text: 'Entered directly underneath prior day high' },
      ],
    },
    es: {
      title: 'Persiguió vela verde tras pérdida',
      tag: 'FOMO alto',
      note: 'Entró 4 minutos después de una operación perdedora frente a resistencia extendida con 1.8x los contratos habituales.',
      checks: [
        { cls: 'warn', text: 'Extendido +1.9 ATR sobre la EMA 20 de 5m en la quinta vela' },
        { cls: 'warn', text: 'Tamaño de venganza (+80% contratos justo tras una pérdida)' },
        { cls: 'warn', text: 'Entró directamente debajo del máximo del día anterior' },
      ],
    },
  },
};

const PLAYBOOK_DATA = {
  breakout: {
    exp: '+1.8R',
    expPos: true,
    en: {
      title: 'Breakout Setup',
      grade: 'Avg Grade A',
      desc: 'Price pushes cleanly through a well-tested high or low with rising volume and holds above the level on closed candles.',
      win: '9:45 – 11:30 ET',
      trap: 'Chasing bar 4+',
    },
    es: {
      title: 'Setup de ruptura',
      grade: 'Prom. A',
      desc: 'El precio supera con claridad un máximo o mínimo bien probado con volumen creciente y se mantiene sobre el nivel en velas cerradas.',
      win: '9:45 – 11:30 ET',
      trap: 'Perseguir vela 4+',
    },
  },
  pullback: {
    exp: '+1.5R',
    expPos: true,
    en: {
      title: 'Pullback Setup',
      grade: 'Avg Grade A-',
      desc: 'In an active trend, price dips smoothly into rising EMA, VWAP, or reclaimed support before resuming direction.',
      win: '10:00 – 13:30 ET',
      trap: 'Catching falling knives',
    },
    es: {
      title: 'Setup de retroceso',
      grade: 'Prom. A-',
      desc: 'En una tendencia activa, el precio retrocede con suavidad hacia la EMA ascendente, el VWAP o un soporte recuperado antes de retomar dirección.',
      win: '10:00 – 13:30 ET',
      trap: 'Atrapar cuchillos cayendo',
    },
  },
  reversal: {
    exp: '-0.2R',
    expPos: false,
    en: {
      title: 'Reversal Setup',
      grade: 'Avg Grade C+',
      desc: 'An overextended move stalls at a key level and prints clear confirmation in the opposite direction.',
      win: 'Wait for close',
      trap: 'Guessing tops early',
    },
    es: {
      title: 'Setup de reversión',
      grade: 'Prom. C+',
      desc: 'Un movimiento sobreextendido se frena en un nivel clave e imprime confirmación clara en la dirección contraria.',
      win: 'Esperar cierre',
      trap: 'Adivinar techos antes',
    },
  },
  range: {
    exp: '+1.2R',
    expPos: true,
    en: {
      title: 'Range Setup',
      grade: 'Avg Grade B+',
      desc: 'Price rotates predictably between clear support and resistance while volatility stays balanced.',
      win: '11:00 – 14:45 ET',
      trap: 'Holding through break',
    },
    es: {
      title: 'Setup de rango',
      grade: 'Prom. B+',
      desc: 'El precio rota de forma predecible entre soporte y resistencia definidos mientras la volatilidad se mantiene equilibrada.',
      win: '11:00 – 14:45 ET',
      trap: 'Aguantar tras ruptura',
    },
  },
};

const WORKFLOW_DATA = {
  import: {
    en: {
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
    es: {
      pill: 'Importación automática',
      heading: 'Trae tus ejecuciones directo de Schwab o suelta tus extractos',
      body: 'Spreads multipata, contratos rolados y salidas parciales se emparejan automáticamente en operaciones completas, junto con el seguimiento real del saldo de tu cuenta.',
      bullets: [
        'Compatible con sincronización API de Schwab, CSV Transactions y estados de cuenta de thinkorswim',
        'Divide verticales, cóndores y órdenes multipata en sus patas individuales',
        'Conserva cada operación histórica incluso cuando importas nuevas semanas',
      ],
      stat: '100%',
      statSub: 'Operaciones reconstruidas con entrada, salidas, comisiones y duración',
    },
  },
  chart: {
    en: {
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
    es: {
      pill: 'Sin sesgo retrospectivo',
      heading: 'Cada indicador del gráfico se evalúa justo en el momento de entrada',
      body: 'En lugar de juzgar un setup usando velas que aparecieron después, TradingJournal congela la acción del precio en velas cerradas previas a tu ejecución, de 2m a semanal.',
      bullets: [
        'Bandas de Bollinger, VWAP, medias móviles y soportes o resistencias clave de varios días',
        'Detección de patrones de velas en temporalidades bajas y altas al mismo tiempo',
        'Línea de tiempo detallada con ganancia máxima, drawdown y porcentaje capturado',
      ],
      stat: '8',
      statSub: 'Temporalidades analizadas a la vez, desde scalps de 2m hasta swings semanales',
    },
  },
  grade: {
    en: {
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
    es: {
      pill: 'Puntuación transparente',
      heading: 'Calificaciones justas de A+ a F con protección frente al FOMO',
      body: 'Los casi cumplimientos reciben crédito parcial en lugar de caídas bruscas, para que tu buena ejecución brille junto a los detalles por pulir.',
      bullets: [
        'Combina reglas técnicas del setup, % de riesgo de la cuenta, múltiplo R y puntos manuales',
        'Detecta al instante entradas perseguidas, tamaño por venganza o compras bajo resistencia',
        'Cada umbral y peso sigue siendo completamente editable en Configuración',
      ],
      stat: '0–100',
      statSub: 'Índice en vivo de presión FOMO calibrado a tus reglas personales de riesgo',
    },
  },
  coach: {
    en: {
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
    es: {
      pill: 'Análisis accionable',
      heading: 'Observa qué está mejorando semana tras semana',
      body: 'Compara tu rendimiento reciente frente a semanas anteriores con Buenas operaciones destacadas, Victorias generales y sugerencias serenas, sin alertas rojas estridentes.',
      bullets: [
        'Reconoce cuando asumir riesgo disciplinado te está dando resultados sólidos',
        'Mide el rendimiento por cada setup del Playbook para detectar tus fortalezas rápido',
        'Sincroniza por tu Wi-Fi local cifrado de extremo a extremo con tu iPhone sin cuentas en la nube',
      ],
      stat: 'Wi-Fi',
      statSub: 'Sincronización cifrada computadora-iPhone por Wi-Fi sin cuentas en la nube',
    },
  },
};

function detectInitialLang() {
  try {
    const param = new URLSearchParams(location.search).get('lang');
    if (param === 'es' || param === 'en') return param;
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {}
  return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

let activeLang = detectInitialLang();
let activeSample = 'winner';
let activeTf = '15m';
let activeFomo = 'calm';
let activePlaybook = 'breakout';
let activeWorkflow = 'import';
let wfTimer = null;

const EN_META = {
  title: document.title,
  description: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
};
const EN_TEXT = new Map();
const EN_HTML = new Map();
const EN_ARIA = new Map();
const EN_ALT = new Map();

function captureEnglishSnapshots() {
  document.querySelectorAll('[data-i18n]').forEach((el) => EN_TEXT.set(el, el.textContent));
  document.querySelectorAll('[data-i18n-html]').forEach((el) => EN_HTML.set(el, el.innerHTML));
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => EN_ARIA.set(el, el.getAttribute('aria-label') || ''));
  document.querySelectorAll('[data-i18n-alt]').forEach((el) => EN_ALT.set(el, el.getAttribute('alt') || ''));
}

function renderChecks(containerId, checks) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.replaceChildren(
    ...checks.map((item) => {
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

function renderChartPreview() {
  const s = CHART_SAMPLES[activeSample];
  const loc = s[activeLang];
  const f = s.frames[activeTf];
  const el = (id) => document.getElementById(id);

  el('pv-pnl').textContent = s.pnl;
  el('pv-pnl').className = s.pnlClass;
  el('pv-pnl-sub').textContent = loc.pnlSub;

  el('pv-grade').textContent = s.grade;
  el('pv-grade-sub').textContent = loc.gradeSub;
  el('pv-fomo').textContent = s.fomo;
  el('pv-fomo').className = s.fomoClass;
  el('pv-fomo-sub').textContent = loc.fomoSub;

  const badge = el('pv-badge');
  badge.textContent = s.grade;
  badge.classList.toggle('warn', s.badgeWarn);

  el('pv-symbol').textContent = s.symbol;
  const setup = el('pv-setup');
  setup.textContent = loc.setup;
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

  renderChecks('pv-checks', loc.checks);
}

function renderFomoMode(mode) {
  activeFomo = mode;
  const d = FOMO_DATA[mode];
  const loc = d[activeLang];
  const el = (id) => document.getElementById(id);
  el('fomo-title').textContent = loc.title;
  el('fomo-score').textContent = d.score;
  el('fomo-score').className = d.scoreClass;
  el('fomo-tag').textContent = loc.tag;
  el('fomo-tag').className = d.tagClass;
  const bar = el('fomo-bar');
  bar.style.width = d.barWidth;
  bar.classList.toggle('is-high', d.barHigh);
  el('fomo-note').textContent = loc.note;
  renderChecks('fomo-checks', loc.checks);
}

function renderPlaybook(key) {
  activePlaybook = key;
  const p = PLAYBOOK_DATA[key];
  const loc = p[activeLang];
  const el = (id) => document.getElementById(id);
  el('pb-title').textContent = loc.title;
  el('pb-grade').textContent = loc.grade;
  el('pb-desc').textContent = loc.desc;
  const expEl = el('pb-exp');
  expEl.textContent = p.exp;
  expEl.className = p.expPos ? 'pos mono' : 'neg mono';
  el('pb-win').textContent = loc.win;
  el('pb-trap').textContent = loc.trap;
}

function setWorkflowStep(key, animate = true) {
  activeWorkflow = key;
  const entry = WORKFLOW_DATA[key];
  const d = entry?.[activeLang];
  const detail = document.getElementById('wf-detail');
  if (!d || !detail) return;

  const paint = () => {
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
  };

  window.clearTimeout(wfTimer);
  if (!animate) {
    detail.classList.remove('is-switching');
    paint();
    return;
  }
  detail.classList.add('is-switching');
  wfTimer = window.setTimeout(() => {
    paint();
    detail.classList.remove('is-switching');
  }, 150);
}

function applyLanguage(lang, persist = true) {
  activeLang = lang === 'es' ? 'es' : 'en';
  document.documentElement.lang = activeLang;
  if (persist) {
    try {
      localStorage.setItem(LANG_KEY, activeLang);
    } catch {}
  }

  document.title = activeLang === 'es' ? ES_META.title : EN_META.title;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', activeLang === 'es' ? ES_META.description : EN_META.description);

  EN_TEXT.forEach((enVal, el) => {
    const key = el.dataset.i18n;
    el.textContent = activeLang === 'es' ? (ES_TEXT[key] ?? enVal) : enVal;
  });
  EN_HTML.forEach((enVal, el) => {
    const key = el.dataset.i18nHtml;
    el.innerHTML = activeLang === 'es' ? (ES_HTML[key] ?? enVal) : enVal;
  });
  EN_ALT.forEach((enVal, el) => {
    const key = el.dataset.i18nAlt;
    el.setAttribute('alt', activeLang === 'es' ? (ES_TEXT[key] ?? enVal) : enVal);
  });
  EN_ARIA.forEach((enVal, el) => {
    const key = el.dataset.i18nAria;
    el.setAttribute('aria-label', activeLang === 'es' ? (ES_ARIA[key] ?? enVal) : enVal);
  });

  document.querySelectorAll('[data-lang]').forEach((btn) => {
    const on = btn.dataset.lang === activeLang;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  renderChartPreview();
  renderFomoMode(activeFomo);
  renderPlaybook(activePlaybook);
  setWorkflowStep(activeWorkflow, false);
}

/* Event wiring */
function wireTabs() {
  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
  });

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
      btn.textContent = activeLang === 'es' ? 'Copiado ✓' : 'Copied ✓';
      window.setTimeout(() => {
        btn.textContent = activeLang === 'es' ? ES_TEXT['dl.copy'] : 'Copy';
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

captureEnglishSnapshots();
wireTabs();
wireCopyButton();
wireSpotlightAndReveal();
applyLanguage(activeLang, false);
restoreUnlock();
wireGate();
wireSiteLock();
wireCopyLink();
enhanceTabs();
wireShots();
void hydrateDownloadLinks();
