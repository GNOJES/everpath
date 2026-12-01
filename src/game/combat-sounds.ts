import type { CombatSound } from './types';

type Tone = [pitch: number, endPitch: number, seconds: number, gain: number, wave: OscillatorType, delay?: number];
type Noise = [center: number, seconds: number, gain: number, delay?: number, endCenter?: number, attack?: number];
interface SoundProfile { tones: Tone[]; noise?: Noise; tail?: Noise }

export const COMBAT_SOUNDS: Record<CombatSound, SoundProfile> = {
 // Steel, shields and impact.
 whirl: { tones: [[265, 95, .17, .055, 'triangle']], noise: [1700, .19, .16] },
 blade: { tones: [[195, 465, .16, .06, 'triangle'], [740, 330, .14, .038, 'sine', .045]], noise: [3600, .1, .08] },
 shield: { tones: [[431, 431, .24, .06, 'sine'], [654, 654, .25, .052, 'triangle', .06]] },
 shieldBlock: { tones: [[325, 155, .12, .095, 'triangle'], [1320, 800, .13, .045, 'sine']], noise: [1900, .1, .105] },
 bash: { tones: [[158, 79, .15, .115, 'triangle']], noise: [530, .15, .16] },
 lunge: { tones: [[122, 340, .095, .075, 'triangle'], [610, 290, .08, .047, 'sine', .043]], noise: [2500, .105, .115] },
 quake: { tones: [[91, 38, .31, .2, 'sine'], [164, 62, .24, .065, 'triangle', .025]], noise: [300, .29, .19] },
 sunder: { tones: [[180, 76, .16, .1, 'triangle'], [997, 490, .21, .075, 'sine', .022]], noise: [2400, .18, .14] },
 // Strings, fletching and impacts.
 multishot: { tones: [[318, 178, .08, .07, 'triangle'], [410, 213, .08, .055, 'triangle', .045], [501, 285, .08, .045, 'triangle', .092]], noise: [3900, .12, .06] },
 pierce: { tones: [[880, 178, .17, .083, 'triangle']], noise: [4350, .14, .135] },
 rain: { tones: [[387, 743, .18, .07, 'sine']], noise: [2850, .16, .12] },
 rainImpact: { tones: [[515, 218, .08, .064, 'triangle'], [668, 350, .09, .052, 'triangle', .085], [434, 214, .08, .053, 'triangle', .15]], noise: [2000, .26, .14] },
 snare: { tones: [[243, 405, .13, .075, 'triangle'], [197, 122, .14, .057, 'triangle', .07]], noise: [860, .11, .09] },
 ricochet: { tones: [[610, 455, .09, .077, 'sine'], [870, 715, .095, .062, 'triangle', .066], [1055, 925, .095, .05, 'sine', .126]] },
 blastArrow: { tones: [[440, 225, .13, .081, 'triangle']], noise: [2400, .14, .14] },
 blastImpact: { tones: [[103, 46, .26, .17, 'sine']], noise: [565, .25, .23] },
 deadeye: { tones: [[715, 285, .09, .097, 'triangle'], [230, 102, .10, .064, 'triangle', .03]], noise: [4950, .075, .14] },
 // Elements and spells.
 chain: { tones: [[560, 83, .15, .08, 'sawtooth'], [231, 99, .13, .09, 'triangle', .04]], noise: [2950, .14, .22] },
 fire: { tones: [[155, 360, .14, .07, 'triangle'], [300, 134, .21, .062, 'sine', .08]], noise: [670, .27, .18] },
 meteor: { tones: [[560, 185, .28, .075, 'triangle']], noise: [1600, .28, .08] },
 meteorImpact: { tones: [[108, 43, .25, .16, 'sine'], [240, 120, .14, .055, 'triangle']], noise: [420, .2, .14] },
 gravity: { tones: [[321, 89, .36, .079, 'triangle'], [145, 51, .42, .077, 'sine', .075]], noise: [490, .29, .085] },
 prism: { tones: [[493, 715, .23, .056, 'sine'], [659, 955, .23, .049, 'triangle', .045], [831, 1180, .28, .045, 'sine', .09]] },
 runeCross: { tones: [[365, 520, .15, .05, 'sine'], [734, 921, .17, .069, 'triangle', .09], [190, 91, .24, .092, 'triangle', .12]], noise: [2000, .13, .11, .1] },
 timeStop: { tones: [[1440, 1440, .07, .065, 'triangle'], [1077, 1077, .09, .06, 'triangle', .09], [420, 74, .46, .12, 'sine', .14]], noise: [2200, .12, .07, .11] },
 chestPickup: { tones: [[784, 784, .19, .115, 'triangle'], [988, 988, .21, .10, 'sine', .065], [1319, 1319, .30, .12, 'triangle', .135]] },
 coinPickup: { tones: [[988, 988, .07, .07, 'triangle'], [1319, 1319, .14, .075, 'sine', .055]] },
 healPickup: { tones: [[523, 587, .12, .065, 'sine'], [659, 784, .18, .065, 'triangle', .06], [988, 1046, .22, .055, 'sine', .12]] },
 evolve: { tones: [[392, 392, .16, .08, 'triangle'], [523, 523, .18, .08, 'triangle', .08], [659, 659, .22, .085, 'sine', .16], [1046, 1046, .42, .095, 'triangle', .24]], noise: [2400, .18, .07, .22] },
 // Enemy telegraphs, releases and outcomes.
 shamanCast: { tones: [[148, 215, .14, .065, 'sine'], [215, 132, .18, .055, 'triangle', .07]], noise: [760, .20, .095] },
 shamanImpact: { tones: [[164, 72, .22, .11, 'triangle'], [310, 128, .20, .07, 'sine', .03]], noise: [1180, .26, .16] },
 grormWarn: { tones: [[62, 103, .32, .13, 'triangle'], [115, 84, .27, .068, 'triangle', .18]], noise: [290, .32, .12] },
 grormVolley: { tones: [[259, 118, .11, .09, 'triangle'], [318, 140, .1, .06, 'triangle', .042]], noise: [2200, .13, .115] },
 grormDash: { tones: [[117, 68, .21, .12, 'triangle']], noise: [1020, .26, .20] },
 grormSlam: { tones: [[96, 37, .26, .21, 'sine'], [214, 81, .14, .086, 'triangle']], noise: [410, .22, .23] },
 grormDefeat: { tones: [[104, 43, .26, .15, 'triangle'], [392, 392, .27, .08, 'triangle', .13], [523, 523, .38, .09, 'sine', .24]], noise: [360, .24, .13] },
 briarWarn: { tones: [[133, 220, .33, .095, 'triangle'], [245, 288, .30, .065, 'sine', .14]], noise: [730, .31, .10] },
 briarImpact: { tones: [[177, 52, .24, .11, 'triangle'], [77, 36, .28, .145, 'sine']], noise: [970, .18, .19] },
 wardenRoots: { tones: [[72, 111, .42, .105, 'sine'], [180, 263, .42, .077, 'triangle', .075]], noise: [590, .37, .155] },
 wardenAim: { tones: [[230, 556, .53, .105, 'triangle'], [100, 215, .55, .095, 'sine', .045]] },
 wardenFan: { tones: [[605, 118, .22, .12, 'triangle'], [238, 78, .27, .105, 'triangle', .05]], noise: [1580, .19, .19] },
 wardenRing: { tones: [[89, 55, .3, .17, 'sine'], [430, 570, .20, .09, 'triangle'], [570, 705, .22, .076, 'triangle', .11]], noise: [1950, .24, .15] },
 wardenSlam: { tones: [[96, 32, .35, .23, 'sine'], [372, 137, .20, .09, 'triangle']], noise: [270, .35, .22] },
 defeat: { tones: [[110, 42, .39, .19, 'sine'], [294, 294, .35, .105, 'triangle', .07], [233, 233, .38, .1, 'triangle', .26], [147, 118, .53, .113, 'sine', .44]], noise: [350, .25, .17] },
 victory: { tones: [[83, 48, .40, .21, 'sine'], [392, 392, .28, .09, 'triangle', .075], [493, 493, .30, .09, 'triangle', .2], [587, 587, .36, .1, 'triangle', .32], [784, 784, .59, .108, 'triangle', .46], [988, 988, .57, .064, 'sine', .46], [1175, 1175, .54, .052, 'sine', .49]], noise: [430, .26, .18] },
};

