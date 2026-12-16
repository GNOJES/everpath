"""Three original expedition scores. Pitches are scale degrees, '-' holds a note."""
import json
import sys
from pathlib import Path

strings, cello, horn, trumpet, oboe, timpani, harp, flute, pizz, choir, bells, brass, viola, clarinet, bassoon, celesta, kit = range(17)
# Region: tonic, mode, BPM, phrases, harmony, lead instruments.
scores = {
    # Five-beat phrases grouped 3+2, a glassy answer in the high register.
    'ruins': (62, [0, 2, 3, 5, 7, 9, 10], 146, [
        '5--658-75- 3-21--.23- 4--568-65- 2---.3521- 6-58--765- 3-53-21-2- 4-65-3-21- 2---.1234-',
        '8---76-56- 9-87--5-3- 6--5-4-323 5----.235- 8-97-658-- 7-56--4-32 3--2-1-23- 5---.4567-',
        '3-56--8-9- 7--5-32-1- 4-68-65-3- 5---.3212- 6-78-9-87- 5--4-3-23- 4-32-1-23- 2---.1234-',
    ], ['13454625','17415425','31456745'], [flute, strings, celesta, oboe, flute]),
    # Low choral passacaglia, offbeat bassoon and pizzicato.
    'citadel': (60, [0, 2, 3, 5, 7, 8, 11], 112, [
        '1--35-43 2--.7-53 4-36--54 3---.21- 6--45-31 4-23-421 2--.7-87 5---.321',
        '5--68-75 6-54-31- 4--38-64 5---.35- 8-76--58 9-87-54- 6-54-327 8---.753',
        '3-13-568 7--58-54 6-34-568 5---.431 4-25-432 3--16-54 2-47-875 1---.321',
    ], ['15416425','16451645','15614551'], [bassoon, horn, clarinet, strings, horn]),
    # Fast triplet march with antiphonal horns, muted breaks and tom fills.
    'caldera': (62, [0, 1, 4, 5, 7, 8, 10], 164, [
        '1-135- 321-2- 4-456- 5--.31 8-875- 6-543- 2-1243 1--.35',
        '8--5-6 7-568- 6-423- 5--.34 6-568- 9-876- 5-3212 3--.51',
        '5-658- 9-865- 4-546- 8--.65 7-568- 6-432- 3-2124 1--.35',
    ], ['12451621','17614521','12417621'], [horn, trumpet, strings, brass, oboe, horn, trumpet, strings]),
}
region = sys.argv[1]
tonic, mode, bpm, themes, harmony, leads = scores[region]
step = 30 / bpm
beats = len(themes[0].split()[0])
events = []


def pitch(degree):
    octave, index = divmod(degree - 1, 7)
    return tonic + mode[index] + octave * 12


def note(part, offset, length, key, velocity):
    events.append([part, (bar * beats + offset) * step, length * step, key, velocity])


for section, lead in enumerate(leads):
    motif = [0, 1, 0, 2, 0, 1, 2, 0][section]
    for index, melody in enumerate(themes[motif].split()):
        bar = section * 8 + index
        root = int(harmony[motif][index])
        bass = pitch(root) - 24
        assert len(melody) == beats
        for t, digit in enumerate(melody):
            if digit in '.-':
                continue
            length = 1
            while t+length < beats and melody[t+length] == '-':
                length += 1
            key = pitch(int(digit))
            note(lead, t, length-.1, key + (12 if lead in (celesta, flute) else 0), 101 if not t else 91)
            if section == len(leads)-1 and length >= 2:
                note(horn if lead != horn else strings, t, length-.2, key-12, 84)
        for n in (2, 4):
            note(choir if region != 'caldera' else strings, 0, beats-.18, pitch(root+n)-12, 85)
        if region == 'ruins':
            note(cello, 0, 5.7, bass, 89)
            note(pizz, 6, 2, bass+7, 104)
            for t, degree in enumerate([0, 2, 4, 7, 9, 7, 4, 2, 7, 4]):
                note(harp, t, .96, pitch(root+degree)-12, 88 if t in (0, 6) else 74)
            if index % 2:
                for t, n in [(5, 4), (7, 2), (8, 0)]:
                    note(bells, t, 1.3, pitch(root+n)+12, 75)
            if section != 2:
                note(timpani, 0, 3, bass+12, 77)
                note(kit, 6, .7, 37, 66)
                note(viola, 6, 3.5, pitch(root), 88)
        elif region == 'citadel':
            for t, n in [(0, 0), (3, 4), (4, 2), (6, 4)]:
                key = pitch(root+n)
                note(cello, t, 2.6 if t == 0 else .86, key-24, 105)
                note(pizz, t, .85, key-12, 94)
            for t in (1, 5, 7):
                note(clarinet if lead != clarinet else bassoon, t, .82, pitch(root+2)-12, 77)
            for t in (0, 4):
                note(timpani, t, 1.75, bass+12, 84)
            if section != 2:
                note(strings, 0, 7.7, pitch(root), 83)
                note(kit, 3, .7, 41, 75)
                note(kit, 7, .7, 45, 73)
            if index in (3, 7):
                note(choir, 0, 7.8, pitch(root+4), 95)
        else:
            for t, n in enumerate([0, 4, 7, 0, 4, 2]):
                note(cello, t, .81, pitch(root+n)-24, 108 if t%3 == 0 else 85)
                if section != 4:
                    note(viola, t, .78, pitch(root+n)-12, 96)
            note(timpani, 0, 2.6, bass+12, 95)
            for t, key in [(0, 36), (2, 45), (3, 38), (5, 43)]:
                note(kit, t, .7, key, 94 if t%3 == 0 else 74)
            if index == 7:
                for t in (3, 4, 5):
                    note(kit, t, .8, 50-(t-3)*3, 88)
            if index % 2 == 0 and section in (1, 3, 6, 7):
                note(kit, 0, 1, 49, 65)
                note(horn, 3, 2.5, pitch(root), 93)

Path(sys.argv[2]).write_text(json.dumps(dict(duration=len(leads)*8*beats*step, outputGain=2.9, events=events)))
