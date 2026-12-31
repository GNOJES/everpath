import { regionSongs } from '../game/audio';
import { backupLimit, decodeBackup, encodeBackup } from '../game/backup';
import { exportBackupFile } from '../platform/backup-file';
import type { SaveData } from '../game/types';
import Phaser from 'phaser';
import { ForestScene } from '../game/scene';
import { SaveStore, upgradeCost } from '../game/save';
import { RewardPreview, type Offer } from '../game/reward-preview';
import { GameSimulation } from '../game/simulation';
import { PRACTICE_LEVEL, StagePractice } from '../game/stage-practice';
import { DEFAULT_SFX_VOLUME, HEROES, SKILLS, PERMANENT, PASSIVES, BALANCE, WORLD, permanentBonus, permanentLimit, EVOLUTIONS } from '../game/config';
import { MIDDLE_BOSS_WAVES } from '../game/encounters';
import { isPreviewPack, portrait } from '../game/art';
import { formatTime } from '../game/math';
import { escapeHtml } from './html';
import { renderCombatReport, reportButton } from './combat-report';
import { renderCredits } from './credits';
import { icon } from './icons';
import { skillIcon } from './skill-icons';
import { renderPauseSkills, upgradeNumbers, weaponEvolutionHint } from './pause-skills';
import { DiagnosticsMonitor } from '../diagnostics/monitor';
import { exportDiagnosticLog } from '../diagnostics/export';
import { WORLD_MAP_EDGES, WORLD_NODES, edgeKey, worldNodeById } from '../game/world-map';
import type { HeroId, PermanentId, RelicId, RunState, RunResult, WorldNodeId } from '../game/types';

const stagePracticeEnabled = import.meta.env.VITE_STAGE_PRACTICE === true;

const rewardPreviewEnabled = stagePracticeEnabled || (import.meta.env.DEV && new URLSearchParams(location.search).has('rewardPreview'));

type Screen = 'title' | 'select' | 'worldmap' | 'run' | 'result' | 'shop' | 'settings' | 'credits' | 'diagnostics' | 'history';
const relicIcons: Record<string, string> = { ember: 'flame', flask: 'leaf', watch: 'watch', pack: 'compass', fang: 'sword', crest: 'leaf', slayer: 'trophy', stone: 'shield', compass: 'coin' };
const bossHints: Record<number, string> = {
 120: '바닥 화살표가 가리키는 돌진 경로에서 옆으로 벗어나세요.',
 240: '두 늑대의 돌진 경로를 살피고 옆으로 피하세요.',
 360: '덩굴과 발밑 포격 예고가 닿지 않는 곳으로 이동하세요.',
 480: '늑대의 돌진을 피하면서 정령의 덩굴과 포격 예고를 살피세요.',
};
// Leave the second half of the approach clear so the fork is visible as it arrives.
const bannerRemaining = 1.2;

