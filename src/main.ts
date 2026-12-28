import './style.css';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { SaveStore, SAVE_KEY } from './game/save';
import { SaveReadError } from './game/save-recovery';
import { App } from './ui/app';
import { connectNativeApp } from './platform/native';
import { openNativeSave } from './platform/native-save';
import { connectMobileBack, preventPullToRefresh } from './platform/mobile-web';

const root = document.querySelector<HTMLElement>('#app')!;

async function boot() {
 let store: SaveStore;
 const native = Capacitor.isNativePlatform();
 if (native) root.innerHTML = '<p class="save-startup" role="status">원정 기록을 불러오는 중입니다.</p>';
 try {
  store = native ? await openNativeSave(Preferences, () => window.localStorage.getItem(SAVE_KEY)) : new SaveStore();
  if (!store.persistent) throw new SaveReadError('unavailable');
 } catch (error) {
  const reason = error instanceof SaveReadError ? error.reason : 'unavailable';
  const message = reason === 'damaged' ? '저장 기록을 복구할 수 없습니다. 기존 기록을 보호하기 위해 게임 시작을 멈췄습니다.'
   : reason === 'newer' ? '더 최신 버전의 저장 기록입니다. 게임을 업데이트해 주세요.'
   : '저장 공간에 접근할 수 없습니다. 기기 설정과 남은 공간을 확인해 주세요.';
  root.innerHTML = `<div class="save-startup"><p role="alert">${message}</p><button class="button secondary" type="button">다시 시도</button></div>`;
  root.querySelector('button')?.addEventListener('click', () => { void boot(); }, { once: true });
  return;
 }
 if (import.meta.env.VITE_STAGE_PRACTICE === true && import.meta.env.VITE_BUILD_VERSION?.startsWith('TEST-') && location.hostname === 'everpath-balance-test.vercel.app' && !store.data.playtestGoldGranted) {
  store.data.gold = Math.min(1e9, store.data.gold + 100_000);
  store.data.playtestGoldGranted = true;
  store.write();
 }
 const app = new App(root, store);
 if (store.recovered) {
  const notice = document.createElement('p');
  notice.className = 'save-recovered';
  notice.setAttribute('role', 'status');
  notice.textContent = '직전 저장 기록을 복구했습니다.';
  root.append(notice);
  window.setTimeout(() => notice.remove(), 4200);
 }
 const mobileWeb = !native && navigator.maxTouchPoints > 0;
 const removeTouchGuard = mobileWeb ? preventPullToRefresh() : undefined;
 const removeBack = mobileWeb ? connectMobileBack(() => app.handleWebBack()) : undefined;
 const nativeLifecycle = connectNativeApp(app).catch(error => { console.warn('Native lifecycle unavailable', error); return async () => {}; });
 if (import.meta.hot) import.meta.hot.dispose(() => { removeBack?.(); removeTouchGuard?.(); void nativeLifecycle.then(cleanup => cleanup()); });
}

void boot();
