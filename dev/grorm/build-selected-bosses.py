"""Build the selected 56px boss atlases from the credited source art using Pillow."""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs/art/boss-selection/round-2/source"
DESTINATION = ROOT / "src/game/assets/preview-packs/mini"
CELL = 56
FOOT = 50
NEAREST = Image.Resampling.NEAREST


def sheet(filename):
    return Image.open(SOURCE / filename).convert("RGBA")


def frame(source, row, column, cell_width, cell_height):
    left, top = column * cell_width, row * cell_height
    image = source.crop((left, top, left + cell_width, top + cell_height))
    return image.crop(image.getbbox())


def resize(image, width, height, target):
    return image.resize(
        (round(image.width * target / width), round(image.height * target / height)),
        NEAREST,
    )


def put(atlas, image, direction, pose):
    image = image.crop(image.getbbox())
    x = pose * CELL + (CELL - image.width) // 2
    y = direction * CELL + FOOT - image.height
    assert max(image.size) <= FOOT and image.getbbox()
    atlas.alpha_composite(image, (x, y))


wolf_run = sheet("wolf-run.png")
wolf_attack = sheet("wolf-attack.png")
wolf_poses = [
    *(frame(wolf_run, index // 4, index % 4, 48, 32) for index in (0, 1, 2, 4)),
    frame(wolf_attack, 0, 0, 48, 32),
    frame(wolf_attack, 0, 2, 48, 32),
    frame(wolf_attack, 1, 1, 48, 32),
]
atlas = Image.new("RGBA", (CELL * 7, CELL * 3))
for direction in range(3):
    for pose, raw in enumerate(wolf_poses):
        put(atlas, ImageOps.mirror(resize(raw, 44, 44, 42)), direction, pose)
atlas.save(DESTINATION / "grorm-wolf.png", optimize=True)

ent_walk = sheet("plant-ent.png")
ent_attack = sheet("ent-attack.png")
atlas = Image.new("RGBA", (CELL * 7, CELL * 3))
for direction, row in enumerate((2, 0, 3)):
    for pose in range(7):
        source = ent_walk if pose < 4 else ent_attack
        column = (1, 0, 1, 2, 0, 1, 2)[pose]
        raw = frame(source, row, column, 112, 112)
        put(atlas, resize(raw, 110, 110, 38), direction, pose)
atlas.save(DESTINATION / "flower-ent.png", optimize=True)

hydra = sheet("monsters_hydra_swamp_15.png")
atlas = Image.new("RGBA", (CELL * 7, CELL * 3))
for direction in range(3):
    for pose, (width, height) in enumerate(((32, 46), (33, 45), (32, 46), (31, 47), (33, 43), (34, 48), (33, 45))):
        # This original is a single pose. Keep the tail grounded as the upper body shifts.
        image = hydra.resize((width, height), NEAREST)
        put(atlas, image, direction, pose)
atlas.save(DESTINATION / "warden-hydra.png", optimize=True)
