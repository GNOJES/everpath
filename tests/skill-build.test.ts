import { expect, it } from 'vitest';
import { growthTrial } from './helpers/growth-trial';

// Compare the same three seeds (42, 271, 2026) using the campaign audit's
// predictive pilot, legal cards and purchased charges. Never revive or heal.
it.each(['warrior', 'archer', 'mage'] as const)('supports a %s act-one clear with a level-one weapon and permanent growth', hero => {
 const play = (rank: number) => [0, 1, 2].map(i => growthTrial(hero, i, rank, 'none', 'light'));
 const base = play(0), grown = play(20);
 expect([...base, ...grown].every(t => t.ends.every(end => end.weapon === 1) && !t.uses.length)).toBe(true);
 expect(base.every(t => t.ends.length === 1 && !t.win)).toBe(true);
 expect(grown.filter(t => t.ends[0].masters > 0 && t.ends.length > 1).length).toBeGreaterThanOrEqual(2);
}, 45000);
