const FALLBACK_VERSION = '1.1.25';
const REPO = 'yframed/TradingJournal-releases';
const RELEASES_URL = `https://github.com/${REPO}/releases`;
const LATEST_PAGE = `${RELEASES_URL}/latest`;
const FALLBACK_EXE = `${LATEST_PAGE}/download/TradingJournal-Setup-${FALLBACK_VERSION}.exe`;
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;

const fmtSize = (bytes) => {
  if (!bytes || !Number.isFinite(bytes)) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

function cleanNotes(body) {
  if (!body || typeof body !== 'string') return [];
  return body
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*]\s*/, '').trim())
    .filter((l) => l && !/^#{1,6}\s/.test(l) && !/^SHA-?256:/i.test(l))
    .slice(0, 6);
}

function setDownloadTarget(url, version) {
  for (const el of document.querySelectorAll('[data-download-link]')) {
    el.setAttribute('href', url);
    if (el.hasAttribute('data-label-version')) {
      el.textContent = `Download v${version} Installer (.exe)`;
    } else if (el.hasAttribute('data-nav-cta')) {
      el.textContent = `Download v${version}`;
    }
  }
}

function wireCopyButton(btnId, targetId, resetLabel) {
  const btn = document.getElementById(btnId);
  const code = document.getElementById(targetId);
  if (!btn || !code) return;
  btn.addEventListener('click', async () => {
    const val = code.dataset.full || code.textContent || '';
    if (!val || val === 'Unavailable') return;
    try {
      await navigator.clipboard.writeText(val);
      btn.textContent = 'Copied';
      setTimeout(() => {
        btn.textContent = resetLabel;
      }, 1800);
    } catch {}
  });
}

async function hydrateLatestRelease() {
  setDownloadTarget(FALLBACK_EXE, FALLBACK_VERSION);
  try {
    const res = await fetch(API_URL, { headers: { accept: 'application/vnd.github+json' } });
    if (!res.ok) return;
    const rel = await res.json();
    const version = String(rel.tag_name || FALLBACK_VERSION).replace(/^v/, '');
    const assets = rel.assets || [];
    const exe = assets.find((a) => /^TradingJournal-Setup-.*\.exe$/i.test(a.name));
    const zip = assets.find((a) => /^TradingJournal-.*\.zip$/i.test(a.name));
    const dlUrl = exe?.browser_download_url || LATEST_PAGE;

    setDownloadTarget(dlUrl, version);

    const zipBtn = document.getElementById('zip-download-link');
    if (zipBtn && zip?.browser_download_url) {
      zipBtn.setAttribute('href', zip.browser_download_url);
      zipBtn.textContent = `Portable ZIP (${fmtSize(zip.size)})`;
      zipBtn.hidden = false;
    }

    const verEl = document.getElementById('release-version');
    if (verEl) verEl.textContent = `Latest Windows Release · v${version}`;

    const metaParts = [
      `v${version}`,
      exe?.size ? fmtSize(exe.size) : '',
      rel.published_at ? fmtDate(rel.published_at) : '',
      'Windows 10 / 11 (x64)',
    ].filter(Boolean);
    const metaEl = document.getElementById('release-meta-text');
    if (metaEl) metaEl.textContent = metaParts.join(' · ');

    const sha = String(exe?.digest || '').replace(/^sha256:/i, '');
    const shaRow = document.getElementById('sha-row');
    const shaCode = document.getElementById('sha-value');
    if (sha && shaRow && shaCode) {
      shaCode.textContent = sha;
      shaCode.dataset.full = sha;
      shaRow.hidden = false;
    }

    const lines = cleanNotes(rel.body);
    const notesList = document.getElementById('release-notes-list');
    if (lines.length && notesList) {
      notesList.replaceChildren(
        ...lines.map((line) => {
          const li = document.createElement('li');
          li.textContent = line;
          return li;
        }),
      );
    }
  } catch {
    // Keep graceful static fallback pointing directly to GitHub latest release.
  }
}

wireCopyButton('copy-sha', 'sha-value', 'Copy SHA-256');
wireCopyButton('copy-ps', 'ps-cmd', 'Copy');
void hydrateLatestRelease();
