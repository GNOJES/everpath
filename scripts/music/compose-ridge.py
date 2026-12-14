"""초록빛 질주. Forty bars in G major, four beats to a bar."""
import json
import sys
from pathlib import Path

STRINGS, CELLO, HORN, _, OBOE, TIMPANI, HARP, FLUTE, PIZZ = range(9)
CLARINET = 13
EIGHTH = 60 / 150 / 2
chords = {
    'G': (43, 55, 59, 62), 'D': (38, 54, 57, 62),
    'Em': (40, 55, 59, 64), 'C': (36, 55, 60, 64),
    'Am': (45, 57, 60, 64), 'Bm': (47, 54, 59, 62),
}

# Pitch and length in eighth notes. Rests let the answering instruments through.
hook = [
    [(71,2),(74,1),(76,2),(74,1),(71,2)], [(69,3),(66,1),(69,2),(0,2)],
    [(67,1),(71,1),(74,2),(76,3),(74,1)], [(72,3),(67,1),(64,2),(0,2)],
    [(71,2),(74,1),(79,2),(78,1),(74,2)], [(76,3),(72,1),(67,3),(69,1)],
    [(72,2),(71,2),(69,2),(64,2)], [(66,3),(69,2),(0,1),(67,1),(69,1)],
]
bridge = [
    [(76,4),(79,2),(78,2)], [(74,3),(71,1),(66,4)],
    [(72,3),(76,1),(79,3),(76,1)], [(74,4),(71,3),(0,1)],
    [(69,2),(72,2),(76,3),(74,1)], [(71,3),(67,1),(64,4)],
    [(72,2),(76,2),(81,2),(79,2)], [(78,3),(74,2),(0,1),(69,2)],
]
lift = [
    [(79,3),(78,1),(76,2),(72,2)], [(74,3),(71,1),(67,4)],
    [(76,1),(79,1),(81,2),(83,2),(79,2)], [(81,4),(78,2),(74,2)],
    [(79,2),(76,1),(72,2),(76,1),(79,2)], [(83,3),(79,1),(76,3),(74,1)],
    [(81,2),(79,2),(76,2),(72,2)], [(74,4),(69,2),(0,2)],
]
sections = [
    (hook, 'G D Em C G C Am D', CLARINET),
    (bridge, 'Em Bm C G Am Em C D', HORN),
    (hook, 'G D Em C G C Am D', FLUTE),
    (lift, 'C G Em D C Em Am D', STRINGS),
    (hook, 'G D Em C G C Am D', OBOE),
]
events = []


def note(part, start, length, pitch, velocity):
    events.append([part, start * EIGHTH, length * EIGHTH, pitch, velocity])


for section, (theme, harmony, lead) in enumerate(sections):
    for bar, (phrase, chord) in enumerate(zip(theme, harmony.split())):
        start = (section * 8 + bar) * 8
        bass, low, mid, high = chords[chord]
        cursor = 0
        for pitch, length in phrase:
            if pitch:
                note(lead, start + cursor, length - .12, pitch, 99 if cursor == 0 else 89)
                if section == 3 and length >= 3:
                    note(HORN, start + cursor, length - .25, pitch - 12, 85)
            cursor += length
        assert cursor == 8
        for offset, pitch in [(0, bass), (4, bass + 7)]:
            note(CELLO, start + offset, 2.4 if section == 1 else 1.3, pitch, 91)
        for offset, pitch in [(2, mid), (3.5, high), (6, low), (7, mid)]:
            note(PIZZ, start + offset, .65, pitch, 80 if offset in (2, 6) else 71)
        if section == 1:
            note(STRINGS, start + .1, 7.5, mid, 67)
        else:
            for i, pitch in enumerate((low, mid, high, mid)):
                note(HARP, start + (0, 1.5, 4.5, 5.5)[i], 1.45, pitch + 12, 76)
        if section in (0, 2, 4) and bar in (1, 3):
            for i, pitch in enumerate((high, mid, low)):
                note(HORN, start + 5 + i, .84, pitch, 85)
        if section in (2, 3, 4):
            note(TIMPANI, start, 1.75, bass + 12, 81 if bar % 4 == 0 else 68)
        if section == 3 and bar % 2 == 1:
            for i, pitch in enumerate((mid, high, mid, low)):
                note(FLUTE, start + 4 + i, .82, pitch + 12, 83)

Path(sys.argv[1]).write_text(json.dumps({'duration': 320 * EIGHTH, 'outputGain': 2.75, 'events': events}))
