"""바람마루의 등불. Six sections of eight bars in 6/8, dotted quarter = 96.

Writes the event format used by render.swift. All pitches are concert MIDI.
"""
import json
import sys
from pathlib import Path

STRINGS, CELLO, HORN, _, OBOE, TIMPANI, HARP, FLUTE, PIZZ = range(9)
VIOLA, CLARINET, BASSOON, CELESTA = range(12, 16)
EIGHTH = 60 / (96 * 3)

# Bass and four ascending colour tones (root need not be the bass).
chords = {
    'Dm': (38, 53, 57, 62, 64), 'C': (36, 52, 55, 60, 62),
    'G': (43, 55, 59, 62, 64), 'Am': (45, 52, 57, 60, 64),
    'F': (41, 53, 57, 60, 65), 'Bb': (34, 53, 58, 62, 65),
    'Em': (40, 55, 59, 62, 64), 'A': (33, 52, 57, 61, 64),
}

# Each melodic cell pairs a pitch with its duration in eighth notes.
# Zero marks a breath. The final pickup resolves to the opening D.
ridge = [
    [(0, 1), (69, 1), (74, 1), (77, 2), (76, 1)],
    [(74, 3), (72, 2), (67, 1)],
    [(71, 2), (74, 1), (79, 2), (76, 1)],
    [(76, 3), (72, 2), (69, 1)],
    [(77, 2), (76, 1), (72, 1), (69, 2)],
    [(67, 3), (0, 1), (67, 1), (71, 1)],
    [(74, 2), (69, 1), (65, 2), (67, 1)],
    [(69, 4), (0, 2)],
]
brook = [
    [(72, 3), (77, 3)], [(76, 2), (74, 1), (67, 3)],
    [(69, 2), (72, 1), (74, 2), (77, 1)], [(77, 4), (74, 2)],
    [(71, 1), (74, 1), (76, 1), (79, 3)], [(81, 2), (79, 1), (76, 3)],
    [(74, 3), (71, 2), (67, 1)], [(69, 4), (73, 2)],
]
beacon = [
    [(79, 3), (0, 1), (78, 1), (79, 1)], [(76, 2), (74, 1), (72, 3)],
    [(77, 3), (81, 2), (79, 1)], [(77, 2), (74, 1), (69, 3)],
    [(71, 2), (74, 1), (79, 2), (81, 1)], [(84, 3), (83, 1), (81, 2)],
    [(79, 2), (76, 1), (74, 2), (71, 1)], [(73, 4), (0, 2)],
]
return_path = ridge[:4] + [
    [(81, 2), (79, 1), (77, 2), (72, 1)], [(71, 3), (67, 2), (64, 1)],
    [(65, 2), (69, 1), (74, 3)], [(73, 3), (0, 1), (64, 1), (69, 1)],
]
sections = [
    (ridge, 'Dm C G Am F G Dm A', CLARINET),
    (brook, 'F C Am Bb G F Em A', OBOE),
    (ridge, 'Dm C G Am F G Dm A', FLUTE),
    (beacon, 'G C F Dm Em Am G A', HORN),
    (brook, 'F C Am Bb G F Em A', STRINGS),
    (return_path, 'Dm C G Am F Em Dm A', CLARINET),
]

events = []
def note(part, at, duration, pitch, velocity):
    events.append([part, at * EIGHTH, duration * EIGHTH, pitch, velocity])

for section, (melody, changes, lead) in enumerate(sections):
    for bar, (phrase, chord) in enumerate(zip(melody, changes.split())):
        start = (section * 8 + bar) * 6
        bass, low, mid, high, top = chords[chord]
        cursor = 0
        for pitch, length in phrase:
            if pitch:
                note(lead, start + cursor, length - .12, pitch, 97 if cursor in (0, 3) else 87)
                if section == 4 and length >= 2:
                    note(HORN, start + cursor + .09, length - .32, pitch - 12, 82)
            cursor += length
        assert cursor == 6
        note(CELLO, start, 2.25, bass, 89)
        note(PIZZ, start + 3, 1.4, bass + 7, 87)
        if section in (1, 3, 4):
            note(CELLO, start + 5, .64, bass + 12, 76)
        for i, pitch in enumerate((low, high, mid, low + 12, top, mid)):
            if section != 3 or i in (1, 2, 4, 5):
                note(HARP, start + i + .045, .82, pitch, (80, 69, 74, 82, 74, 66)[i])
        if section in (1, 2, 4) or section == 5 and bar < 4:
            for pitch in (mid, high):
                note(VIOLA, start + .08, 5.68, pitch, 63 + section)
        if section == 3:
            for offset, pitch in ((0, low), (2, mid), (3, high), (5, mid)):
                note(STRINGS, start + offset, .77, pitch, 79)
            if bar in (0, 4, 7):
                note(TIMPANI, start, 2.3, bass + 12, 82)
        if bar in (1, 3, 7) and section in (0, 2, 4):
            for i, pitch in enumerate((high, mid, low)):
                note(BASSOON, start + 3 + i, .78, pitch, 84)
        if section == 2 and bar in (1, 5, 7):
            note(CELESTA, start + 4, 1.35, top + 12, 81)

Path(sys.argv[1]).write_text(json.dumps({'duration': 48 * 6 * EIGHTH, 'outputGain': 2.75, 'events': events}))
