"""Original Act II loops. One step = one eighth note, '-' sustains, '.' rests."""
import json
import sys
from pathlib import Path

strings, cello, horn, trumpet, oboe, timpani, harp, flute, pizz, choir, bells, brass, viola, clarinet, bassoon, celesta, kit = range(17)

# 6/8 D Dorian. Staggered reed and flute calls above rippling harp.
mist = [
    "A-BD-E D-BA-G F-AG-E D--.EA C-DE-G A-GE-C D--EFD E---.G",
    "F-AC-D E-DC-A B-GE-G A---.D G-BA-F E-DC-A G-EC-D A--.GE",
    "D-EF-A G-FE-D C-EG-B A---.C B-AG-E D-EG-A F-ED-C D--.EG",
]
# 4/4 E Phrygian dominant. Syncopated strings answered by brass.
dust = [
    "E.FG--FE D--CB--. C-DE.F-G A--GF-E. B-EF-GAB C--BA-G. F-E.D-CB E---.B-D",
    "A-BC--A. G-EF-GE. F-GA-BC- B---.G-E C-B.A-GF G--FE-DB A-B.C-DF E---.B-D",
    "B--AG-FE D-ED-CB. C-DF--AG F--.E-F. G-AB--.C B-AG-F-E D--CB-DF E---.B-D",
]
wet = sys.argv[1] == 'swamp'
assert wet or sys.argv[1] == 'canyon'
phrases = mist if wet else dust
pitches = dict(zip('CDEFGAB', [72, 74, 76, 77, 79, 69, 71] if wet else [72, 74, 64, 65, 68, 69, 71]))
bass = ['DFGACGDA', 'FCEADGCA', 'DFCGGADC'] if wet else ['EDCAECFE', 'AECFACFE', 'EDCFECDE']
parts = [clarinet, flute, oboe, strings, flute, clarinet] if wet else [viola, horn, oboe, strings, trumpet, viola]
beats, bpm = (6, 124) if wet else (8, 146)
step = 30 / bpm
events = []


def play(voice, offset, length, pitch, vel):
    events.append([voice, (bar * beats + offset) * step, length * step, pitch, vel])


for section, motif in enumerate([0, 1, 0, 2, 1, 0]):
    for i, melody in enumerate(phrases[motif].split()):
        bar = section * 8 + i
        assert len(melody) == beats
        root = bass[motif][i]
        low = pitches[root] - 24
        if low < 36:
            low += 12
        third = 3 if root in ('DAE' if wet else 'AD') else 4
        fifth = 6 if not wet and root == 'B' else 7
        chord = [low, low + fifth, low + 12, low + 12 + third, low + 12 + fifth]
        for t, symbol in enumerate(melody):
            if symbol in '.-':
                continue
            length = 1
            while t + length < beats and melody[t + length] == '-':
                length += 1
            pitch = pitches[symbol]
            play(parts[section], t, length - .11, pitch + (12 if wet and section == 1 else 0), 100 if t % 3 == 0 else 91)
            if section >= 3 and length > 1:
                play(bells if wet else horn, t, length - .2, pitch + (12 if wet else -12), 76)
        for n in (2, 3):
            play(choir if wet else strings, 0, beats - .2, chord[n], 68 if section == 0 else 82)
        if wet:
            play(cello, 0, 2.5, low, 88)
            play(pizz, 3, 1, chord[1], 98)
            for t, n in enumerate([1, 2, 3, 4, 3, 2] if i % 2 else [0, 2, 4, 3, 1, 2]):
                play(harp, t, .94, chord[n] + 12, 86 if t % 3 == 0 else 66)
            if i % 2:
                for t, n in [(3, 2), (4, 3), (5, 4)]:
                    play(celesta, t, .82, chord[n] + 24, 84)
            play(kit, 0, .6, 41, 78)
            play(kit, 3, .6, 37, 68)
            if section in (2, 3, 5):
                play(timpani, 0, 2, low, 74)
                play(bassoon, 4, 1.75, chord[1], 87)
        else:
            for t, n in [(0, 0), (1, 2), (3, 1), (4, 2), (6, 1), (7, 2)]:
                play(cello, t, .78, chord[n], 107 if t in (0, 3, 6) else 82)
                play(pizz, t, .7, chord[n] + 12, 92)
            for t, drum, vel in [(0, 36, 98), (2, 45, 80), (3, 41, 85), (5, 47, 67), (6, 38, 81)]:
                play(kit, t, .64, drum, vel)
            if i % 2 == 0:
                play(timpani, 0, 2.7, low, 93)
            if section in (1, 3, 5):
                for t in (1, 4, 7):
                    play(harp, t, .7, chord[3] + 12, 98)
                    play(kit, t, .5, 42, 64)
            if i == 7:
                for t in (5, 6, 7):
                    play(timpani, t, .78, low, 76 + (t - 5) * 10)

Path(sys.argv[2]).write_text(json.dumps(dict(duration=48 * beats * step, outputGain=2.8, events=events)))
