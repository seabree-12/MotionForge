"""Prepare portable paper and postage maps for the Blender envelope."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent
TARGET = ROOT / "textures"
SCAN = ROOT.parent.parent / "asset-study/assets/paper"
SIZE = 1024


def read_scan(channel, mode):
    path = SCAN / f"Paper006_1K-JPG_{channel}.jpg"
    with Image.open(path) as source:
        return np.asarray(source.convert(mode).resize((SIZE, SIZE)), dtype=np.float32) / 255


def save(name, pixels):
    image = Image.fromarray(np.uint8(np.clip(pixels, 0, 1) * 255 + 0.5))
    image.save(TARGET / f"{name}.png", optimize=True)


def noise(rng, grid):
    values = rng.integers(0, 256, (grid, grid), dtype=np.uint8)
    return np.asarray(Image.fromarray(values).resize((SIZE, SIZE), Image.Resampling.BICUBIC), dtype=np.float32) / 255 - 0.5


def paper_maps():
    rng = np.random.default_rng(85)
    scan = read_scan("Color", "RGB")
    displacement = read_scan("Displacement", "L")
    scanned_normal = read_scan("NormalGL", "RGB")
    roughness = read_scan("Roughness", "L")

    broad = noise(rng, 6)
    mottles = noise(rng, 47)
    pulp = noise(rng, 177)
    pulp_cluster = noise(rng, 307)
    y, x = np.mgrid[0:1:complex(SIZE), 0:1:complex(SIZE)]
    perimeter = np.minimum.reduce((x, 1 - x, y, 1 - y))
    wear = np.exp(-perimeter / 0.035) * (0.4 + broad * 0.7)
    flecks = np.minimum(0, pulp_cluster + 0.32)
    base = scan * 0.78 + np.array([0.322, 0.283, 0.229], dtype=np.float32)
    base += (broad * 0.085 + mottles * 0.068 + pulp * 0.052 + flecks * 0.09)[..., None]
    base -= wear[..., None] * np.array([0.10, 0.15, 0.18], dtype=np.float32)
    save("paper-color", base)

    height = displacement * 0.40 + mottles * 0.14 + pulp * 0.12 + pulp_cluster * 0.047
    dy, dx = np.gradient(height)
    normal = np.stack((-dx * 3.8, dy * 3.8, np.ones_like(dx)), axis=-1)
    normal[..., :2] += (scanned_normal[..., :2] - .5) * 0.66
    normal /= np.linalg.norm(normal, axis=-1)[..., None]
    save("paper-normal", normal * 0.5 + 0.5)
    save("paper-roughness", 0.80 + (roughness - .5) * 0.17 + mottles * 0.11)


def stamp_map():
    width, height = 500, 620
    ink = (126, 63, 46)
    paper = (200, 158, 108)
    image = Image.new("RGB", (width, height), paper)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((33, 33, 467, 587), 10, ink)
    for inset, thickness in [(42, 4), (50, 2), (68, 3), (78, 2)]:
        draw.rounded_rectangle((inset, inset, width - inset, height - inset), 7, outline=paper, width=thickness)
    for y in range(55, 568, 16):
        for x in (58, 442):
            draw.polygon([(x, y - 5), (x + 4, y), (x, y + 5), (x - 4, y)], fill=paper)
    for x in range(70, 440, 15):
        for y in (59, 562):
            draw.ellipse((x, y - 2, x + 3, y + 2), fill=paper)

    medallion = (104, 146, 396, 477)
    draw.ellipse(medallion, outline=paper, width=4)
    draw.ellipse((115, 156, 385, 467), outline=paper, width=2)
    engraving = Image.new("RGB", image.size, ink)
    plate = ImageDraw.Draw(engraving)
    for y in range(153, 474, 6):
        plate.line((113, y, 388, y + 10), fill=(146, 83, 54), width=2)
    bust = [
        (145, 440), (165, 414), (198, 399), (205, 369), (190, 349), (177, 319),
        (173, 292), (181, 248), (202, 213), (235, 197), (273, 198), (291, 211),
        (300, 229), (298, 244), (310, 264), (320, 277), (320, 283), (302, 288),
        (305, 301), (298, 306), (301, 314), (297, 329), (278, 337), (264, 332),
        (248, 359), (256, 388), (281, 400), (311, 417), (335, 450), (336, 470),
        (149, 470),
    ]
    plate.polygon(bust, fill=paper)
    for center in [(193, 288), (194, 261), (207, 241), (224, 221), (250, 219), (269, 229), (187, 315), (202, 339)]:
        cx, cy = center
        for offset in range(0, 13, 3):
            plate.arc((cx - 12 + offset / 2, cy - 17 + offset, cx + 31 - offset / 2, cy + 13 - offset), 175, 345, fill=ink, width=2)
    for y in range(411, 467, 6):
        plate.arc((147, y - 17, 327, y + 10), 10, 165, fill=ink, width=2)
    plate.arc((238, 251, 277, 286), 65, 330, fill=ink, width=3)
    plate.line(((280, 266), (294, 265), (300, 268)), fill=ink, width=3)
    plate.arc((257, 296, 287, 323), 15, 150, fill=ink, width=2)
    mask = Image.new("L", image.size)
    ImageDraw.Draw(mask).ellipse((119, 159, 381, 464), fill=255)
    image.paste(ImageOps.mirror(engraving), mask=mask)
    font_path = "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf"
    try:
        header = ImageFont.truetype(font_path, 39)
        footer = ImageFont.truetype(font_path, 31)
    except OSError:
        header = ImageFont.load_default(size=39)
        footer = ImageFont.load_default(size=31)
    draw.text((250, 108), "RIVER POST", fill=paper, anchor="mm", font=header)
    draw.text((250, 515), "5   CENTS   5", fill=paper, anchor="mm", font=footer)

    rng = np.random.default_rng(46)
    texture = np.asarray(image, dtype=np.float32) / 255
    grain = rng.normal(0, 0.015, (height, width))
    stains = np.asarray(Image.fromarray(rng.integers(0, 255, (17, 15), dtype=np.uint8))
                        .resize((width, height), Image.Resampling.BICUBIC)
                        .filter(ImageFilter.GaussianBlur(7)), dtype=np.float32) / 255 - .5
    save("stamp-color", texture + (stains * .077 + grain)[..., None])


if __name__ == "__main__":
    TARGET.mkdir(exist_ok=True)
    paper_maps()
    stamp_map()
