// Reuse one same-document history entry, including across reloads. Creating a
// new entry from popstate can make Chrome skip the entire game on the next Back.
export function connectMobileBack(handleBack: () => boolean) {
 const listeners = new AbortController();
 const { signal } = listeners;
 const arm = () => {
  if (history.state?.everpathBack === 'game') return;
  history.replaceState({ ...history.state, everpathBack: 'entry' }, '');
  history.pushState({ ...history.state, everpathBack: 'game' }, '');
 };
 arm();
 window.addEventListener('popstate', event => {
  if (event.state?.everpathBack !== 'entry') return;
  if (!handleBack() && window.confirm('게임에서 나갈까요?')) {
   // On a new tab there may be no previous page. Leave the browser in
   // control until the user interacts with the game again.
   history.back();
   return;
  }
  history.forward();
 }, { signal });
 // Returning from a confirmed exit may restore the entry from the back/forward cache.
 window.addEventListener('pageshow', event => {
  if (event.persisted && history.state?.everpathBack === 'entry') history.forward();
 }, { signal });
 document.addEventListener('click', () => {
  if (history.state?.everpathBack === 'entry') arm();
 }, { signal });
 return () => listeners.abort();
}

function canScrollTowardTop(target: Element) {
 for (let element: Element | null = target; element; element = element.parentElement) {
  if (element.scrollTop <= 0) continue;
  if (element === document.scrollingElement || /^(auto|scroll|overlay)$/.test(getComputedStyle(element).overflowY)) return true;
 }
 return false;
}

export function preventPullToRefresh() {
 const listeners = new AbortController();
 let previous: Touch | undefined;

 document.addEventListener('touchstart', event => {
  const target = event.target;
  previous = event.touches.length === 1 && target instanceof Element
   && !target.closest('input[type="range"]') ? event.touches[0] : undefined;
 }, { passive: true, signal: listeners.signal });

 document.addEventListener('touchmove', event => {
  const start = previous;
  previous = start && event.touches.length === 1 ? event.touches[0] : undefined;
  if (!start || !previous || !event.cancelable || !(event.target instanceof Element)) return;
  const dx = previous.clientX - start.clientX, dy = previous.clientY - start.clientY;
  if (dy > Math.abs(dx) && !canScrollTowardTop(event.target)) event.preventDefault();
 }, { passive: false, signal: listeners.signal });

 return () => listeners.abort();
}
