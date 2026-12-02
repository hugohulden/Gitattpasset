// Sök efter ny version av appen (service worker) och ladda om när den är installerad.

const supported = () => 'serviceWorker' in navigator;

/** Namnet på den cachade versionen, t.ex. "v6", eller null. */
export async function installedVersion() {
  try {
    const keys = await caches.keys();
    const k = keys.filter((x) => x.startsWith('gitarrpasset-')).sort().pop();
    return k ? k.replace('gitarrpasset-', '') : null;
  } catch { return null; }
}

function waitForActivation(worker, ms = 30000) {
  return new Promise((resolve) => {
    if (!worker) return resolve(false);
    const t = setTimeout(() => resolve(false), ms);
    const check = () => {
      if (worker.state === 'activated') { clearTimeout(t); resolve(true); }
      if (worker.state === 'redundant') { clearTimeout(t); resolve(false); }
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

/**
 * Söker efter uppdatering.
 * Returnerar 'updated' (ny version installerad, sidan laddas om),
 * 'latest' (redan senaste), 'offline', 'failed' eller 'no-sw' (ingen offlineversion här).
 */
export async function checkForUpdate() {
  if (!navigator.onLine) return 'offline';
  if (!supported()) return 'no-sw';
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return 'no-sw';
  try { await reg.update(); } catch { return navigator.onLine ? 'failed' : 'offline'; }
  const fresh = reg.installing || reg.waiting;
  if (!fresh) return 'latest';
  const ok = await waitForActivation(fresh);
  if (!ok) return 'failed';
  setTimeout(() => location.reload(), 600);
  return 'updated';
}

export const UPDATE_MESSAGES = {
  updated: 'Ny version installerad – laddar om …',
  latest: 'Du har redan den senaste versionen.',
  offline: 'Ingen internetanslutning. Försök igen när du är uppkopplad.',
  failed: 'Kunde inte söka efter uppdatering just nu. Försök igen om en stund.',
  'no-sw': 'Laddar om sidan för att hämta senaste versionen …',
};
