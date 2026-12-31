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
# Croma a partir del que un píxel se ve de color, y proporción de la moto que tiene que ser de un
# mismo matiz para que sea el de la carrocería. Con menos solo son detalles, como unas llantas.
VIVID = 0.09
PAINTED = 0.11
# Matrices de OKLab: https://bottosson.github.io/posts/oklab/
TO_LMS = np.array(
    [
        [0.4122214708, 0.5363325363, 0.0514459929],
        [0.2119034982, 0.6806995451, 0.1073969566],
        [0.0883024619, 0.2817188376, 0.6299787005],
    ]
)
TO_LAB = np.array(
    [
        [0.2104542553, 0.793617785, -0.0040720468],
        [1.9779984951, -2.428592205, 0.4505937099],
        [0.0259040371, 0.7827717662, -0.808675766],
    ]
)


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


def tone(photo):
    """Devuelve el matiz de la carrocería, en pasos de 15 grados de OKLCH, o si la moto es clara.

    `steel` corresponde a las motos blancas y plateadas y `grey`, a las negras y grises.
    """
    small = photo.convert('RGBA').resize((160, max(1, round(photo.height * 160 / photo.width))))
    pixels = np.asarray(small, float) / 255
    pixels = pixels[pixels[..., 3] > 0.8][:, :3]
    linear = np.where(pixels <= 0.04045, pixels / 12.92, ((pixels + 0.055) / 1.055) ** 2.4)
    light, a, b = (np.cbrt(linear @ TO_LMS.T) @ TO_LAB.T).T
    chroma = np.hypot(a, b)
    hue = np.degrees(np.arctan2(b, a)) % 360
    vivid = chroma > VIVID
    if vivid.any():
        # El matiz con más color a su alrededor, en una ventana de 45 grados.
        amount = np.histogram(hue[vivid], 72, (0, 360), weights=chroma[vivid])[0]
        peak = sum(np.roll(amount, step) for step in range(-4, 5)).argmax() * 5 + 2.5
        offset = (hue - peak + 180) % 360 - 180
        same = vivid & (abs(offset) <= 25)
        if same.mean() >= PAINTED:
            main = peak + np.average(offset[same], weights=chroma[same])
            return round(main / 15) * 15 % 360
    return 'steel' if (light > 0.75).mean() > 0.22 else 'grey'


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