// Brighter upper partials survive phone speakers while keeping attacks and loot distinct.
export const STORYBOOK_CUES: Partial<Record<CombatSound, SoundProfile>> = {
 grormWarn: { tones: [[196, 246, .24, .12, 'triangle'], [294, 392, .18, .08, 'triangle', .19]], noise: [430, .18, .08] },
 grormVolley: { tones: [[374, 201, .12, .095, 'triangle'], [560, 340, .1, .04, 'sine', .035]], noise: [1900, .11, .11] },
 grormDash: { tones: [[244, 84, .25, .12, 'triangle']], noise: [850, .22, .16] },
 grormSlam: { tones: [[123, 55, .27, .16, 'triangle'], [274, 102, .17, .09, 'sine', .03]], noise: [580, .20, .16] },
 grormDefeat: { tones: [[164, 70, .24, .11, 'triangle'], [330, 330, .21, .09, 'triangle', .14], [440, 440, .31, .08, 'sine', .24]], noise: [610, .19, .10] },
 chestPickup: { tones: [[523, 683, .13, .10, 'triangle'], [880, 880, .20, .095, 'triangle', .055], [1175, 1175, .25, .105, 'sine', .12], [1568, 1568, .21, .042, 'sine', .16]] },
};

export const MINI_WORLD_CUES: Partial<Record<CombatSound, SoundProfile>> = {
 // Swept air for blades, short resonances for metal, staggered debris for the ground.
 whirl: { tones: [], noise: [760, .21, .22, 0, 2650, .055], tail: [2200, .15, .15, .082, 540, .026] },
 blade: { tones: [[1450, 990, .17, .017, 'sine', .032]], noise: [2850, .21, .19, 0, 660, .029] },
 shield: { tones: [[498, 490, .24, .061, 'sine'], [1226, 1210, .32, .038, 'sine', .042]], noise: [1550, .075, .12, 0, 800] },
 shieldBlock: { tones: [[311, 278, .17, .082, 'sine'], [875, 850, .11, .044, 'sine']], noise: [2100, .082, .20, 0, 910] },
 bash: { tones: [[174, 83, .16, .12, 'sine', .014]], noise: [950, .12, .23, 0, 420], tail: [1450, .072, .12, .046, 630] },
 lunge: { tones: [[1230, 1150, .09, .028, 'sine', .025]], noise: [820, .105, .21, 0, 3900, .024] },
 quake: { tones: [[154, 59, .25, .15, 'triangle']], noise: [680, .17, .22, 0, 265], tail: [1330, .22, .17, .072, 440, .023] },
 sunder: { tones: [[530, 460, .14, .055, 'triangle'], [1390, 1360, .16, .036, 'sine', .046]], noise: [2650, .067, .22, 0, 1040], tail: [1540, .11, .18, .048, 590] },
 grormWarn: { tones: [[126, 145, .20, .13, 'triangle'], [126, 178, .24, .12, 'triangle', .22]], noise: [380, .31, .12] },
 grormDash: { tones: [[188, 75, .24, .12, 'sine']], noise: [1040, .21, .18] },
 grormSlam: { tones: [[112, 49, .29, .20, 'sine'], [302, 98, .16, .071, 'triangle']], noise: [500, .24, .20] },
 briarWarn: { tones: [[698, 598, .11, .10, 'triangle'], [784, 682, .14, .12, 'sine', .18]], noise: [2900, .09, .075] },
 briarImpact: { tones: [[254, 105, .19, .12, 'sine'], [506, 290, .14, .062, 'triangle']], noise: [1200, .18, .16] },
 wardenRoots: { tones: [[164, 174, .45, .095, 'triangle'], [247, 233, .44, .095, 'sine', .08]], noise: [690, .35, .10] },
 wardenAim: { tones: [[293, 574, .50, .10, 'sine'], [392, 766, .47, .079, 'triangle', .09]], noise: [1550, .20, .063, .18] },
 wardenFan: { tones: [[682, 325, .22, .10, 'triangle'], [461, 208, .25, .077, 'sine', .06]], noise: [1950, .20, .14] },
 wardenRing: { tones: [[224, 95, .24, .13, 'sine'], [449, 634, .24, .087, 'triangle'], [600, 881, .26, .082, 'sine', .115]], noise: [1550, .19, .12] },
 wardenSlam: { tones: [[139, 42, .32, .19, 'sine'], [207, 112, .24, .093, 'triangle']], noise: [500, .28, .18] },
 chestPickup: { tones: [[587, 587, .22, .10, 'triangle'], [740, 740, .24, .10, 'sine', .07], [880, 880, .29, .096, 'triangle', .14], [1175, 1175, .29, .065, 'sine', .20]], noise: [2320, .09, .065] },
 coinPickup: { tones: [[1046, 1046, .075, .075, 'triangle'], [1568, 1568, .15, .075, 'sine', .055]] },
 healPickup: { tones: [[587, 659, .12, .07, 'sine'], [784, 880, .18, .07, 'triangle', .06], [1175, 1175, .22, .055, 'sine', .12]] },
 evolve: { tones: [[440, 440, .16, .085, 'triangle'], [587, 587, .18, .085, 'triangle', .075], [740, 740, .22, .085, 'sine', .15], [1175, 1175, .44, .10, 'triangle', .22]], noise: [2600, .18, .07, .21] },
 shamanCast: { tones: [[224, 308, .14, .07, 'sine'], [298, 176, .19, .06, 'triangle', .07]], noise: [1080, .18, .085] },
 shamanImpact: { tones: [[192, 86, .22, .105, 'triangle'], [420, 185, .18, .07, 'sine', .03]], noise: [1480, .24, .15] },
 defeat: { tones: [[494, 494, .23, .076, 'sine'], [392, 392, .29, .080, 'triangle', .15], [294, 268, .48, .083, 'sine', .32]], noise: [610, .22, .11] },
 victory: { tones: [[392, 392, .29, .11, 'triangle'], [494, 494, .33, .09, 'sine', .15], [587, 587, .32, .10, 'triangle', .28], [784, 784, .48, .12, 'triangle', .43], [1175, 1175, .36, .065, 'sine', .47]], noise: [1160, .23, .11, .38] },
};
