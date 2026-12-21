import type { PassiveId, SkillId } from '../game/types';
import { icon } from './icons';

// Broad silhouettes and a light accent keep the combat cues readable in the small loadout tiles.
type Emblem = [background: string, drawing: string];
const emblems: Record<SkillId | PassiveId | 'sword' | 'bow' | 'staff', Emblem> = {
 sword: ['#263e53', '<path fill="#c6e7f2" d="m6 16 11-12 4-1-1 5L9 19z"/><path stroke="#fff7dc" d="m9 16 9-10"/><path stroke="#e7ac5a" stroke-width="2.5" d="m5 14 6 6m-4-3-4 4"/>'],
 bow: ['#2c483a', '<path stroke="#dfa255" stroke-width="2.8" d="M4 4q17-1 16 16"/><path stroke="#ead7a4" d="m4 4 3 13 13 3"/><path stroke="#fff4ba" d="M5 19 18 6m-4 0h4v4"/>'],
 staff: ['#393057', '<path stroke="#dca85a" stroke-width="2.8" d="m5 21 9-12"/><path fill="#a993f6" d="m11 8 2-5 6-1 2 6-5 5z"/><path fill="#e8fbff" d="m13 7 2-3 3-1-1 4-3 2z"/>'],
 whirl: ['#613c29', '<path fill="#efa64d" d="M2 17C3 6 14 2 22 6 13 5 7 10 2 17Zm3 4c3-10 10-13 17-12-8 3-12 6-17 12Z"/><path stroke="#ffeab2" d="M4 13C9 5 16 4 21 6"/>'],
 blade: ['#1c514f', '<path fill="#66d9c4" d="m3 10 18-7-7 18-2-11z"/><path stroke="#d4fff3" d="M4 10 21 3l-7 17"/><path stroke="#45afac" d="m2 16 6-3m-2 8 4-6"/>'],
 shield: ['#204764', '<path fill="#58accc" stroke="#bdf4ff" d="m12 3 8 3-1 8-7 7-7-7-1-8z"/><path fill="#24718e" d="m12 6 5 2-1 5-4 5z"/><path stroke="#eaffff" d="m7 8 1 5"/>'],
 bash: ['#663c2d', '<path stroke="#ffd291" d="M2 8h6m-7 4h7m-6 4h6"/><path fill="#e58e4a" stroke="#ffda8d" d="M10 3q12 8 0 18l4-9z"/><path stroke="#ffeab1" d="m18 7 4 5-4 5"/>'],
 lunge: ['#65442c', '<path fill="#f6b63f" d="m2 16 20-12-14 16z"/><path stroke="#fff4b3" d="m5 17 16-12"/><path stroke="#d88e51" d="m2 10 7-3m5 11 6-4"/>'],
 quake: ['#523b31', '<ellipse cx="12" cy="15" rx="9" ry="5" stroke="#edb26e"/><path stroke="#f5d99d" d="m12 10-3 4 3 1-4 5m5-6 3 1 2-2"/><path fill="#bc8c60" d="m3 7 3-4 2 6zm12-2 3-3 2 4z"/>'],
 twinCut: ['#673d34', '<path stroke="#ffe0a6" stroke-width="2.5" d="M5 3q17 9 0 18M18 3Q4 12 18 20"/>'],
 forkShot: ['#283664', '<path d="M20 3A7 7 0 1 0 21 12A6 6 0 0 1 20 3" fill="#fff7c0"/><path d="M4 20L16 8" stroke="#51d9fe" stroke-width="3"/><path d="M4 20L16 8M5 8V14M2 11H8M13 15V21M10 18H16" stroke="#e6feff" stroke-width="1.4"/>'],
 duskSeal: ['#543661', '<circle cx="12" cy="12" r="9" stroke="#ca85ff"/><path fill="#f7c5ff" d="m12 4 5 8-5 8-5-8z"/>'],
 sunder: ['#3b3e4a', '<path fill="#a2c2ce" d="m4 5 7 1-2 7 2 6-6-4zm10 1 6 1-2 10-6 3 4-8z"/><path stroke="#ffb25f" stroke-width="2" d="m16 2-5 8 3 1-5 10"/>'],
 multishot: ['#5b3c29', '<path stroke="#ffdaa0" stroke-width="1.8" d="m11 20-6-12m7 10V4m1 15 6-11"/><path fill="#f6a255" d="M3 5l5 3-4 2zm9-3 3 5H9zm9 3-1 6-4-3z"/>'],
 pierce: ['#144573', '<path d="M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M8 4l4 4 4-4M8 20l4-4 4 4" stroke="#74eaff" stroke-width="2"/><path fill="#fff" d="m12 8 4 4-4 4-4-4z"/>'],
 rain: ['#394e3c', '<ellipse cx="12" cy="18" rx="9" ry="3" fill="#7f9959"/><path stroke="#fff1ba" d="m3 5 4 11m2-14 5 13m2-10 4 11"/><path fill="#e8b476" d="m4 14 5-2-1 6zm7-1 5-2-1 6zm6 1 5-2-1 6z"/>'],
 windWard: ['#204f49', '<circle cx="12" cy="12" r="9" stroke="#a5ffdb"/><path stroke="#e3fff0" stroke-width="1.5" stroke-linecap="round" d="M6 10h9q3 0 3-2m-12 5h11m-8 3h5q3 0 3 2"/>'],
 ricochet: ['#234d70', '<path stroke="#f8d6a3" stroke-width="2" d="m3 20 6-8m-4 2 4-2-1 4"/><path stroke="#75eaff" stroke-width="2" d="m10 11 4-7-1 9 7-5-3 10"/><circle fill="#ddfbff" cx="17" cy="19" r="2"/>'],
 blastArrow: ['#733a32', '<path fill="#ef8151" d="m2 3 13 7-3-1 2-6 2 6 5-2-2 6 4 4-6 1-3 5-3-6-6 1 3-5z"/><path fill="#ffdf8d" d="m5 6 12 7-3 4z"/><circle fill="#fff4be" cx="15" cy="15" r="2"/>'],
 deadeye: ['#60412e', '<circle stroke="#ffca70" cx="14" cy="10" r="6"/><path stroke="#fbe7a3" d="M14 2v4m4 4h4m-8 4v4M6 10h4"/><path stroke="#fff2d3" stroke-width="2" d="m2 22 12-12"/>'],
 chain: ['#393e72', '<path fill="#b9d8ff" d="M15 2 5 13h6l-3 9 12-14h-7z"/><path stroke="#6abde9" d="m7 10-4 5h4l-2 3"/><ellipse stroke="#d3f4ff" cx="12" cy="21" rx="6" ry="1.4"/>'],
 fire: ['#713a34', '<circle stroke="#f68b55" cx="12" cy="13" r="8"/><path fill="#ff9b4b" d="M7 17c-2-4 1-6 1-9l3 3c1-3 2-5 2-9 5 4 2 8 5 11 2 7-7 10-11 4Z"/><path fill="#ffdf8e" d="m10 16 3-5 2 5-3 3z"/>'],
 frost: ['#25546a', '<circle stroke="#73cce4" cx="12" cy="12" r="8"/><path fill="#ddffff" d="m12 2 2 3-2 3-2-3zm0 14 2 3-2 3-2-3zM2 12l3-2 3 2-3 2zm14 0 3-2 3 2-3 2z"/><path fill="#8edeee" d="m12 8 3 4-3 4-3-4z"/>'],
 meteor: ['#60384a', '<path fill="#ec8654" d="m2 2 12 8-4 4zm9 0 10 12-5 2zM4 13l10 4-2 4z"/><path fill="#ffe49d" d="m5 5 7 5-2 2zm9 1 6 8-3 1z"/><g fill="#fff0b7"><circle cx="11" cy="12" r="2.3"/><circle cx="19" cy="15" r="2.5"/><circle cx="12" cy="19" r="2"/></g>'],
 gravity: ['#43305c', '<path stroke="#b398e8" stroke-width="2.3" d="M3 13c0-6 7-11 13-9m5 4c2 8-4 13-12 12"/><ellipse stroke="#e5cfff" fill="#281e3d" cx="12" cy="12" rx="6" ry="3.8" transform="rotate(-25 12 12)"/><circle fill="#d2a6fd" cx="6" cy="18" r="1.5"/>'],
 prism: ['#3d4562', '<path stroke="#6ee2ea" d="m2 20 9-9m2-1 8-4m-8 6 8 5"/><path fill="#c2fffa" d="m7 11 5-7 5 7z"/><path fill="#a28af2" d="m7 11 5 7 5-7z"/>'],
 runeCross: ['#533358', '<path fill="#c08cdd" d="M10 2h4v8h8v4h-8v8h-4v-8H2v-4h8z"/><path stroke="#fff1fc" d="M12 3v18M3 12h18"/><path fill="#b44f9a" stroke="#ffd8ff" d="m12 8 4 4-4 4-4-4z"/>'],
 power: ['#663c38', '<path fill="#ef9a76" d="m4 16 1-7 3-1 1-3 3 1 3-2 2 3 3 1-1 6-6 6-6-1z"/><path stroke="#ffe4ae" d="m8 9 1 4m3-6 1 4m3-4 1 3"/>'],
 haste: ['#5b4729', '<path stroke="#ecc681" d="M4 3h8M2 7h6M3 11h3"/><path fill="#ffd779" d="M9 4h11l-1 5-3 3 3 3 1 6H9l1-6 3-3-3-3z"/><path fill="#845531" d="M12 6h5l-2 4zm-1 13 4-4 3 4z"/>'],
 vitality: ['#633847', '<path fill="#eb8090" d="M12 20 4 12C-1 4 8 1 12 7c4-6 13-3 8 5z"/><path stroke="#fff4e2" stroke-width="2" d="M12 9v7m-3-3.5h6"/>'],
 speed: ['#2c5043', '<path stroke="#9bdbc1" d="M2 7h7m-8 4h6"/><path fill="#a9db84" d="m10 5 8 2-3 7 5 1 1 3-3 2H5l-1-3 4-4z"/><path stroke="#edffcd" d="M6 18h12m-7-8 4 1"/>'],
};

export function skillIcon(name: string) {
 if (!Object.hasOwn(emblems, name)) return icon(name);
 const [background, drawing] = emblems[name as keyof typeof emblems];
 return `<svg class="icon skill-emblem" viewBox="0 0 24 24" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="24" height="24" rx="4" fill="${background}"/>${drawing}</svg>`;
}
