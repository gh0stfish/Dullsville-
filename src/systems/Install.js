// Installing the game like an app ("Add to Home Screen").
//
// Installed, the game opens fullscreen with its own icon, with no browser
// bars. This matters most on iPhones, where web pages can't go fullscreen
// any other way. The app's name, icons and fullscreen setting are in
// /manifest.webmanifest.
//
//  - Android / desktop Chrome and Edge: the browser offers installation with
//    a "beforeinstallprompt" event. We keep it, and on the player's first tap,
//    click or key press Chrome's own "Install app?" popup appears. (Browsers
//    only allow that popup straight after the player does something.) If the
//    player says no, we don't ask again for a few days.
//  - iPhone / iPad (Safari): there is no such event; the menu shows a short
//    hint instead ("Share, then Add to Home Screen").

let deferredPrompt = null;
let offered = false;                       // only one popup per visit
const listeners = new Set();
const DECLINED_KEY = 'dullsville.installDeclined';
const ASK_AGAIN_AFTER_MS = 3 * 24 * 60 * 60 * 1000;   // 3 days

export function listenForInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();          // hold it until the player's first tap (see offerInstall)
    deferredPrompt = event;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((fn) => fn());
  });
  // A mouse click or key press counts as a first tap too (desktop Chrome).
  // Touch screens call offerInstall() from their own first-tap code in
  // Screen.js, so that tap doesn't also switch to fullscreen.
  window.addEventListener('pointerup', (event) => { if (event.pointerType === 'mouse') offerInstall(); });
  window.addEventListener('keydown', () => offerInstall());
}

// Shows Chrome's install popup, if the browser offers installation and the
// player hasn't just said no. Must be called from a tap, click or key press.
// Returns true if the popup was shown.
export function offerInstall() {
  if (offered || !canInstall() || recentlyDeclined()) return false;
  offered = true;
  promptInstall().then((outcome) => {
    if (outcome === 'dismissed') {
      try { localStorage.setItem(DECLINED_KEY, String(Date.now())); } catch { /* private mode: ask next visit */ }
    }
  });
  return true;
}

function recentlyDeclined() {
  try {
    const when = Number(localStorage.getItem(DECLINED_KEY));
    return when > 0 && Date.now() - when < ASK_AGAIN_AFTER_MS;
  } catch {
    return false;
  }
}

// Calls fn whenever installation becomes (un)available. Returns a function that stops it.
export function onInstallChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function canInstall() {
  return deferredPrompt !== null && !isInstalled();
}

// Opens the browser's install popup. Resolves 'accepted' or 'dismissed'.
export async function promptInstall() {
  if (!deferredPrompt) return 'dismissed';
  const prompt = deferredPrompt;
  deferredPrompt = null;
  let outcome = 'dismissed';
  try {
    await prompt.prompt();
    outcome = (await prompt.userChoice).outcome;
  } catch { /* the browser refused to show it */ }
  listeners.forEach((fn) => fn());
  return outcome;
}

// True when already running as an installed app.
export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: fullscreen)').matches
    || window.navigator.standalone === true;
}

// True in Safari on an iPhone or iPad (iPads can claim to be a Mac).
export function needsIosInstallHint() {
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return iOS && !isInstalled();
}
