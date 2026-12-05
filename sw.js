// Service worker: makes browsers always load the newest version of the game.
//
// Why: GitHub Pages tells browsers they may keep every file for 10 minutes
// without checking for a newer one, and we can't change that. So right after
// a new version is published, players (and testers) could still get the old
// game.
//
// A service worker is a small script the browser installs for this site. It
// sits between the game and the network and sees every file request. This one
// asks GitHub "is there a newer copy?" for every file, every time
// (cache: 'no-cache'). Unchanged files get a tiny "not modified" answer, so it
// stays fast. If the network is down, it falls back to the copy the browser
// already has.
//
// It must live next to index.html so it covers the whole site.

self.addEventListener('install', () => {
  // Start working straight away instead of waiting for old tabs to close.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Take charge of pages that are already open, too.
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  // Only our own files; leave anything else to the browser.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(fetchFresh(request).catch(() => fetch(request)));
});

async function fetchFresh(request) {
  // A page load ("navigate") request can't be copied with new options, so it
  // is fetched again by its address. redirect: 'manual' lets the browser
  // handle redirects itself (e.g. GitHub adding a missing "/" to the address).
  const response = request.mode === 'navigate'
    ? await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin', redirect: 'manual' })
    : await fetch(new Request(request, { cache: 'no-cache' }));
  return markNoCache(response);
}

// The browser also keeps files it has just used in memory, and would reuse
// those on the next visit in the same tab without asking this script. Marking
// our answers "no-cache" stops that: it must always come back and ask.
function markNoCache(response) {
  if (response.type !== 'basic' || response.status !== 200) return response;
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
