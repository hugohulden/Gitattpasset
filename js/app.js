// Appskal: hash-routing, navigering, ljudåterupptagning och service worker.
import { h, toast } from './ui/dom.js';
import { load, getState } from './storage.js';
import { onStatus, resume, setVolume } from './audio/engine.js';
import { homeView } from './views/home.js';
import { passView } from './views/pass.js';
import { playHubView, metronomeView, progressionView, backingView, changesView, knownSongsView, knownSongView } from './views/play.js';
import { songListView, songEditView, songPlayView } from './views/songs.js';
import { chordLibraryView, chordDetailView } from './views/chordsView.js';
import { tunerView } from './views/tunerView.js';
import { statsView } from './views/statsView.js';
import { settingsView, onboardingView } from './views/settings.js';

load();

const main = document.getElementById('main');
let cleanup = null;

const ROUTES = [
  [/^\/?$/, () => homeView, 'hem'],
  [/^\/pass$/, () => passView, 'pass'],
  [/^\/spela$/, () => playHubView, 'spela'],
  [/^\/spela\/metronom$/, () => metronomeView, 'spela'],
  [/^\/spela\/foljd$/, () => progressionView, 'spela'],
  [/^\/spela\/komp$/, () => backingView, 'spela'],
  [/^\/spela\/byten$/, () => changesView, 'spela'],
  [/^\/spela\/kanda$/, () => knownSongsView, 'spela'],
  [/^\/spela\/kanda\/([\w-]+)$/, (m) => (root) => knownSongView(root, m[1]), 'spela'],
  [/^\/spela\/latar$/, () => songListView, 'spela'],
  [/^\/spela\/latar\/ny$/, () => (root, params) => songEditView(root, null, params), 'spela'],
  [/^\/spela\/latar\/([\w-]+)\/redigera$/, (m) => (root) => songEditView(root, m[1]), 'spela'],
  [/^\/spela\/latar\/([\w-]+)$/, (m) => (root) => songPlayView(root, m[1]), 'spela'],
  [/^\/ackord$/, () => chordLibraryView, 'ackord'],
  [/^\/ackord\/(.+)$/, (m) => (root) => chordDetailView(root, decodeURIComponent(m[1])), 'ackord'],
  [/^\/stam$/, () => tunerView, 'stam'],
  [/^\/statistik$/, () => statsView, 'statistik'],
  [/^\/installningar$/, () => settingsView, 'hem'],
  [/^\/onboarding$/, () => onboardingView, 'hem'],
];

function route() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  if (!getState().onboarded && path !== '/onboarding' && path !== '/installningar') { location.replace('#/onboarding'); return; }
  try { cleanup?.(); } catch (e) { console.error(e); }
  cleanup = null;
  let view = null, tab = 'hem';
  for (const [re, make, t] of ROUTES) {
    const m = re.exec(path);
    if (m) { view = make(m); tab = t; break; }
  }
  if (!view) { view = homeView; tab = 'hem'; }
  main.replaceChildren();
  const ret = view(main, params);
  if (typeof ret === 'function') cleanup = ret;
  document.body.classList.toggle('in-pass', path === '/pass');
  document.body.classList.toggle('onboarding', path === '/onboarding');
  document.querySelectorAll('.tabbar a').forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const h1 = main.querySelector('h1');
  document.title = h1 ? `${h1.textContent} – Gitarrpasset` : 'Gitarrpasset';
  if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);

// "Tryck för att fortsätta" om iOS har pausat ljudet (samtal, låsskärm, annan app …).
const resumeBtn = h('button', { class: 'resume-overlay', type: 'button', hidden: true, onclick: () => resume() },
  h('span', { class: 'resume-icon', 'aria-hidden': 'true' }, '🔊'), h('b', {}, 'Tryck för att fortsätta'), h('small', {}, 'Ljudet pausades av systemet.'));
document.body.append(resumeBtn);
onStatus((st) => { resumeBtn.hidden = st !== 'needs-resume'; if (st === 'running') setVolume(getState().settings.volume); });

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      // Leta efter ny version varje gång appen öppnas eller visas igen.
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => {});
  });
  // Ny version installerad: ladda om direkt, men aldrig mitt i ett pass eller när något spelar.
  let hadController = !!navigator.serviceWorker.controller;
  let reloadPending = false;
  const reloadIfIdle = () => {
    const busy = location.hash.startsWith('#/pass') || document.querySelector('.play-btn')?.textContent.includes('Stoppa');
    if (busy) { reloadPending = true; return; }
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; } // första installationen
    toast('Ny version installerad – laddar om …');
    setTimeout(reloadIfIdle, 800);
  });
  window.addEventListener('hashchange', () => { if (reloadPending) reloadIfIdle(); });
}

route();
