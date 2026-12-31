// Shared by the CLI and the local balance editor. Importing this module never touches files.
import { z } from 'zod';

const object = z.strictObject;
const positive = z.number().positive();
const nonNegative = z.number().nonnegative();
const count = z.int().positive();
const ratio = z.number().min(0).max(1);
const ranks = type => z.array(type).length(4);
const text = z.string().trim().min(1);
const description = (tokens = []) => text.refine(
 value => !/[{}]/.test(value.replace(/\{(\w+)\}/g, (match, key) => tokens.includes(key) ? '' : match)),
 { message: '설명에 지원하지 않는 {치환값}이 있습니다.' },
);
const color = z.string().regex(/^#[\da-f]{6}$/i);
const unlockLevel = count.optional();
const labels = { unlockLevel, name: text, subtitle: text, description: description(), icon: text, color };
const hero = object({
 name: text, title: text, role: text, description: text, approach: text, weapon: text,
 weaponLevelDescription: description(['limit']), upgradeDescription: description(['loss']), icon: text, color, hp: positive, speed: positive,
 weaponDamage: positive, skillPower: positive, cooldown: positive, range: positive, projectileSpeed: positive,
 bars: z.array(z.int().min(0).max(5)).length(3),
});
const evolution = object({ name: text, passive: z.enum(['power','haste','vitality','speed']), requiredPassiveLevel: count.max(5), description: description(['range','damage','angle','block','hits']) });
function attack(extra = {}, tokens = []) {
 return object({ ...labels, description: description(tokens), cooldown: positive,
  damageMultiplier: positive, damagePerLevel: nonNegative.optional(), ...extra });
}
const ranked = { ...labels, damageByRank:ranks(positive), cooldownByRank:ranks(positive), radius:positive };
const reach = { radius: positive, radiusPerLevel: nonNegative.optional() };
const angle = { halfAngle: positive.max(180), angleStep: nonNegative };
const projectile = { speed: positive };
const duration = ranks(positive);
const gravity = object({ minRange: nonNegative, maxRange: positive, radius: ranks(positive), pullDuration: positive })
 .refine(well => well.maxRange >= well.minRange, {path:['maxRange'],message:'maxRange는 minRange 이상이어야 합니다.'});
const warrior = object({
 hero, evolution, weapon: object({ ...angle, evolvedAngleBonus: nonNegative, knockback: nonNegative, blockLimit: z.array(count).length(5), evolvedBlockLimit: count, cooldown: positive, lookahead: positive, wolfContactGuard: nonNegative }),
 skills: object({
  whirl: attack({...reach, effect: object({...angle,interval:positive})}, ['interval']),
  blade: attack({effect:object({...projectile, spread:nonNegative, pierceBase:count, pierceScale:ratio, hitRadius:positive})}, ['loss']),
  shield: object({...labels,cardDescription:description(['recharge']),radius:positive,effect:object({recharge:z.array(positive).length(3)})}),
  bash: attack({...reach,effect:object({...angle,knockback:nonNegative,knockbackStep:nonNegative,maxHpRatio:positive.lt(1)})}, ['cap']),
  lunge: attack({...reach,effect:object({width:positive,widthStep:nonNegative})}),
  quake: attack({...reach,effect:object({stun:positive,slow:ratio,duration:positive})}, ['stun','slow','duration']),
  sunder: attack(reach), twinCut: attack(reach),
 }),
});
const archer = object({
 hero, evolution, weapon: object({hitLimit:z.array(count).length(5),pierceScale:ratio}),
 skills: object({
  multishot: attack({count,effect:object({...projectile,countStep:z.int().nonnegative(),spread:nonNegative})}),
  pierce: object({...labels,damageByRank:ranks(positive),effect:object({freeze:duration,middleSlow:ratio,finalSlow:ratio})}),
  rain: attack({...reach,effect:object({interval:positive,waves:z.int().positive()})}, ['interval','waves','duration']),
  windWard: object({...labels,effect:object({radius:ranks(positive),slow:ranks(ratio)})}),
  ricochet: attack({...reach,count,effect:object({bounceRange:positive,damageRetention:ratio})}, ['retained']),
  blastArrow: attack({...reach,effect:object({...projectile,aimRange:positive,duration,interval:positive,tickScale:nonNegative,impactShare:ratio})}, ['interval']),
  deadeye: object({...labels,...reach,damageByRank:ranks(positive),cooldown:positive}), forkShot: object({...ranked,description:description(['duration','interval']),effect:object({interval:positive,ticks:count.max(40),halfWidth:positive})}),
 }),
});
const mage = object({
 hero, evolution, weapon: object({retargetRange:positive,turnRate:positive}),
 skills: object({
  chain: object({...ranked,description:description(['range'])}),
  fire: object({...ranked,description:description(['duration']),effect:object({interval:positive,ticks:count.max(40),burnShare:ratio})}),
  frost: object({...labels,cardDescription:description(['radius','slow','bossSlow']),description:description(['bossPercent']),effect:object({radius:ranks(positive),slow:ranks(ratio),act2Scale:ratio,act3Scale:ratio,bossScale:ratio})}),
  meteor: attack({effect:object({waves:count,interval:positive})}, ['duration','interval']),
  duskSeal: object({...ranked,effect:object({bounceRange:positive,interval:positive,targets:ranks(count.max(100)),retention:ranks(ratio)})}), gravity: attack({effect:gravity}), prism: attack({...reach,count}),
  runeCross: attack({...reach,effect:object({width:positive,widthStep:nonNegative})}),
 }),
});
const passive = token => object({unlockLevel,name:text,subtitle:text,icon:text,description:description(token ? [token] : [])});
const permanentSteps = z.array(positive).length(4);
const growth = object({
 permanentAttack:permanentSteps, permanentHp:permanentSteps, permanentSpeed:permanentSteps, extraMasteryChance:ratio,
 passives:object({power:passive('bonus'),haste:passive('bonus'),speed:object({unlockLevel,name:text,subtitle:text,icon:text,description:description(['bonus','evasion'])}),vitality:passive(undefined)}),
 weaponUnlockLevels:z.array(count).length(5),evolutionUnlockLevel:count,
 weaponDamageStep:nonNegative,weaponLateDamageBonus:z.array(nonNegative).length(5),weaponRangeStep:nonNegative,weaponEvolutionDamage:positive,
skillDamageStep:nonNegative,skillRadiusStep:nonNegative,powerStep:nonNegative,
 hasteStep:nonNegative,speedStep:nonNegative,speedEvasion:z.array(ratio).length(3),vitalityMaxHp:z.array(positive).length(5),vitalityInterval:z.array(z.number().min(.05)).length(5),weaponEvolutionRange:positive,
 weaponEvolutionHaste:nonNegative,finalSkillDamage:positive,
});

const unit = object({name:text,hp:positive,speed:nonNegative,damage:nonNegative,radius:positive,xp:nonNegative});
const wave = object({hp:positive,damage:nonNegative,xpBars:nonNegative,gold:z.int().nonnegative()});
const enemies = object({
 units:object({slime:unit,goblin:unit,bat:unit,skeleton:unit,brute:unit,shaman:unit,boss:unit,briar:unit,warden:unit}),
 waves:object({openingWolf:wave,pairedWolf:wave,loneEnt:wave,lateWolf:wave,lateEnt:wave}),
});
export const balanceSchemas = { warrior, archer, mage, growth, enemies };
