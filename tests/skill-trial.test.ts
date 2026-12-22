import { expect, it } from 'vitest';
import { skillTrial, trialRegions } from './helpers/skill-trial';

it('replays an isolated crowd without changing the baseline on the next run', () => {
 const control = () => skillTrial('warrior','none',trialRegions[0],42,'crowd');
 const base = control();
 const shield = skillTrial('warrior','shield',trialRegions[0],42,'crowd');
 expect(base.rank).toBe(0);
 expect(shield.rank).toBe(3);
 expect(shield.blocked).toBeGreaterThan(0);
 expect(shield.received).toBeLessThan(base.received);
 expect(control()).toEqual(base);
});

it('keeps real boss attacks separate from skills which require ordinary targets', () => {
 // Ignis closes into lightning range. Nyx stays beyond it with this pilot and seed.
 const trial = (skill: 'none'|'gravity'|'chain', style='ignis') =>
  skillTrial('mage',skill,trialRegions.find(r=>r.bossStyle===style)!,271,'boss',true);
 const base = trial('none'), lightning = trial('chain');
 expect(base.dps).toBeGreaterThan(0);
 expect(trial('gravity').dps).toBe(base.dps);
 expect(lightning.rank).toBe(4);
 expect(lightning.dps).toBeGreaterThan(base.dps);
 expect(trial('chain','nyx').dps).toBe(trial('none','nyx').dps);
 expect(() => skillTrial('mage','bash',trialRegions[0],42,'crowd')).toThrow('Wrong hero skill');
});

it('separates instant hits from total team damage in a four-attack build', () => {
 const mixed = skillTrial('mage','chain',trialRegions[4],91,'crowd',true,['fire','runeCross','meteor','frost']);
 expect(mixed.instantDamage).toBeGreaterThan(0);
 expect(mixed.instantDamage).toBeLessThan(mixed.damage);
 expect(mixed.instantKills).toBeLessThanOrEqual(mixed.kills);
 const bash = skillTrial('warrior','bash',trialRegions[1],42,'crowd',true);
 expect(bash.push.survivors).toBeGreaterThan(0);
 expect(bash.push.oneShot).toBe(0);
});
