// Player settings, saved in the browser separately from the story save
// (brief section 13), so they survive starting a new game.
// The Settings screen (milestone 11) edits these; other systems read them.

const STORAGE_KEY = 'dullsville.settings';

const DEFAULTS = {
  musicVolume: 0.7,       // 0 to 1
  sfxVolume: 0.8,         // 0 to 1
  showMarker: true,       // faint navigation marker
  showObjective: true,    // current objective text in the corner
  textSpeed: 'normal',    // 'slow' | 'normal' | 'instant'
};

// Letters per second for each text speed. Instant shows the whole line at once.
export const TEXT_SPEEDS = { slow: 25, normal: 50, instant: Infinity };

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return { ...DEFAULTS, ...saved };   // new settings added later get their defaults
  } catch {
    return { ...DEFAULTS };             // nothing saved yet, or storage blocked
  }
}

export const settings = load();

export function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing can block storage; the game still works, settings just won't persist.
  }
}
