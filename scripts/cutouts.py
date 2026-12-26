"""Quita el fondo a las fotos de moto y anota dónde apoyan las ruedas.

    uv run --with 'rembg[cpu]' scripts/cutouts.py public/photos/<foto>.webp …

Hay que mirar el resultado a ojo. Si un recorte sale mal, se recupera la foto con
`git checkout` y se deja su nombre con `null` en el JSON: la web la enseña con su fondo.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

RECORD = Path('src/catalog/cutouts.json')


def contacts(photo):
    """Los dos puntos donde apoyan las ruedas: el tramo más llano de la base de la silueta."""
    width, height = photo.size
    alpha = photo.getchannel('A').resize((200, max(1, round(height * 200 / width))))
    pixels = alpha.load()
    base = []
    for x in range(200):
        ys = [y for y in range(alpha.height) if pixels[x, y] > 150]
        if not ys:
            continue
        point = (x, ys[-1])
        while len(base) > 1 and (base[-1][0] - base[-2][0]) * (point[1] - base[-2][1]) >= (
            base[-1][1] - base[-2][1]
        ) * (point[0] - base[-2][0]):
            base.pop()
        base.append(point)
    (x1, y1), (x2, y2) = max(
        zip(base, base[1:]),
        key=lambda side: side[1][0] - side[0][0] - abs(side[1][1] - side[0][1]) * 0.6,
    )
    scale = width / 200
    return [round(value * scale) for value in (x1, y1, x2, y2)]


def cut(photo, mask):
    """La moto sin fondo ni restos sueltos, ajustada a su silueta."""
    photo = photo.convert('RGB')
    solid = np.array(mask)
    islands, count = ndimage.label(solid > 40)
    sizes = np.bincount(islands.ravel(), minlength=count + 1)
    sizes[0] = 0
    solid[(sizes < sizes.max() * 0.25)[islands]] = 0
    mask = Image.fromarray(solid)
    photo.putalpha(mask)
    return photo.crop(mask.point(lambda value: 255 * (value > 40)).getbbox())


def write(record):
    lines = (f'  {json.dumps(file)}: {json.dumps(size)}' for file, size in sorted(record.items()))
    RECORD.write_text('{\n' + ',\n'.join(lines) + '\n}\n')


if __name__ == '__main__':
    from rembg import new_session, remove

    record = json.loads(RECORD.read_text())
    session = new_session('birefnet-general-lite')
    for path in map(Path, sys.argv[1:]):
        photo = Image.open(path).convert('RGB')
        shot = cut(photo, remove(photo, session=session, only_mask=True).convert('L'))
        # Antes de guardar: si no ha quedado moto, falla y la foto sigue entera.
        record[path.name] = [*shot.size, *contacts(shot)]
        shot.save(path, quality=72, alpha_quality=60, method=6)
        write(record)
        print(path.name)
