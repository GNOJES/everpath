import './style.css';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { parseSave, SAVE_KEY } from './game/save';
import { App } from './ui/app';
import { connectNativeApp } from './platform/native';
import { openNativeSave } from './platform/native-save';
import { connectMobileBack, preventPullToRefresh } from './platform/mobile-web';

const root = document.querySelector<HTMLElement>('#app')!;

async function boot() {
 let store;
 if (Capacitor.isNativePlatform()) {
  root.innerHTML = '<p class="save-startup" role="status">원정 기록을 불러오는 중입니다.</p>';
  try {
   store = await openNativeSave(Preferences, () => window.localStorage.getItem(SAVE_KEY));
  } catch (error) {
   console.warn('Native save unavailable', error);
   root.innerHTML = '<div class="save-startup"><p role="alert">저장 데이터를 불러오지 못했습니다.</p><button class="button secondary" type="button">다시 시도</button></div>';
   root.querySelector('button')?.addEventListener('click', () => { void boot(); }, { once: true });
   return;
  }
 }
 if (import.meta.env.VITE_STAGE_PRACTICE === true && import.meta.env.VITE_BUILD_VERSION?.startsWith('TEST-') && location.hostname === 'everpath-balance-test.vercel.app') {
  try {
   const raw = localStorage.getItem(SAVE_KEY);
   const save = raw === null ? parseSave(null) : JSON.parse(raw);
   if (save?.version === 1 && !save.playtestGoldGranted && Number.isSafeInteger(save.gold) && save.gold >= 0) {
    save.gold = Math.min(1e9, save.gold + 100_000);
    save.playtestGoldGranted = true;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
   }
  } catch (error) { console.warn('Playtest gold unavailable', error); }
 }
 const app = new App(root, store);
 const mobileWeb = !Capacitor.isNativePlatform() && navigator.maxTouchPoints > 0;
 const removeTouchGuard = mobileWeb ? preventPullToRefresh() : undefined;
 const removeBack = mobileWeb ? connectMobileBack(() => app.handleWebBack()) : undefined;
 const nativeLifecycle = connectNativeApp(app).catch(error => { console.warn('Native lifecycle unavailable', error); return async () => {}; });
 if (import.meta.hot) import.meta.hot.dispose(() => { removeBack?.(); removeTouchGuard?.(); void nativeLifecycle.then(cleanup => cleanup()); });
}

void boot();
