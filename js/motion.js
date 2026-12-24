/** Motion preference: ?motion=0|1 or the footer button is remembered; otherwise follow the OS. */
const KEY = 'tt-motion';
const media = window.matchMedia('(prefers-reduced-motion: reduce)');
const url = new URL(location.href);
const param = url.searchParams.get('motion');
let choice = null;
try { choice = localStorage.getItem(KEY); } catch { /* storage blocked */ }

export function saveMotion(value) {
  try { localStorage.setItem(KEY, value); } catch { /* storage blocked */ }
}

if (param === '0' || param === '1') {
  choice = param;
  saveMotion(param);
  url.searchParams.delete('motion');
  history.replaceState(history.state, '', url);
}

export const motionChoice = choice === '0' || choice === '1' ? choice : null;
export const reducedMotion = motionChoice ? motionChoice === '0' : media.matches;
