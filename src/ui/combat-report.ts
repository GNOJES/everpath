import { actualDps, type AttackId, type CombatReport, type HitCause } from '../game/combat-report';
import { ENEMIES, HEROES, SKILLS } from '../game/config';
import { formatTime } from '../game/math';
import { regionalArt } from '../game/regional-art';
import type { EnemyKind, RunResult } from '../game/types';
import { worldNodeById } from '../game/world-map';
import { escapeHtml } from './html';
import { icon } from './icons';
import { skillIcon } from './skill-icons';

const causeNames: Record<HitCause, string> = {
 contact: '접촉', projectile: '투사체', ground: '장판', charge: '돌진', slam: '내려찍기', unknown: '기타',
};
const amount = (value: number) => value > 0 && value < .05 ? '&lt;0.1' : value.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
const percent = (n: number, total: number) => total ? n / total * 100 : 0;

function hitLabel(hit: CombatReport['recent'][number]) {
 const { attacker, cause, node } = hit;
 if (!attacker) return causeNames[cause];
 const theme = worldNodeById(node).theme;
 const roster: Partial<Record<EnemyKind, { name: string }>> = theme === 'forest' ? {} : regionalArt[theme];
 const name = attacker.bossTitle ?? roster[attacker.kind]?.name ?? ENEMIES[attacker.kind].name.split(' · ')[0];
 return escapeHtml(name) + ' · ' + causeNames[cause];
}

export function reportButton(index?: number) {
 return `<button class="report-open" data-action="report" ${index === undefined ? '' : 'data-index="' + index + '"'}>전투 통계 ${icon('right')}</button>`;
}

export function renderCombatReport(r: RunResult, defense: boolean) {
 const report = r.report!;
 const hero = HEROES[r.hero];
 const attacks = (Object.keys(report.attacks) as AttackId[]).map(id => ({
  id, row: report.attacks[id]!, name: id === 'weapon' ? hero.weapon : SKILLS[id].name,
  icon: id === 'weapon' ? hero.icon : SKILLS[id].icon,
 })).sort((a,b) => b.row.damage - a.row.damage);
 const causes = (Object.keys(report.taken) as HitCause[]).map(id => ({
  name: causeNames[id], ...report.taken[id]!,
 })).sort((a,b) => b.damage - a.damage);
 const dealt = attacks.reduce((sum,a) => sum + a.row.damage, 0);
 const taken = causes.reduce((sum,c) => sum + c.damage, 0);
 const last = report.recent[0];
 const headline = last ? `<div class="report-last"><strong>${r.outcome === 'defeat' ? '사망 원인' : '마지막 피격'}</strong>
   <span>${hitLabel(last)}</span><b>−${amount(last.damage)}</b></div>` : '<div class="report-last safe">피격 없이 전투를 마쳤습니다</div>';
 const attackView = `<div class="report-columns"><span>스킬 · 기여도</span><span>누적 피해</span><span>실제 DPS</span><span>처치</span></div>
  ${attacks.map(({id,row,name,icon}) => {
   const share = percent(row.damage, dealt);
   return `<div class="report-columns report-attack" data-attack="${id}">
    <span>${skillIcon(icon)}<span>${escapeHtml(name)}<small>${share.toFixed(1)}% · ${formatTime(report.seconds - row.learnedAt)}</small></span></span>
    <b>${Math.round(row.damage).toLocaleString('ko-KR')}</b><b>${amount(actualDps(report,row))}</b><b>${row.kills.toLocaleString('ko-KR')}</b>
    <i aria-hidden="true" style="--share:${share}%"></i></div>`;
  }).join('')}
  <p>${!report.partial && report.seconds - r.time > .05 ? `회중시계 사용 시간 ${amount(report.seconds - r.time)}초를 포함합니다. ` : ''}스킬 아래는 피해 비중과 습득 후 전투 시간입니다. DPS는 누적 피해를 이 시간으로 나눕니다. 기본무기는 진화 전후 합산입니다.</p>`;
 const defenseView = causes.length ? `<div class="report-columns report-causes"><span>피격 원인</span><span>받은 피해</span><span>비율</span><span>횟수</span></div>
  ${causes.map(c => `<div class="report-columns report-causes report-cause"><span>${c.name}</span><b>${amount(c.damage)}</b><b>${percent(c.damage,taken).toFixed(1)}%</b><b>${c.hits}</b></div>`).join('')}
  <h3>최근 피격</h3>
  ${report.recent.map(hit => `<div class="report-hit"><time>${formatTime(hit.at)}</time><span>${hitLabel(hit)}</span><b>−${amount(hit.damage)}</b></div>`).join('')}
  <p>실제 잃은 체력만 집계합니다. 방패로 막거나 회피한 공격은 제외합니다.</p>` : '<p>받은 피해가 없습니다.</p>';
 return `<section class="combat-report menu-panel" aria-label="전투 통계">
  <header><button class="icon-button" data-action="report-back" aria-label="통계 닫기">${icon('back')}</button>
   <h2>전투 통계</h2><span>${hero.name} · ${formatTime(r.time)}</span></header>
  ${report.partial ? '<strong>이전 버전에서 이어한 이후의 전투만 집계했습니다.</strong>' : ''}
  <div class="report-totals"><div>가한 피해<b>${Math.round(dealt).toLocaleString('ko-KR')}</b></div>
   <div>전체 DPS<b>${amount(report.seconds ? dealt / report.seconds : 0)}</b></div>
   <div>받은 피해<b>${amount(taken)}</b></div></div>
  ${headline}
  <div class="report-toggle"><button data-action="report-attack" aria-pressed="${!defense}">스킬별 공격</button><button data-action="report-defense" aria-pressed="${defense}">피격 분석</button></div>
  <section class="report-body">${defense ? defenseView : attackView}</section>
 </section>`;
}
