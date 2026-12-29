import { it,expect } from 'vitest';
import { parseSave,upgradeCost } from '../src/game/save';
import { BALANCE,PERMANENT,permanentBonus } from '../src/game/config';
it('keeps twenty permanent ranks and rounds all shop prices to tens',()=>{
 expect(BALANCE.permanentMax).toBe(20);
 expect(PERMANENT.attack.step).toBe(.06);
 expect(Array.from({length:6},(_,level)=>upgradeCost(level))).toEqual([100,200,300,400,500,600]);
 for(let level=0;level<20;level++) expect(upgradeCost(level)%10).toBe(0);
});
it('migrates previous ranks once preserving purchases, investment and records',()=>{const a=parseSave(JSON.stringify({version:1,gold:55,invested:200,upgrades:{attack:5,hp:3},bestTime:340}));expect(a.upgrades.attack).toBe(10);expect(a.upgrades.hp).toBe(6);expect(a.invested).toBe(200);expect(a.gold).toBe(55);expect(parseSave(JSON.stringify(a))).toEqual(a);});

it.each(['attack', 'hp'] as const)('adds only the next five ranks of %s at each higher rate', id => {
 const rates = [.06, .07, .08, .09];
 for (let level = 1; level <= 20; level++) {
  expect(permanentBonus(id, level) - permanentBonus(id, level - 1)).toBeCloseTo(rates[Math.floor((level - 1) / 5)]);
  expect(upgradeCost(level - 1, id)).toBe(100 * level);
 }
 expect(permanentBonus(id, 20)).toBeCloseTo(1.5);
});

it('retains movement and gold bonuses at every purchased level', () => {
 for (let level = 0; level <= 20; level++) {
  expect(permanentBonus('speed', level)).toBeCloseTo(level * .01);
  expect(permanentBonus('gold', level)).toBeCloseTo(level * .025);
 }
});