export class App {
 private backupMessage = '';
 private backupBusy = false;
 private pendingBackup?: SaveData;
 private historyPage = 0;
 private historyReturn: Screen = 'settings';
 private rank = 0; private refundConfirm = false;
 private readonly developerTools = import.meta.env.DEV && new URLSearchParams(location.search).has('devtools');
 private diagnostics = new DiagnosticsMonitor(this.developerTools); private diagnosticReturn: Screen = 'settings'; private diagnosticExporting = false; private diagnosticMessage = '';
 private scene: ForestScene; private game: Phaser.Game;
 private reportResult?: RunResult;
 private rewards?: RewardPreview;
 private offer?: Offer;
 private healButton?: HTMLButtonElement;
 private screen: Screen = 'title'; private hero: HeroId; private sim?: GameSimulation;
 private root: HTMLElement; private overlay: HTMLElement; private hud: HTMLElement; private previousStatus = ''; private lastHud = 0;
 private readonly miniPolish: boolean;
 private touchInput = false;
 private readonly combatPolish: boolean;
 private upgradeLoadout = false;
 private settingsReturn: Screen = 'title'; private shopReturn: Screen = 'title'; private worldMapReturn: Screen = 'select'; private selectedMapNode: WorldNodeId = 'forest_1'; private lastResult?: RunResult; private newRecord = false; private showingClearBanner = false;
 constructor(element: HTMLElement, private readonly store = new SaveStore()) {
  const preview = import.meta.env.DEV ? new URLSearchParams(window.location.search) : undefined;
  const art = preview?.get('art') ?? null;
  const pack = isPreviewPack(art) ? art : art === null ? 'mini' : undefined;
  const storybook = !!pack || art === 'storybook' || art === 'storybook-cc0';
  this.miniPolish = pack === 'mini' && preview?.get('polish') !== 'classic';
  this.combatPolish = this.miniPolish && preview?.get('combat') !== 'classic';
  this.scene = new ForestScene(storybook, art === 'storybook-cc0', pack,
   pack === 'mini' && (this.miniPolish || preview?.get('enemies') === 'mini'), this.miniPolish,
   this.miniPolish, this.combatPolish);
  element.classList.toggle('storybook-preview', storybook);
  element.classList.toggle('mini-world', pack === 'mini');
  element.classList.toggle('mini-polish', this.miniPolish);
  this.hero = store.data.lastHero;
  this.root = element;
  element.innerHTML = `<div class="shell"><header class="site-header"><a class="brand" href="/" aria-label="EVERPATH 타이틀">EVERPATH</a><button class="icon-button" data-action="sound" aria-label="효과음 켜기 / 끄기">${icon('sound')}</button></header>
  <main class="expedition-layout"><aside class="journal left-journal"><section class="records"><div class="section-label">${icon('trophy')} 원정 기록</div><div class="record-row"><span>최고 생존</span><strong id="best-time">00:00</strong></div><div class="record-row"><span>최고 처치</span><strong id="best-kills">0 <small>마리</small></strong></div><div class="record-row"><span>완료한 원정</span><strong id="total-runs">0 <small>회</small></strong></div></section></aside>
  <section class="game-column" aria-label="EVERPATH 게임"><div id="hud" class="hud hidden"></div><div id="diagnostics-hud" class="diagnostics-hud hidden"></div><div class="game-frame"><div id="game-canvas"></div><div id="time-stop-fx" class="time-stop-fx" hidden><span>시간 정지</span></div><button type="button" class="time-stop-button" data-action="time-stop" aria-label="시간의 회중시계 · 0회 남음" hidden>${icon('watch')}<b>0</b></button><div id="overlay" class="overlay"></div><p id="save-warning" role="alert" hidden><span></span> <button type="button" data-action="save-retry">다시 저장</button></p></div></section>
  <aside class="journal right-journal"><div class="section-label">${icon('compass')} 조작</div><p>이동 · WASD / 방향키 / 드래그</p><p>일시정지 · ESC</p><p>공격은 자동으로 진행됩니다.</p></aside></main>
  <footer class="site-footer"><span id="save-status">이 기기에 자동 저장</span></footer></div>`;
  if (rewardPreviewEnabled) {
   this.healButton = document.createElement('button');
   this.healButton.className = 'preview-heal';
   this.healButton.dataset.action = 'preview-heal';
   this.healButton.innerHTML = '회복 <small>체험</small>';
   this.healButton.hidden = true;
   element.querySelector('.game-frame')!.append(this.healButton);
  }
  store.onPersistenceChange = () => this.syncSaveStatus();
  this.overlay = element.querySelector('#overlay')!; this.hud = element.querySelector('#hud')!;
  element.addEventListener('pointerdown', event => {
   this.touchInput = event.pointerType === 'touch' || event.pointerType === 'pen';
  });
  element.addEventListener('click', event => this.onClick(event));
  element.addEventListener('change', event => {
   const input = event.target as HTMLInputElement;
   if (input.id === 'backup-file' && input.files?.[0]) void this.readBackup(input.files[0]);
  });
  element.addEventListener('input', event => this.onSlider(event));
  window.addEventListener('blur', () => this.suspendInBackground());
  window.addEventListener('focus', () => this.resumeUpgradeMusic());
  window.addEventListener('resize', () => this.autoPause());
  document.addEventListener('visibilitychange', () => {
   if (document.hidden) this.suspendInBackground();
   else this.resumeUpgradeMusic();
  });
  this.scene.onReady = () => { this.render(); this.syncRecords(); };
  this.scene.onPause = () => this.togglePause(); this.scene.onFrame = (state, endFxTime) => this.onFrame(state, endFxTime);
  this.scene.onInputObservation = event => this.diagnostics.observeInput(event); this.scene.onInputFrame = at => this.diagnostics.consumeInput(at); this.diagnostics.onChange = () => this.updateDiagnostics();
  this.game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game-canvas', width: WORLD.width, height: WORLD.height, backgroundColor: '#233d2e', pixelArt: true, roundPixels: true, antialias: false, scene: this.scene, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, render: { pixelArt: true, antialias: false, roundPixels: true }, audio: { noAudio: true }, banner: false });
  this.scene.audio.music = this.store.data.settings.music; this.scene.audio.sfx = this.store.data.settings.sfx;
  window.addEventListener('pagehide', () => { this.suspendInBackground(); this.store.write(); });
  window.addEventListener('pageshow', () => this.resumeUpgradeMusic());
  // Kept as an owned field so lifecycle is explicit when embedding this app later.
  void this.game;
 }
 private onClick(event: MouseEvent) {
  if (this.backupBusy) return;
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-action]'); if (!button || button.disabled) return;
  const action = button.dataset.action!;
  this.scene.audio.unlock();
  this.scene.audio.click(action.endsWith('-back') ? 'back'
   : action === 'start' || action === 'upgrade' || action === 'relic' || action === 'resume-checkpoint' || action === 'buy' || action === 'retry' ? 'confirm' : 'touch');
  if (this.offer) {
   if (action === 'offer-accept' || action === 'offer-cancel') this.resolveOffer(action === 'offer-accept');
   return;
  }
  if (action === 'preview-heal') this.showOffer('heal');
  else if (action === 'preview-reroll') this.showOffer('reroll');
  else if (action === 'preview-gold') this.showOffer('gold');
  else if (action === 'report') {
   const record = button.dataset.index === undefined ? this.lastResult : this.store.data.history[Number(button.dataset.index)];
   if (record?.report) { this.reportResult = record; this.showReport(false); }
  }
  else if (action === 'report-back') this.closeReport();
  else if (action === 'report-attack' || action === 'report-defense') this.showReport(action === 'report-defense');
  else if (action === 'embark') { this.screen = 'select'; this.render(); }
  else if (action === 'hero') { const id = button.dataset.hero as HeroId; if (!Object.hasOwn(HEROES, id)) return; this.hero = id; this.store.data.lastHero = id; this.store.write(); this.render(); }
  else if (action === 'start') this.startRun();
  else if (action === 'practice' && stagePracticeEnabled && this.screen === 'worldmap' && this.worldMapReturn === 'select') {
   const node = worldNodeById(this.selectedMapNode);
   if (node.act > 1) this.startRun(new StagePractice(this.hero, this.store.data, this.rank, node));
  }
  else if (action === 'resume-checkpoint') this.resumeCheckpoint();
  else if (action === 'worldmap') { this.worldMapReturn = this.screen; this.screen = 'worldmap'; this.render(); }
  else if (action === 'worldmap-back') { this.screen = this.worldMapReturn; this.render(); }
  else if (action === 'map-node') { this.selectedMapNode = button.dataset.node as WorldNodeId; this.render(); }
  else if (action === 'retry') {
   this.sim = undefined;
   this.scene.setRun();
   this.screen = 'select';
   this.render();
  }
  else if (action === 'title') { if (this.sim && !this.practicing && this.sim.state.status !== 'gameover') this.store.settle(this.sim.result()); this.sim = undefined; this.scene.setRun(); this.screen = 'title'; this.render(); }
  else if (action === 'time-stop' && this.sim?.activateTimeStop()) this.updateTimeStop(this.sim.state);
  else if (action === 'pause' || action === 'resume' || action === 'hud-loadout') this.togglePause();
  else if (action === 'upgrade-loadout' || action === 'upgrade-loadout-back') this.toggleUpgradeLoadout();
  else if (action === 'run-speed' && this.screen === 'run' && this.sim?.state.status === 'paused') {
   const speed = button.dataset.speed === '2' ? 2 : 1;
   this.sim.speedMultiplier = speed;
   for (const option of this.overlay.querySelectorAll<HTMLButtonElement>('[data-action="run-speed"]')) {
    option.setAttribute('aria-pressed', String(option.dataset.speed === String(speed)));
   }
  }
  else if (action === 'reroll' && this.sim?.rerollChoices()) this.render();
  else if (action === 'upgrade') {
   if (this.sim?.chooseUpgrade(button.dataset.id!)) {
    this.previousStatus = '';
    this.onFrame(this.sim.state);
   }
  }
  else if (action === 'relic') {
   if (this.sim?.chooseRelic(button.dataset.id as RelicId)) {
    this.previousStatus = '';
    this.onFrame(this.sim.state);
   }
  }
  else if (action === 'history') { this.historyReturn = this.screen; this.historyPage = 0; this.screen = 'history'; this.render(); }
  else if (action === 'history-page') { this.historyPage += Number(button.dataset.direction); this.render(); }
  else if (action === 'history-back') { this.screen = this.historyReturn; this.render(); }
  else if (action === 'shop') { this.shopReturn = this.screen === 'result' ? 'result' : 'title'; this.screen = 'shop'; this.render(); }
  else if (action === 'shop-back') { this.screen = this.shopReturn; this.render(); }
  else if (action === 'rank') { this.rank = Math.min(this.store.data.challengeUnlocked, Number(button.dataset.rank) || 0); this.render(); }
  else if (action === 'refund-preview') { this.refundConfirm = true; this.render(); }
  else if (action === 'refund-cancel') { this.refundConfirm = false; this.render(); }
  else if (action === 'refund-confirm') { this.store.refundUpgrades(); this.refundConfirm = false; this.render(); }
  else if (action === 'buy' || action === 'downgrade') {
   const id = button.dataset.id as PermanentId;
   const changed = action === 'buy' ? this.store.purchase(id) : this.store.downgrade(id);
   if (changed) {
    this.render();
    if (event.detail === 0) {
     const control = this.overlay.querySelector<HTMLButtonElement>(`[data-action="${action}"][data-id="${id}"]`);
     (control?.disabled ? this.overlay.querySelector<HTMLButtonElement>(`[data-action="${action === 'buy' ? 'downgrade' : 'buy'}"][data-id="${id}"]`) : control)?.focus();
    }
   }
  }
  else if (action === 'settings') { this.settingsReturn = this.screen; this.pendingBackup = undefined; this.backupMessage = ''; this.screen = 'settings'; this.render(); }
  else if (action === 'credits') { this.screen = 'credits'; this.render(); }
  else if (action === 'credits-back') { this.screen = 'settings'; this.render(); }
  else if (action === 'backup-export') void this.backupAction(async () => exportBackupFile(encodeBackup(this.store.data)));
  else if (action === 'backup-select') this.overlay.querySelector<HTMLInputElement>('#backup-file')?.click();
  else if (action === 'backup-cancel') { this.pendingBackup = undefined; this.backupMessage = '복원을 취소했습니다.'; this.render(); }
  else if (action === 'backup-restore' && this.pendingBackup) void this.applyBackup(this.pendingBackup);
  else if (action === 'diagnostics') { this.diagnosticReturn = this.screen; this.autoPause(); this.screen = 'diagnostics'; this.render(); }
  else if (action === 'diagnostics-back') { this.screen = this.diagnosticReturn; this.render(); }
  else if (action === 'diagnostics-toggle') { this.diagnostics.setEnabled(!this.diagnostics.enabled); this.render(); }
  else if (action === 'diagnostics-new') { this.diagnostics.newSession(); this.diagnosticMessage = '새 기록을 시작했습니다. 이전 메모리 기록은 초기화했습니다.'; this.render(); }
  else if (action === 'diagnostics-export') { void this.exportDiagnostics(); }
  else if (action === 'settings-back') { this.screen = this.settingsReturn; this.render(); }
  else if (action === 'save-retry') this.store.write();
  else if (action === 'sound') { this.store.data.settings.sfx = this.store.data.settings.sfx ? 0 : DEFAULT_SFX_VOLUME; this.scene.audio.sfx = this.store.data.settings.sfx; this.store.write(); this.syncSound(); }
  this.syncRecords();
 }
 private onSlider(event: Event) { if ((event.target as HTMLElement).id === 'diagnostics-note') { this.diagnostics.note = (event.target as HTMLTextAreaElement).value.slice(0, 200); return; } const input = event.target as HTMLInputElement; const key = input.dataset.volume as 'music' | 'sfx' | undefined; if (!key) return; this.scene.audio.unlock(); const value = Number(input.value) / 100; this.store.data.settings[key] = value; this.scene.audio[key] = value; this.store.write(); const label = this.overlay.querySelector(`#volume-${key}`); if (label) label.textContent = `${input.value}%`; this.syncSound(); }
 private get practicing() { return stagePracticeEnabled && this.sim instanceof StagePractice; }
 private get preparingPractice() { return stagePracticeEnabled && this.sim instanceof StagePractice && this.sim.preparing; }
 private startRun(practice?: StagePractice) {
  this.scene.audio.drawBattleTrack();
  this.sim = practice ?? new GameSimulation(this.hero, this.store.data, Math.random, this.rank);
  this.rewards = rewardPreviewEnabled ? new RewardPreview(this.sim) : undefined;
  if (!practice) {
   this.store.clearCheckpoint();
   this.store.data.lastHero = this.hero; this.store.write();
   this.sim.onCheckpoint = this.saveCheckpoint;
  }
  this.scene.setRun(this.sim); this.screen = 'run'; this.previousStatus = this.sim.state.status; this.showingClearBanner = false; this.render();
 }
 private resumeCheckpoint() {
  const cp = this.store.data.checkpoint;
  if (!cp) return;
  this.scene.audio.drawBattleTrack();
  this.hero = cp.hero;
  this.rank = cp.rank;
  this.sim = new GameSimulation(cp.hero, this.store.data, Math.random, cp.rank, { checkpoint: cp });
  this.rewards = rewardPreviewEnabled ? new RewardPreview(this.sim, cp.previewRewards) : undefined;
  this.sim.onCheckpoint = this.saveCheckpoint;
  this.scene.setRun(this.sim); this.screen = 'run'; this.previousStatus = 'running'; this.showingClearBanner = false; this.render();
 }
 private saveCheckpoint: NonNullable<GameSimulation['onCheckpoint']> = cp => {
  if (this.rewards) cp.previewRewards = { ...this.rewards.uses };
  this.store.saveCheckpoint(cp, cp.route);
 };
 private finishRun() {
  this.lastResult = this.sim!.result();
  this.newRecord = !this.practicing && this.lastResult.time > this.store.data.bestTime;
  if (!this.practicing) this.store.settle(this.lastResult);
  this.syncRecords();
 }
 private showOffer(kind: Offer) {
  const rewards = this.rewards, sim = this.sim;
  if (!rewards || !sim || this.offer) return;
  if (kind === 'heal') {
   if (!rewards.canHeal || sim.state.status !== 'running') return;
   sim.pause();
  }
  if (kind === 'revive' && !rewards.canRevive) return;
  if (kind === 'reroll' && (this.preparingPractice || !rewards.canReroll)) return;
  if (kind === 'gold' && (this.screen !== 'result' || !rewards.extraGold)) return;
  this.offer = kind;
  this.scene.controls.reset();
  const copy = {
   revive: ['다시 일어서기', '최대 체력의 50%로 부활하고 2초간 무적이 됩니다.'],
   heal: ['중간보스 처치 보상', '최대 체력의 30%를 즉시 회복합니다.'],
   reroll: ['한 번 더 뽑기', '현재 강화 카드 3장을 다시 뽑습니다.'],
   gold: ['획득 골드 +50%', `이번 원정에 ${rewards.extraGold}G를 더합니다.${this.practicing ? ' 막 연습에서는 저장되지 않습니다.' : ''}`],
  }[kind];
  const dialog = document.createElement('dialog');
  dialog.className = 'preview-offer';
  dialog.setAttribute('aria-labelledby', 'offer-title');
  dialog.innerHTML = `<small>광고 보상 체험 · 원정당 1회</small><h2 id="offer-title">${copy[0]}</h2>
   <p>${copy[1]}${kind === 'heal' || kind === 'reroll' ? '<br>받으면 이번 원정에서 부활과 다른 광고 보상은 쓸 수 없습니다.' : ''}</p><button class="button primary" data-action="offer-accept">광고 없이 받기</button>
   <button class="button secondary" data-action="offer-cancel">${kind === 'revive' ? '원정 종료' : '나중에'}</button>`;
  dialog.oncancel = event => { event.preventDefault(); this.dismissOffer(); };
  this.root.append(dialog);
  dialog.showModal();
 }
 private dismissOffer() {
  // Back must never forfeit an expedition.
  if (this.offer && this.offer !== 'revive') this.resolveOffer(false);
 }
 private resolveOffer(accept: boolean) {
  const rewards = this.rewards, sim = this.sim, kind = this.offer;
  if (!kind || !rewards || !sim) return;
  const dialog = this.root.querySelector<HTMLDialogElement>('.preview-offer')!;
  dialog.close();
  dialog.remove();
  this.offer = undefined;
  if (kind === 'revive') {
   if (accept && rewards.revive()) this.scene.audio.resume();
   else { this.finishRun(); this.screen = 'result'; }
  } else if (kind === 'heal') {
   if (accept) rewards.heal();
   sim.resume();
   this.scene.audio.resume();
  } else if (accept && kind === 'reroll') rewards.reroll();
  else if (accept && kind === 'gold' && this.lastResult) {
   rewards.claimGold(this.lastResult, this.practicing ? undefined : this.store);
   this.syncRecords();
  }
  // Reopening a saved act must not restore an already spent reward.
  const cp = this.store.data.checkpoint;
  if (accept && !this.practicing && cp?.runId === sim.state.runId) {
   cp.previewRewards = { ...rewards.uses };
   this.store.write();
  }
  this.scene.controls.reset();
  this.previousStatus = sim.state.status;
  this.render();
 }
 suspendForNative() { this.diagnostics.setForeground(false, 'native'); this.suspendInBackground(); this.store.write(); }
 resumeForNative() { this.diagnostics.setForeground(true, 'native'); if (!this.store.persistent) this.store.write(); this.resumeUpgradeMusic(); }
 handleWebBack(): boolean {
  if (this.offer) { this.dismissOffer(); return true; }
  if (this.reportResult) { this.closeReport(); return true; }
  if (this.backupBusy) return true;
  const detail = this.overlay.querySelector<HTMLDetailsElement>('details[open]');
  if (detail) { detail.open = false; return true; }
  if (this.screen === 'worldmap') {
   this.screen = this.worldMapReturn;
   this.render();
   return true;
  }
  if (this.screen === 'shop' && this.refundConfirm) {
   this.refundConfirm = false;
   this.render();
   return true;
  }
  if (this.screen === 'run' && this.sim?.state.status === 'upgrade') {
   this.scene.controls.reset();
   if (this.upgradeLoadout) this.toggleUpgradeLoadout();
   return true;
  }
  return this.handleNativeBack();
 }
 handleNativeBack(): boolean {
  if (this.offer) { this.dismissOffer(); return true; }
  if (this.reportResult) { this.closeReport(); return true; }
  if (this.backupBusy) return true;
  this.scene.controls?.reset();
  if (this.screen === 'title') return false;
  if (this.screen === 'run') {
   if (this.sim?.state.status === 'paused') this.scene.audio.unlock();
   this.togglePause(); // A mandatory level choice remains open; it cannot be skipped.
   return true;
  }
  if (this.screen === 'history') this.screen = this.historyReturn;
  else if (this.screen === 'credits') this.screen = 'settings';
  else if (this.screen === 'diagnostics') this.screen = this.diagnosticReturn;
  else if (this.screen === 'settings') this.screen = this.settingsReturn;
  else if (this.screen === 'shop') this.screen = this.shopReturn;
  else { this.sim = undefined; this.scene.setRun(); this.screen = 'title'; }
  this.render(); this.syncRecords(); return true;
 }
 private autoPause() { this.scene.controls?.reset(); if (this.screen === 'run' && this.sim?.state.status === 'running') { this.sim.pause(); this.render(); } }
 private suspendInBackground() { this.autoPause(); this.scene.audio.suspend(); }
 private resumeUpgradeMusic() {
  if (!document.hidden && this.screen === 'run' && this.sim?.state.status === 'upgrade') this.scene.audio.resume();
 }
 private togglePause() {
  if (this.offer) return;
  if (this.screen !== 'run' || !this.sim) return;
  const status = this.sim.state.status;
  if (status === 'running') this.sim.pause();
  else if (status === 'paused') { this.scene.audio.resume(); this.sim.resume(); }
  else if (status === 'upgrade') { this.toggleUpgradeLoadout(); return; }
  else return;
  this.scene.controls.reset(); this.previousStatus = this.sim.state.status; this.render();
 }
 private toggleUpgradeLoadout() {
  if (!this.combatPolish || this.screen !== 'run' || this.sim?.state.status !== 'upgrade') return;
  this.upgradeLoadout = !this.upgradeLoadout;
  this.scene.controls.reset();
  this.render();
  const action = this.upgradeLoadout ? 'upgrade-loadout-back' : 'upgrade-loadout';
  this.overlay.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)?.focus({ preventScroll: true });
 }
 private syncDiagnosticContext(state = this.sim?.state) {
  if (this.diagnostics.enabled) this.diagnostics.setContext({ screen: this.screen, running: this.screen === 'run' && state?.status === 'running', hero: state?.hero, runId: state?.runId, elapsed: state?.elapsed, level: state?.level, hp: state?.player.hp, enemies: state?.enemies.length ?? 0, projectiles: state?.projectiles.length ?? 0, effects: state?.effects.length ?? 0, input: this.scene.controls?.snapshot() });
 }
 private onFrame(state?: RunState, endFxTime = 0) {
  this.syncDiagnosticContext(state);
  if (!state || this.screen !== 'run' || this.offer) return;
  if (state.status !== this.previousStatus) {
   this.previousStatus = state.status; this.scene.controls.reset();
   if (state.status === 'gameover' || state.status === 'victory') {
    if (!this.rewards?.canRevive) this.finishRun();
   }
   this.upgradeLoadout = false;
   this.showingClearBanner = state.status === 'crossroad' && state.crossroadLock > bannerRemaining;
   const upgradeEntrance = state.status === 'upgrade' && this.scene.combatEffectsEnabled && !this.preparingPractice;
   if (state.status === 'upgrade') this.scene.audio.levelUp(upgradeEntrance);
   this.render(upgradeEntrance);
  } else if (state.status === 'crossroad' && this.showingClearBanner && state.crossroadLock <= bannerRemaining) {
   this.showingClearBanner = false;
   this.render();
  }
  if ((state.status === 'gameover' && endFxTime >= 1.05) || (state.status === 'victory' && endFxTime >= 1.72)) {
   if (this.rewards?.canRevive) { this.showOffer('revive'); return; }
   this.screen = 'result'; this.render(); return;
  }
  if (performance.now() - this.lastHud > 70) { this.lastHud = performance.now(); this.updateHud(state); }
 }
 private syncSound() { const button = this.root.querySelector('[data-action="sound"]'); if (button) button.innerHTML = icon(this.store.data.settings.sfx ? 'sound' : 'mute'); }
 private syncRecords() {
  const s = this.store.data; this.root.querySelector('#best-time')!.textContent = formatTime(s.bestTime); this.root.querySelector('#best-kills')!.innerHTML = `${s.bestKills} <small>마리</small>`; this.root.querySelector('#total-runs')!.innerHTML = `${s.totalRuns} <small>회</small>`;
  this.syncSaveStatus(); this.syncSound();
 }
 private syncSaveStatus() {
  const available = this.store.persistent;
  this.root.querySelector('#save-status')!.textContent = available ? '이 기기에 자동 저장' : '변경 사항을 저장하지 못했습니다';
  const warning = this.root.querySelector<HTMLElement>('#save-warning')!;
  warning.hidden = available && this.store.recoveryReady;
  warning.querySelector('span')!.textContent = available ? '저장했지만 복구본을 만들지 못했습니다.' : '저장하지 못했습니다.';
 }
 private topbar(title: string, action: string) { return `<div class="modal-topbar"><button class="icon-button" data-action="${action}" aria-label="뒤로">${icon('back')}</button><span>${title}</span><span class="purse">${icon('coin')} ${this.store.data.gold.toLocaleString()}</span></div>`; }
 private render(upgradeEntrance = false) {
  this.scene.audio.syncMusic(this.sim?.state.status, this.sim?.state.finalSpawned, worldNodeById(this.sim?.state.actNode).theme);
  this.syncDiagnosticContext();
  this.hud.classList.toggle('hidden', this.screen !== 'run'); this.overlay.className = `overlay screen-${this.screen}`;
  if (this.screen === 'credits') {
   this.overlay.innerHTML = `<div class="menu-panel credits-panel">${this.topbar('라이선스', 'credits-back')}${renderCredits()}</div>`;
  } else if (this.screen === 'title') this.renderTitle(); else if (this.screen === 'select') this.renderSelect(); else if (this.screen === 'worldmap') this.renderWorldMap(); else if (this.screen === 'shop') this.renderShop(); else if (this.screen === 'settings') this.renderSettings(); else if (this.screen === 'diagnostics') this.renderDiagnostics(); else if (this.screen === 'history') this.renderHistory(); else if (this.screen === 'result') this.renderResult(); else this.renderRun(upgradeEntrance);
  this.updateTimeStop(this.sim?.state);
  this.updateDiagnostics();
 }
 private renderTitle() {
  const cp = this.store.data.checkpoint;
  this.overlay.innerHTML = `<div class="title-screen">
   <div class="title-logo"><span class="title-version"></span><h1>EVERPATH</h1></div>
   <div class="title-actions">
    <button class="button primary embark-button" data-action="embark">${icon('compass')}<span>모험 시작</span>${icon('right')}</button>
    ${cp ? `<button class="button secondary resume-checkpoint-button" data-action="resume-checkpoint">${icon('play')}<span>${cp.act}막 이어하기 · ${escapeHtml(worldNodeById(cp.actNode).shortName)}</span></button>` : ''}
    <div class="secondary-actions">
     <button class="button secondary" data-action="shop">${icon('leaf')} 영웅 강화 <span class="mini-coin">${this.store.data.gold.toLocaleString()}</span></button>
     <button class="button secondary settings-button" data-action="settings" aria-label="설정">${icon('settings')}</button>
    </div>
   </div>
  </div>`;
  this.overlay.querySelector('.title-version')!.textContent = `ver. ${import.meta.env.VITE_BUILD_VERSION ?? 'dev'}`;
 }
 private renderSelect() {
  const selected = HEROES[this.hero];
  const evolution = `<p class="hero-clear-record">클리어 ${this.store.data.clears[this.hero]}회 · 무기 진화: ${escapeHtml(EVOLUTIONS[this.hero].name)}
   <br>조건: 원정 Lv.${BALANCE.evolutionUnlockLevel} · 기본무기 ${BALANCE.weaponMax} + ${escapeHtml(PASSIVES[EVOLUTIONS[this.hero].passive].name)} ${EVOLUTIONS[this.hero].requiredPassiveLevel}</p>`;
  const skills = `<div class="starting-skills">${selected.skills.map(id => {
   const skill = SKILLS[id];
   return `<span title="${skill.unlockLevel && skill.unlockLevel > 2 ? `원정 Lv.${skill.unlockLevel}부터 · ` : ''}${escapeHtml(skill.description)}">${skillIcon(skill.icon)} ${escapeHtml(skill.name)}</span>`;
  }).join('')}</div>`;
  this.overlay.innerHTML = `<div class="menu-panel">${this.topbar('영웅 선택', 'title')}
   <div class="menu-heading select-heading"><h2>누구와 떠날까요?</h2><button class="text-button map-link-button" data-action="worldmap">${icon('compass')} ${stagePracticeEnabled ? '막 테스트' : '탐험 지도'}</button></div>
   <div class="hero-cards">${Object.values(HEROES).map(h => `<button class="hero-card ${this.hero === h.id ? 'selected' : ''}" data-action="hero" data-hero="${h.id}" aria-pressed="${this.hero === h.id}" style="--hero-color:${h.color}">
    <span class="hero-role">${escapeHtml(h.role)}</span><div class="hero-portrait-scene">${portrait(h.id)}</div><strong>${escapeHtml(h.name)}</strong>
   </button>`).join('')}</div>
   <div class="hero-detail" style="--hero-color:${selected.color}">
    <div class="hero-detail-title"><span class="skill-icon">${skillIcon(selected.icon)}</span><div><h3>${escapeHtml(selected.name)} <small>· ${escapeHtml(selected.role)}</small></h3></div></div>
    <p>${escapeHtml(this.miniPolish ? selected.approach : selected.description)}</p>
    ${this.miniPolish ? '' : evolution}
    <div class="hero-base-stats"><span>HP <b>${selected.hp}</b></span><span>이동 <b>${selected.speed}</b></span><span>무기 <b>${escapeHtml(selected.weapon)}</b></span></div>
    ${this.miniPolish ? `<details class="hero-notes"><summary>스킬과 무기 진화</summary>${skills}${evolution}</details>` : skills}
   </div>
   <div class="menu-bottom">
    ${this.miniPolish && this.store.data.challengeUnlocked === 0 ? '<small class="challenge-note">모르바 격파 후 도전 단계 해금</small>' : ''}
    <div class="challenge-selector" aria-label="도전 단계">${[0, 1, 2, 3].map(rank => `<button data-action="rank" data-rank="${rank}" aria-pressed="${rank === this.rank}" ${rank > this.store.data.challengeUnlocked ? 'disabled' : ''}>${rank === 0 ? '첫 원정' : `도전 ${rank}${rank > this.store.data.challengeUnlocked && !this.miniPolish ? ' · 잠김' : ''}`}</button>`).join('')}</div>
    <button class="button primary" data-action="start">${icon('play')} 숲으로 떠나기 ${icon('right')}</button>
   </div>
  </div>`;
 }
 private renderShop() {
  const { gold, upgrades, invested } = this.store.data;
  this.overlay.innerHTML = `<div class="menu-panel shop-panel">${this.topbar('영웅 강화', 'shop-back')}
   <div class="gold-wallet"><div class="shop-hero">${portrait(this.hero)}<h2>보유 골드</h2></div><strong aria-label="보유 골드">${icon('coin')} ${gold.toLocaleString()}</strong></div>
   <div class="shop-list">${(Object.keys(PERMANENT) as PermanentId[]).map(id => {
    const item = PERMANENT[id], level = upgrades[id], max = permanentLimit(id), maxed = level >= max, cost = upgradeCost(level, id);
    const refund = this.store.upgradeRefund(id), bonus = Number((permanentBonus(id, level) * 100).toFixed(1));
    return `<div class="shop-item" data-permanent="${id}">
     <button class="buy-button step-button" aria-label="${item.description} 한 단계 낮추기 · ${refund.toLocaleString()} 골드 환불" data-action="downgrade" data-id="${id}" ${level ? '' : 'disabled'}><b>−</b><small>${level ? refund.toLocaleString() : '—'}</small></button>
     <div class="shop-item-copy">
      <h3>${icon(item.icon)}<span>${item.description}</span></h3>
      <div class="shop-values">
       <span class="shop-rank">${item.step === 0 ? '충전' : '단계'} <strong>${level}</strong><span>/${max}${item.step === 0 ? '회' : ''}</span></span>
       <strong class="shop-bonus">${id === 'timeStop' ? '2초 정지' : id === 'reroll' ? '원정마다 충전' : `+${bonus}%`}</strong>
      </div>
      <div class="shop-meter" role="meter" aria-label="${item.description} 강화" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${level}"><i style="width:${level / max * 100}%"></i></div>
     </div>
     <button class="buy-button step-button" aria-label="${item.description} 한 단계 올리기 · ${maxed ? '최대 레벨' : cost.toLocaleString() + ' 골드'}" data-action="buy" data-id="${id}" ${maxed || gold < cost ? 'disabled' : ''}><b>+</b><small>${maxed ? '최대' : cost.toLocaleString()}</small></button>
    </div>`;
   }).join('')}</div>
   <p class="shrine-tip">− 환불 · + 구매 · 다음 원정부터 적용</p>
   <div class="menu-bottom">${this.refundConfirm ? `<div class="refund-section"><button class="button secondary" data-action="refund-confirm">전체 초기화 · ${invested.toLocaleString()} 골드 환불</button><button class="text-button" data-action="refund-cancel">취소 · 유지하기</button></div>` :
    `<button class="text-button" data-action="refund-preview" ${invested === 0 ? 'disabled' : ''}>영웅 강화 초기화 · 전액 환불</button>`}
    <button class="button primary" data-action="shop-back">${icon('back')} 원정 준비로 돌아가기</button>
   </div></div>`;
 }
 private async backupAction(action: () => Promise<string>) {
  this.backupBusy = true;
  this.overlay.inert = true;
  try { this.backupMessage = await action(); }
  catch { this.backupMessage = '작업을 완료하지 못했습니다. 백업 파일과 저장 위치를 확인하세요.'; }
  finally {
   this.backupBusy = false;
   this.overlay.inert = false;
   if (this.screen === 'settings') this.render();
  }
 }
 private async readBackup(file: File) {
  this.pendingBackup = undefined;
  await this.backupAction(async () => {
   if (file.size > backupLimit) throw new Error('File too large');
   this.pendingBackup = decodeBackup(await file.text());
   return '';
  });
 }
 private async applyBackup(save: SaveData) {
  await this.backupAction(async () => {
   await this.store.restore(save);
   this.pendingBackup = undefined;
   this.hero = save.lastHero;
   this.rank = Math.min(this.rank, save.challengeUnlocked);
   this.scene.audio.music = save.settings.music;
   this.scene.audio.sfx = save.settings.sfx;
   this.syncSound();
   this.syncRecords();
   return '백업에서 저장 데이터를 복원했습니다.';
  });
 }
 private backupControls() {
  const save = this.pendingBackup;
  return `<section class="backup-controls"><h3>저장 데이터 백업·복원</h3>
   <button class="button secondary" data-action="backup-export">JSON 백업 내보내기</button>
   ${this.settingsReturn === 'run' ? '<p>복원은 원정을 마친 뒤 타이틀 설정에서 할 수 있습니다.</p>' :
    `<input hidden id="backup-file" type="file" accept=".json,application/json"><button class="button secondary" data-action="backup-select">백업 파일 선택</button>`}
   ${save ? `<p>보유 골드 ${save.gold.toLocaleString()} · 영구 강화 합계 ${Object.values(save.upgrades).reduce((a,b) => a+b,0)}레벨 · 최근 원정 ${save.history.length}건</p><p>현재 진행 상황을 이 백업으로 교체합니다.</p><button class="button primary" data-action="backup-restore">이 백업으로 복원</button><button class="text-button" data-action="backup-cancel">취소</button>` : ''}
   <p class="backup-message" role="status">${this.backupMessage}</p></section>`;
 }
 private renderSettings() {
  const region = this.settingsReturn === 'run' && this.sim && this.sim.state.act > 1
   ? worldNodeById(this.sim.state.actNode) : undefined;
  const sliders = `<div class="settings-sliders">${(['music', 'sfx'] as const).map(key => {
   const name = key === 'music' ? '배경음' : '효과음';
   const pct = Math.round(this.store.data.settings[key] * 100);
   return `<label><span>${icon(key === 'music' ? 'leaf' : 'sound')} ${name}<b id="volume-${key}">${pct}%</b></span>
    <input aria-label="${name} 음량" type="range" min="0" max="100" value="${pct}" data-volume="${key}"></label>`;
  }).join('')}</div>`;
  const utilities = `${this.developerTools ? '<button class="button secondary" data-action="diagnostics">실기기 진단 · 로그</button>' : ''}
   <button class="button secondary" data-action="history">최근 원정 기록</button>
   <button class="button secondary" data-action="credits">제작진·라이선스</button>`;
  this.overlay.innerHTML = `<div class="menu-panel settings-panel">${this.topbar('설정', 'settings-back')}
   <div class="menu-heading"><h2>${this.miniPolish ? '사운드' : '설정'}</h2></div>
   ${sliders}
   ${region && region.theme !== 'forest' ? `<p>${region.shortName} · ${this.sim?.state.finalSpawned ? '보스전' : regionSongs[region.theme]}</p>` : ''}
   <details class="settings-controls"><summary>${this.miniPolish ? '조작 방법' : '이동 방법'}</summary>
    <p>PC · WASD, 방향키, 마우스 드래그</p><p>모바일 · 화면을 끌어서 이동</p>
    <p>${this.miniPolish ? '자동 공격 · 일시정지는 상단 버튼 또는 ESC' : '일시정지 · ESC 또는 상단 버튼'}</p>
   </details>
   <div class="save-info">${icon('shield')} ${this.store.persistent ? '진행 기록과 설정이 이 기기에 저장됩니다.' : '저장 공간에 접근할 수 없어 새로고침하면 초기화됩니다.'}</div>
   ${this.developerTools ? this.backupControls() : ''}
   <div class="menu-bottom">${this.miniPolish ? `<div class="menu-utility-actions">${utilities}</div>` : utilities}
    <button class="button primary" data-action="settings-back">설정 완료 ${icon('check')}</button>
   </div>
  </div>`;
 }
 private renderDiagnostics() {
  this.overlay.innerHTML = `<div class="menu-panel diagnostics-panel">${this.topbar('DEVICE DIAGNOSTICS', 'diagnostics-back')}<div class="menu-heading"><span class="eyebrow">ON-DEVICE TEST LOG</span><h2>실기기 진단</h2><p>FPS · 프레임 지연 · 게임 입력 상태</p></div>
   <button class="button ${this.diagnostics.enabled ? 'primary' : 'secondary'}" data-action="diagnostics-toggle" aria-pressed="${this.diagnostics.enabled}">${this.diagnostics.enabled ? '진단 끄기 · 기록 보관' : '진단 켜기 · 기록 시작'}</button>
   <div class="diagnostics-metrics"><div><span>최근 FPS</span><strong data-diag-fps>—</strong></div><div><span>프레임 p95 / 최대</span><strong data-diag-frame>—</strong></div><div><span>입력 → 게임 갱신 p95</span><strong data-diag-input>—</strong></div><div><span>50ms 초과 프레임 (전체)</span><strong data-diag-slow>0</strong></div></div>
   <output class="diagnostics-touch" data-diag-touch></output><p class="diagnostics-counts" data-diag-counts></p>
   <label class="diagnostics-note">테스트 메모 (선택, 200자)<textarea id="diagnostics-note" maxlength="200" rows="2" placeholder="예: 궁수 · 5분 · 화면 60Hz"></textarea></label>
   <p class="diagnostics-help">최대 1,800개 요약(약 30분)과 4,000개 이벤트를 메모리에 보관합니다. 백그라운드 대기는 FPS에서 제외합니다. 앱 종료 전에 내보내세요.</p>
   <p class="diagnostics-help">프레임 값은 애니메이션 콜백 간격입니다. 입력 대기는 이벤트 → 게임 갱신 구간이며, 실제 화면 표시 지연과 다릅니다.</p>
   <div class="menu-bottom"><button class="button primary" data-action="diagnostics-export" ${this.diagnosticExporting ? 'disabled' : ''}>${this.diagnosticExporting ? '로그 준비 중…' : '진단 로그 내보내기 (JSON)'}</button><button class="button secondary" data-action="diagnostics-new" ${this.diagnosticExporting ? 'disabled' : ''}>새 기록 · 기존 기록 초기화</button><output id="diagnostics-message" aria-live="polite"></output><button class="text-button" data-action="diagnostics-back">이전 화면으로</button></div></div>`;
  this.overlay.querySelector<HTMLTextAreaElement>('#diagnostics-note')!.value = this.diagnostics.note;
 }
 private async exportDiagnostics() {
  if (this.diagnosticExporting) return; this.diagnosticExporting = true; this.diagnosticMessage = '기기 정보와 로그를 준비하고 있습니다.'; this.render();
  try { await this.diagnostics.ensureMetadata(); this.diagnostics.recorder.event('export_requested', {}, performance.now()); this.diagnosticMessage = await exportDiagnosticLog(this.diagnostics.report()); }
  catch (error) { this.diagnosticMessage = `내보내지 못했습니다. 기록은 메모리에 남아 있습니다. ${error instanceof Error ? error.message.slice(0, 150) : ''}`; }
  finally { this.diagnosticExporting = false; this.render(); }
 }
 private updateDiagnostics() {
  const latest = this.diagnostics.latest(), stats = this.diagnostics.recorder.status(), input = this.diagnostics.currentInput();
  const live = this.root.querySelector<HTMLElement>('#diagnostics-hud'); if (!live) return;
  live.classList.toggle('hidden', !this.diagnostics.enabled || this.screen !== 'run');
  if (this.diagnostics.enabled && !live.innerHTML) live.innerHTML = `<div><span class="diagnostics-rec">● REC</span> <b data-diag-fps>—</b> FPS<br><span data-diag-frame>—</span> ms p95/max<br><span data-diag-input>—</span> ms 입력 p95<br><span data-diag-touch></span></div><button class="icon-button" data-action="diagnostics" aria-label="진단 로그 열기">${icon('settings')}</button>`;
  const put = (selector: string, text: string) => this.root.querySelectorAll<HTMLElement>(selector).forEach(element => { if (element.textContent !== text) element.textContent = text; });
  put('[data-diag-fps]', latest?.frames.frames ? latest.frames.fps.toFixed(0) : '—');
  put('[data-diag-frame]', latest?.frames.frames ? `${latest.frames.p95Ms.toFixed(1)} / ${latest.frames.maxMs.toFixed(1)}` : '—');
  put('[data-diag-input]', latest?.inputLatency.count ? latest.inputLatency.p95Ms.toFixed(1) : '—');
  put('[data-diag-slow]', String(stats.slowFrames));
  put('[data-diag-touch]', `${input?.dragging ? 'DRAG' : input?.source === 'keyboard' ? 'KEY' : 'IDLE'} · ${input?.pointerType || '—'} #${input?.pointerId ?? '—'} · 터치 ${input?.touches ?? 0} · 방향 ${input?.direction.x.toFixed(2) ?? '0'},${input?.direction.y.toFixed(2) ?? '0'}`);
  put('[data-diag-counts]', `요약 ${stats.samples}/1800 · 이벤트 ${stats.events}/4000 · 측정 프레임 ${stats.frames} · 오래된 기록 제외 ${stats.droppedSamples}/${stats.droppedEvents}${this.diagnostics.storageAvailable ? '' : ' · 진단 설정은 이번 실행만 유지'}`);
  const message = this.root.querySelector('#diagnostics-message'); if (message) message.textContent = this.diagnosticMessage;
 }
 private runLoadout(s: RunState) {
  const hero = HEROES[s.hero];
  return [
   { icon: hero.icon, name: s.evolved ? EVOLUTIONS[s.hero].name : hero.weapon, rank: s.evolved ? '진화' : `Lv.${s.weaponLevel}` },
   ...hero.skills.filter(id => s.skills[id] > 0).map(id => ({ ...SKILLS[id], rank: `Lv.${s.skills[id]}` })),
   ...(Object.keys(PASSIVES) as (keyof RunState['passives'])[]).filter(id => s.passives[id] > 0)
    .map(id => ({ ...PASSIVES[id], rank: `Lv.${s.passives[id]}` })),
  ];
 }
 private renderRun(upgradeEntrance: boolean) {
  const s = this.sim!.state;
  const hero = HEROES[s.hero];
  const icons = this.runLoadout(s);
  this.hud.innerHTML = `<div class="hud-first-row">
   <div class="hud-hero">${portrait(s.hero)}<b>${escapeHtml(hero.name)}</b><small id="hud-level">Lv.${s.level}</small>
    <button type="button" class="hud-loadout" data-action="hud-loadout" aria-label="보유 스킬과 일시정지" ${s.status !== 'running' ? 'disabled' : ''}>
     ${icons.map(item => `<span title="${escapeHtml(item.name)}">${skillIcon(item.icon)}</span>`).join('')}
    </button>
   </div>
   <span class="hud-time">${icon('watch')}<strong id="hud-time">00:00</strong></span>
   <button class="pause-button" data-action="pause" aria-label="일시정지" ${s.status === 'gameover' || s.status === 'victory' ? 'disabled' : ''}>${icon('pause')}</button>
  </div><div class="hud-vitals">
   ${icon('heart')}<div class="hud-bars"><div class="hp-track"><div id="hp-fill"></div></div><div class="xp-track"><div id="xp-fill"></div></div></div>
   <span id="hp-text"></span><span id="campaign-goal" hidden></span>
  </div>${new URLSearchParams(location.search).has('debug') ? '<output id="debug-stats" class="debug-stats"></output>' : ''}`;
  this.updateHud(s);
  if (s.status === 'running') {
   const firstSteps = this.miniPolish && !this.practicing && this.store.data.totalRuns === 0 && s.elapsed < 7;
   const move = navigator.maxTouchPoints ? '화면을 끌어서 이동' : '방향키 또는 WASD로 이동';
   this.overlay.innerHTML = firstSteps ? `<div class="first-steps">${icon('compass')}<span>${move}<small>공격은 자동으로 나갑니다.</small></span></div>` : '';
   this.overlay.classList.add('inactive');
  }
  else if (s.status === 'gameover') {
   this.overlay.classList.add('inactive', 'defeat-scene');
   this.overlay.innerHTML = `<div class="defeat-banner" role="status">${icon('skull')}<strong>영웅이 쓰러졌습니다</strong></div>`;
  }
  else if (s.status === 'victory') {
   this.overlay.classList.add('inactive', 'victory-scene');
   const impact = s.effects.filter(effect => effect.kind === 'boss-death').at(-1);
   if (impact && impact.y > WORLD.height * .6) this.overlay.classList.add('victory-banner-high');
   const bossName = escapeHtml(worldNodeById(s.actNode).bossName);
   this.overlay.innerHTML = `<div class="victory-banner" role="status">${icon('trophy')}<div><span>${s.act === 3 ? '세계 완주' : '원정 클리어'}</span><strong>${bossName} 격파</strong></div></div>`;
  }
  else if (s.status === 'crossroad') {
   this.overlay.classList.add('inactive');
   const bossName = escapeHtml(worldNodeById(s.actNode).bossName);
   this.overlay.innerHTML = s.crossroadLock > bannerRemaining
    ? `<div class="victory-banner" role="status">${icon('trophy')}<div><span>${s.act}막 완료 · 갈림길 개방</span><strong>${bossName} 격파</strong></div></div>`
    : '';
  }
  else if (s.status === 'relic' && this.sim) this.renderRelicChoices(this.sim);
  else if (s.status === 'paused' && this.sim) this.renderPause(this.sim);
  else if (s.status === 'upgrade' && this.sim) {
   if (this.upgradeLoadout) this.renderUpgradeLoadout(this.sim);
   else this.renderUpgradeChoices(this.sim, upgradeEntrance);
  }
 }
 private renderWorldMap() {
  const explored = new Set(this.store.data.exploredNodes ?? ['forest_1']);
  const edges = new Set(this.store.data.exploredEdges ?? []);
  const clearedCount = this.store.data.clearedRoutes?.length ?? 0;
  const node = worldNodeById(this.selectedMapNode);
  const practice = stagePracticeEnabled && this.worldMapReturn === 'select';
  const levels = node.act === 1
   ? `2막 Lv.${PRACTICE_LEVEL[2]} · 3막 Lv.${PRACTICE_LEVEL[3]}`
   : `Lv.${PRACTICE_LEVEL[node.act]}까지 직접 강화`;
  const lines = WORLD_MAP_EDGES.map(([fromId, toId]) => {
   const from = worldNodeById(fromId), to = worldNodeById(toId);
   const seen = edges.has(edgeKey(fromId, toId));
   return `<line x1="${from.x * 100}" y1="${from.y * 100}" x2="${to.x * 100}" y2="${to.y * 100}" class="${seen ? 'edge-seen' : 'edge-dim'}" />`;
  }).join('');
  this.overlay.innerHTML = `<div class="menu-panel worldmap-panel">${this.topbar('탐험 지도', 'worldmap-back')}
   <div class="menu-heading"><h2>${practice ? '2·3막 지역 선택' : '고정 분기 노선도'}</h2><small class="map-progress">${practice ? `${HEROES[this.hero].role} · ${levels} · 기록 미저장` : `3막 완주 노선 ${clearedCount} / 4 개척`}</small></div>
   <div class="worldmap-canvas">
    <svg class="worldmap-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
    ${WORLD_NODES.map(n => `<button type="button" class="worldmap-node ${explored.has(n.id) ? 'seen' : ''} ${this.selectedMapNode === n.id ? 'selected' : ''}" data-action="map-node" data-node="${n.id}" style="left:${n.x * 100}%;top:${n.y * 100}%;--node-accent:${n.accent}">
     <small>${n.act}막</small><strong>${escapeHtml(n.shortName)}</strong>
    </button>`).join('')}
   </div>
   <section class="worldmap-detail" style="--node-accent:${node.accent}">
    <div class="worldmap-detail-head"><strong>${escapeHtml(node.name)}</strong><span>${formatTime(node.duration)} · 보스 ${escapeHtml(node.bossName)}</span></div>
    <p>${escapeHtml(node.summary)} · ${explored.has(node.id) ? '탐험 기록 있음' : '미탐험 지역'}</p>
   </section>
   <div class="menu-bottom">${practice && node.act > 1
    ? `<button class="button primary" data-action="practice">${icon('play')} ${escapeHtml(node.shortName)} 테스트</button>`
    : `<button class="button primary" data-action="worldmap-back">${icon('back')} 돌아가기</button>`}</div>
  </div>`;
 }
 private renderRelicChoices(sim: GameSimulation) {
  const s = sim.state;
  const node = worldNodeById(s.actNode);
  this.overlay.innerHTML = `<section class="upgrade-panel relic-panel" aria-labelledby="relic-title">
   <header class="upgrade-heading"><div>${portrait(s.hero)}<h2 id="relic-title">${s.act}막 유물 성소</h2></div><span>${escapeHtml(node.shortName)}</span></header>
   <p class="relic-status-bar">체력 ${Math.ceil(s.player.hp)}/${Math.round(s.player.maxHp)} · 시간 정지 ${s.timeStopCharges}회 · 다시 뽑기 ${s.rerolls}회</p>
   <div class="upgrade-choices">${s.relicChoices.map(relic => `<button class="upgrade-card relic-card" data-action="relic" data-id="${relic.id}" style="--relic-color:${relic.color}">
    <span class="skill-icon">${icon(relicIcons[relic.icon] ?? 'compass')}</span>
    <span class="upgrade-copy">
     <span class="upgrade-card-heading"><strong class="upgrade-name">${escapeHtml(relic.name)}</strong><span class="upgrade-badge">${escapeHtml(relic.subtitle)}</span></span>
     <span class="upgrade-description">${escapeHtml(relic.description)}</span>
    </span>
   </button>`).join('')}</div>
  </section>`;
 }
 private renderPause(sim: GameSimulation) {
  const s = sim.state, hero = HEROES[s.hero];
  const livingBosses = s.enemies.filter(enemy => enemy.hp > 0 && enemy.middleWave !== undefined);
  const activeWave = s.act === 1 && MIDDLE_BOSS_WAVES.find(wave => livingBosses.some(enemy => enemy.middleWave === wave.at));
  const activeCount = activeWave ? livingBosses.filter(enemy => enemy.middleWave === activeWave.at).length : 0;
  const objective = s.finalSpawned ? { label: '최종 목표', text: worldNodeById(s.actNode).bossName + ' 격파', time: '' }
   : activeWave ? { label: '교전 중', text: activeWave.title.replace(/ 등장$/, ''), time: `${activeCount}마리 남음` }
   : undefined;
  const objectiveHint = (activeWave && !s.finalSpawned ? bossHints[activeWave.at] : undefined)
   ?? '바닥 예고와 탄막 사이의 빈 공간을 찾으세요.';
  this.overlay.innerHTML = `<section class="pause-panel" aria-labelledby="pause-title">
   <header class="pause-heading">${portrait(s.hero)}<div><h2 id="pause-title">일시정지</h2><span>${escapeHtml(hero.name)} · Lv.${s.level}</span></div>
    <time datetime="PT${Math.floor(s.elapsed)}S" aria-label="원정 시간 ${formatTime(s.elapsed)}">${formatTime(s.elapsed)}</time>
   </header>
   <div class="pause-body">
    <div class="pause-run-summary">
     <span>${icon('heart')} 체력 <b>${Math.ceil(s.player.hp)} / ${s.player.maxHp}</b></span>
     <span>${icon('skull')} 처치 <b>${s.kills}</b></span><span>${icon('coin')} 골드 <b>${s.gold}G</b></span>
     ${this.store.data.upgrades.timeStop > 0 || s.timeStopCharges > 0 ? `<span>${icon('watch')} 회중시계 <b>${s.timeStopCharges}회</b></span>` : ''}
    </div>
    ${objective ? `<div class="pause-objective">${icon('compass')}<div><span>${objective.label}</span><strong>${objective.text}</strong></div><b>${objective.time}</b>
     <p>${objectiveHint}</p></div>` : ''}
    <div class="pause-speed" role="group" aria-label="게임 속도"><span>게임 속도</span>
     ${[1, 2].map(speed => `<button type="button" data-action="run-speed" data-speed="${speed}" aria-pressed="${sim.speedMultiplier === speed}">${speed}배속</button>`).join('')}
    </div>
    <div class="pause-skills-heading"><h3>습득한 스킬</h3></div>
    ${renderPauseSkills(sim)}
   </div>
   <footer class="pause-footer">
    <button class="button primary" data-action="resume">${icon('play')} 모험 계속하기</button>
    <div class="pause-actions"><button class="text-button" data-action="settings">설정</button><button class="text-button" data-action="title" aria-label="원정 종료 · 원정 마치고 타이틀로">원정 종료</button></div>
   </footer>
  </section>`;
  this.followOpenSkill();
 }
 private followOpenSkill() {
  this.overlay.querySelector('.pause-skills')?.addEventListener('toggle', event => {
   if (event.target instanceof HTMLDetailsElement && event.target.open) {
    event.target.scrollIntoView({ block: 'nearest' });
   }
  }, true);
 }
 private renderUpgradeLoadout(sim: GameSimulation) {
  this.overlay.innerHTML = `<section class="pause-panel upgrade-loadout" aria-labelledby="loadout-title">
   <header class="pause-heading">${portrait(sim.state.hero)}<div><h2 id="loadout-title">보유 스킬</h2><span>Lv. ${sim.state.level}</span></div></header>
   <div class="pause-body">${renderPauseSkills(sim)}</div>
   <footer class="pause-footer"><button type="button" class="button primary" data-action="upgrade-loadout-back">${icon('back')} 강화 선택으로 돌아가기</button></footer>
  </section>`;
  this.followOpenSkill();
 }
 private renderUpgradeChoices(sim: GameSimulation, entrance: boolean) {
  const s = sim.state;
  const heading = this.preparingPractice
   ? `강화 ${s.level - PRACTICE_LEVEL[s.act]}/${PRACTICE_LEVEL[s.act === 1 ? 2 : 3] - PRACTICE_LEVEL[s.act]}`
   : '강화 선택';
  const keyboard = !this.touchInput && (navigator.maxTouchPoints === 0 || window.matchMedia('(pointer: fine)').matches);
  this.overlay.innerHTML = `${entrance ? '<div class="upgrade-entrance" aria-hidden="true"><i></i><i></i><b></b></div>' : ''}
   <section class="upgrade-panel" aria-labelledby="upgrade-title">
   <header class="upgrade-heading"><div>${portrait(s.hero)}<h2 id="upgrade-title">${heading}</h2></div>${!this.preparingPractice && this.rewards?.canReroll ? '<button class="reroll-button" data-action="preview-reroll">다시 뽑기 · 체험</button>' : this.store.data.upgrades.reroll > 0 ? `<button type="button" class="reroll-button" data-action="reroll" ${sim.canReroll ? '' : 'disabled'}>다시 뽑기 · ${s.rerolls}회</button>` : ''}<span>Lv. ${s.level}</span></header>
   ${this.combatPolish ? '<button type="button" class="upgrade-loadout-button" data-action="upgrade-loadout">보유 스킬</button>' : ''}
   <div class="upgrade-choices${keyboard ? ' keyboard-upgrades' : ''}">${s.choices.map(choice => {
    const numbers = upgradeNumbers(sim, choice);
    const blessing = choice.id.startsWith('blessing:');
    const kind = choice.id === 'evolve' ? 'evolve' : blessing ? 'blessing' : choice.max === 0 ? 'reward' : choice.level === 0 ? 'learn' : 'improve';
    const badge = choice.id === 'weapon' ? '기본무기' : { evolve: '진화', blessing: '소형 축복', reward: '즉시 적용', learn: '새 습득', improve: '보유 강화' }[kind];
    const transition = kind === 'blessing' ? `Lv.${choice.level + 1}` : kind === 'learn' ? 'Lv.1' : kind === 'improve' ? `<span>${choice.level}</span> → <b>${choice.level + 1}</b>` : '';
    const cardIcon = blessing ? skillIcon(choice.icon === 'slayer' ? 'sword' : choice.icon) : skillIcon(choice.icon);
    return `
    <button class="upgrade-card" data-action="upgrade" data-id="${choice.id}" data-upgrade-kind="${kind}">
     <span class="skill-icon">${cardIcon}</span>
     <span class="upgrade-copy">
      <span class="upgrade-card-heading">
       <strong class="upgrade-name">${escapeHtml(choice.name)}</strong>
       <span class="upgrade-badge">${badge}</span>
      </span>
      <span class="upgrade-description">${escapeHtml(choice.description)}</span>
      ${choice.id === 'weapon' ? `<span class="upgrade-description upgrade-evolution-hint"><b>${escapeHtml(weaponEvolutionHint(s.hero))}</b></span>` : ''}
      ${numbers ? `<span class="upgrade-numbers">${numbers}</span>` : ''}
      ${transition ? `<span class="upgrade-rank-row"><span class="upgrade-transition" aria-label="${kind === 'learn' ? '선택하면 1단계' : kind === 'blessing' ? `축복 ${choice.level + 1}단계` : `현재 ${choice.level}단계, 선택하면 ${choice.level + 1}단계`}">${transition}</span>
       ${blessing ? '' : `<span class="upgrade-levels" aria-hidden="true">${Array.from({ length: choice.max }, (_, index) =>
        `<i class="${index < choice.level ? 'lit' : index === choice.level ? 'next' : ''}"></i>`).join('')}</span>`}</span>` : ''}
     </span>
    </button>`;
   }).join('')}</div></section>`;
  if (keyboard) {
   const choices = this.overlay.querySelector<HTMLDivElement>('.keyboard-upgrades')!;
   const cards = Array.from(choices.querySelectorAll<HTMLButtonElement>('.upgrade-card'));
   choices.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    const index = cards.findIndex(card => card === document.activeElement);
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    cards[(index + direction + cards.length) % cards.length]?.focus();
   });
   cards[0]?.focus({ preventScroll: true });
  }
 }
 private updateTimeStop(state?: RunState) {
  const button = this.root.querySelector<HTMLButtonElement>('.time-stop-button')!;
  const active = this.screen === 'run' && state?.status === 'running';
  if (this.healButton) this.healButton.hidden = !active || !this.rewards?.canHeal;
  const remaining = state?.timeStopCharges ?? 0;
  const frozen = active && (state?.timeStopRemaining ?? 0) > 0;
  button.hidden = !active;
  button.disabled = !remaining || frozen;
  const counter = button.querySelector('b')!;
  const count = String(remaining);
  if (counter.textContent !== count) {
   counter.textContent = count;
   button.setAttribute('aria-label', `시간의 회중시계 · ${count}회 남음`);
  }
  this.root.querySelector<HTMLElement>('#time-stop-fx')!.hidden = !frozen;
 }
 private updateHud(s: RunState) {
  this.updateTimeStop(s);
  const text = (id: string, value: string) => { const el = this.hud.querySelector(`#${id}`); if (el && el.textContent !== value) el.textContent = value; };
  if (this.miniPolish && s.elapsed >= 7) this.overlay.querySelector('.first-steps')?.remove();
  const goal = this.hud.querySelector<HTMLElement>('#campaign-goal');
  if (goal) goal.hidden = s.status !== 'victory' && s.status !== 'crossroad';
  let goalText = s.status === 'victory' ? '원정 완료' : '';
  if (s.status === 'crossroad') {
   goalText = '갈림길 · 이동해 선택';
   if (s.crossroadChoice === 'return') goalText = '귀환 · 승리 정산';
   else if (s.crossroadChoice) {
    const next = worldNodeById(s.crossroadChoice);
    goalText = `${next.act}막 · ${formatTime(next.duration)}`;
   }
  }
  text('campaign-goal', goalText);
  text('hud-level', s.act > 1 ? `Lv.${s.level} · ${s.act}막` : `Lv.${s.level}`);
  text('hud-time', formatTime(s.act === 1 ? s.elapsed : s.actElapsed));
  text('hp-text', `${Math.ceil(s.player.hp)} / ${Math.round(s.player.maxHp)}`);
  const hp = this.hud.querySelector<HTMLElement>('#hp-fill'), xp = this.hud.querySelector<HTMLElement>('#xp-fill'); if (hp) hp.style.width = `${s.player.hp / s.player.maxHp * 100}%`; if (xp) xp.style.width = `${s.xp / s.xpNext * 100}%`;
  text('debug-stats', `${Math.round(this.game?.loop.actualFps ?? 0)} FPS · ENEMY ${s.enemies.length}/${WORLD.maxEnemies} · SHOT ${s.projectiles.length}/${WORLD.maxProjectiles} · POS ${Math.round(s.player.x)},${Math.round(s.player.y)} · ${this.scene.controls.dragging ? 'DRAG' : 'IDLE'}`);
 }
 private combatSummary(r: RunResult) {
  const c = r.combat; if (!c) return '<p class="combat-explanation">이전 버전 원정의 상세 전투 집계는 기록되지 않았습니다.</p>';
  return `<section class="combat-summary" aria-label="몬스터 기록"><div><span>전체 등장</span><strong data-record-spawned>${c.spawned}마리</strong></div><div><span>처치한 몬스터</span><strong data-record-killed>${c.killed}마리 · ${c.killRate.toFixed(1)}%</strong></div><div><span>${this.miniPolish ? '미처치' : '놓친 몬스터 · 미처치'}</span><strong data-record-missed>${c.missed}마리 · ${c.missRate.toFixed(1)}%</strong></div><div><span>전투 플레이 시간</span><strong>${formatTime(r.time)}</strong></div></section><p class="combat-explanation">일반 적·보스를 모두 포함합니다. 놓친 비율 = 미처치 ÷ 전체 등장 × 100.<br>화면 밖 이탈 ${c.escaped} · 보스전 전환/상한 정리 ${c.withdrawn} · 종료 시 생존 ${c.remaining}.<br>일시정지·강화 선택 시간은 플레이 시간에서 제외합니다.</p>`;
 }
 private showReport(defense: boolean) {
  if (!this.reportResult) return;
  const menu = this.overlay.querySelector<HTMLElement>('.result-panel, .history-panel')!;
  menu.inert = true;
  this.overlay.querySelector('.combat-report')?.remove();
  this.overlay.insertAdjacentHTML('beforeend', renderCombatReport(this.reportResult, defense));
  this.overlay.querySelector<HTMLElement>('.report-toggle [aria-pressed="true"]')?.focus({ preventScroll: true });
 }
 private closeReport() {
  this.reportResult = undefined;
  this.overlay.querySelector('.combat-report')?.remove();
  const menu = this.overlay.querySelector<HTMLElement>('[inert]');
  if (menu) {
   menu.inert = false;
   menu.querySelector<HTMLElement>('details[open] .report-open, .result-panel .report-open')?.focus({ preventScroll: true });
  }
 }
 private renderHistory() {
  const records = [...this.store.data.history].reverse();
  const index = this.historyPage * 3;
  const page = records.slice(index, index + 3);
  this.overlay.innerHTML = `<div class="menu-panel history-panel">${this.topbar('원정 기록', 'history-back')}<div class="menu-heading"><h2>최근 원정 기록</h2></div>
   <div class="history-list">${page.length ? page.map((r,i) => `<details class="history-record"><summary>${escapeHtml(HEROES[r.hero].name)} · ${r.cleared ? '클리어' : r.outcome === 'abandoned' ? '중도 종료' : '미완료'} · ${formatTime(r.time)}<br><small>처치 ${r.kills} · ${r.combat ? `놓침 ${r.combat.missed} (${r.combat.missRate.toFixed(1)}%)` : '상세 집계 미기록'} · 골드 ${r.gold}</small></summary><p>레벨 ${r.level} · 보스 ${r.bosses} · 숲 재도전 ${r.rank ?? 0}</p>${this.combatSummary(r)}${r.report ? reportButton(records.length - 1 - index - i) : ''}</details>`).join('') : '<p>저장된 원정이 없습니다.</p>'}</div>
   <div class="menu-bottom">${records.length > 3 ? `<nav class="history-pages" aria-label="기록 페이지"><button class="icon-button" data-action="history-page" data-direction="-1" aria-label="최근 기록" ${index === 0 ? 'disabled' : ''}>${icon('back')}</button><span>${this.historyPage + 1} / ${Math.ceil(records.length / 3)}</span><button class="icon-button" data-action="history-page" data-direction="1" aria-label="이전 기록" ${index + 3 >= records.length ? 'disabled' : ''}>${icon('right')}</button></nav>` : ''}<button class="button secondary" data-action="history-back">이전 화면으로</button></div></div>`;
 }
 private renderResult() {
  const r = this.lastResult; if (!r) { this.screen = 'title'; this.render(); return; }
  const bossTitle = escapeHtml(r.finalBoss ?? '모르바');
  const title = this.miniPolish ? (r.worldCleared ? '세계 분기 완주' : r.cleared ? `${bossTitle} 격파` : '원정 종료')
   : (r.cleared ? '뿌리의 군주를 쓰러뜨렸습니다!' : '원정이 종료되었습니다.');
  const routeBadge = this.practicing ? `<p class="result-route">${escapeHtml(worldNodeById(this.sim!.state.actNode).name)} 테스트</p>` : r.route && r.route.length > 1
   ? `<p class="result-route">${r.route.map(id => escapeHtml(worldNodeById(id).shortName)).join(' → ')}</p>` : '';
  this.overlay.innerHTML = `<div class="menu-panel result-panel">
   <div class="result-heading">${portrait(r.hero)}<h2>${title}</h2></div>
   ${routeBadge}
   <div class="result-clock"><div class="result-time" aria-label="전투 플레이 시간">${formatTime(r.time)}${this.newRecord ? '<span>최고 생존 기록</span>' : ''}</div>${r.report ? reportButton() : ''}</div>
   <div class="result-grid"><div><strong>${r.level}</strong><span>도달 레벨</span></div><div><strong>${r.kills}</strong><span>처치한 적</span></div><div><strong>${r.bosses}</strong><span>처치한 보스</span></div></div>
   ${this.combatSummary(r)}<div class="result-reward">${this.rewards?.extraGold
    ? `<button class="reroll-button" data-action="preview-gold">${this.practicing ? '저장 안 됨' : '체험'} · +${this.rewards.extraGold}G</button>`
    : `<span>${this.practicing ? '테스트 · 저장 안 됨' : this.rewards?.bonus ? '보너스 포함' : this.miniPolish ? '획득 골드' : '이번 원정의 보상'}</span>`}<strong>${icon('coin')} +${r.gold}</strong></div>
   ${this.sim ? `<section class="result-skills" aria-labelledby="result-skills-title">
    <h3 id="result-skills-title">습득한 스킬</h3>
    <ul>${this.runLoadout(this.sim.state).map(skill => `<li>${skillIcon(skill.icon)}<span>${escapeHtml(skill.name)}</span><b>${skill.rank}</b></li>`).join('')}</ul>
   </section>` : ''}
   <div class="menu-bottom"><button class="button primary" data-action="retry">${icon('compass')} 숲 다시 도전 ${icon('right')}</button>
    <div class="result-actions"><button class="button secondary" data-action="shop">영웅 강화</button><button class="button secondary" data-action="worldmap">탐험 지도</button><button class="button secondary" data-action="history">최근 원정 기록</button></div>
    <button class="text-button" data-action="title">타이틀로 돌아가기</button></div></div>`;
 }
}
