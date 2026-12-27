"""Quita el fondo a las fotos de moto y anota dónde apoyan las ruedas y de qué color son.

    uv run --with 'rembg[cpu]' scripts/cutouts.py public/photos/<foto>.webp …

Las fotos nuevas se añaden antes con `git add`, porque el recorte se guarda encima. Hay
que revisar el resultado. Si no es correcto, se recupera la foto con `git checkout`, se deja
su nombre con `null` en el JSON y la web la muestra con su fondo.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

RECORD = Path('src/catalog/cutouts.json')
# Grados en los que empieza y acaba cada color en la rueda cromática.
HUES = {
    'red': (325, 16),
    'orange': (16, 38),
    'yellow': (38, 60),
    'green': (60, 170),
    'blue': (170, 325),
}


def contacts(photo):
    """Localiza los puntos donde apoyan las ruedas en el tramo más llano de la base de la silueta."""
    width, height = photo.size
    alpha = photo.getchannel('A').resize((200, max(1, round(height * 200 / width))))
    # Se descartan los elementos finos que llegan al suelo, porque la pata de cabra no es una rueda.
    solid = ndimage.binary_opening(np.asarray(alpha) > 150, np.ones((1, 16)))
    base = []
    for x in range(200):
        ys = np.flatnonzero(solid[:, x])
        if not ys.size:
            continue
        point = (x, int(ys[-1]))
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


def shares(hue, amount, total):
    """Calcula qué proporción de la moto es de cada color."""
    return {
        name: amount[(hue - start) % 360 < (end - start) % 360].sum() / total
        for name, (start, end) in HUES.items()
    }


def tone(photo):
    """Devuelve el color de la carrocería o, en su defecto, el del detalle más visible (llantas…)."""
    small = photo.resize((160, max(1, round(photo.height * 160 / photo.width))))
    pixels = np.asarray(small, float) / 255
    pixels = pixels[pixels[..., 3] > 0.8][:, :3]
    high = pixels.max(1)
    chroma = high - pixels.min(1)
    vivid = chroma > 0.15
    red, green, blue = pixels[vivid].T
    top, depth = high[vivid], chroma[vivid]
    sextant = np.where(
        top == red,
        ((green - blue) / depth) % 6,
        np.where(top == green, (blue - red) / depth + 2, (red - green) / depth + 4),
    )
    hue = sextant * 60
    # El sol tiñe de naranja las motos grises, por lo que para este color se exige una proporción
    # mayor.
    warm = (hue > 16) & (hue < 60)
    painted = np.where(warm & (depth < 0.3), 0, depth)
    for amount, least in ((painted, 0.03), (depth > np.where(warm, 0.33, 0.25), 0.007)):
        share = shares(hue, amount, len(pixels))
        main = max(share, key=share.get)
        if share[main] > least:
            return main
    return 'steel' if (high > 0.62).mean() > 0.27 else 'grey'


def describe(shot):
    return [*shot.size, *contacts(shot), tone(shot)]


def cut(photo, mask):
    """Devuelve la moto sin fondo ni restos sueltos, ajustada a su silueta."""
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
        photo = Image.open(path)
        # Recortar la foto otra vez reduce su calidad.
        if photo.mode == 'RGBA':
            continue
        photo = photo.convert('RGB')
        shot = cut(photo, remove(photo, session=session, only_mask=True).convert('L'))
        # Se calcula antes de guardar. Si no ha quedado moto, falla y la foto original se conserva.
        record[path.name] = describe(shot)
        shot.save(path, quality=72, alpha_quality=60, method=6)
        write(record)
        print(path.name)
