// Installing the game like an app ("Add to Home Screen").
//
// Installed, the game opens fullscreen with its own icon, with no browser
// bars. This matters most on iPhones, where web pages can't go fullscreen
// any other way. The app's name, icons and fullscreen setting are in
// /manifest.webmanifest.
//
//  - Android / desktop Chrome and Edge: the browser offers installation with
//    a "beforeinstallprompt" event. We keep it, and the main menu shows an
//    "Install" item that opens the browser's own install box.
//  - iPhone / iPad (Safari): there is no such event; the menu shows a short
//    hint instead ("Share, then Add to Home Screen").

let deferredPrompt = null;
const listeners = new Set();

export function listenForInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();          // don't show the browser's banner; we offer it in the menu
    deferredPrompt = event;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((fn) => fn());
  });
}

// Calls fn whenever installation becomes (un)available. Returns a function that stops it.
export function onInstallChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function canInstall() {
  return deferredPrompt !== null && !isInstalled();
}

export async function promptInstall() {
  if (!deferredPrompt) return;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  prompt.prompt();
  await prompt.userChoice.catch(() => {});
  listeners.forEach((fn) => fn());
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
