"""Tapa las matrículas de las fotos indicadas: python tapar_matriculas.py foto.webp ..."""

import sys

import numpy as np
from open_image_models import create_detector
from PIL import Image

MIN_CONFIDENCE = 0.5
MARGIN = 0.06

detector = create_detector(
    "yolo-v9-t-640-license-plate-end2end", conf_thresh=MIN_CONFIDENCE
)
for path in sys.argv[1:]:
    photo = Image.open(path).convert("RGB")
    plates = detector.predict(np.array(photo)[:, :, ::-1].copy())
    for plate in plates:
        box = plate.bounding_box
        margin = round(MARGIN * max(box.x2 - box.x1, box.y2 - box.y1)) + 1
        left, top = max(0, box.x1 - margin), max(0, box.y1 - margin)
        area = photo.crop((left, top, box.x2 + margin, box.y2 + margin))
        # Al reducir la zona a cuatro píxeles de lado no se puede recuperar ninguna letra.
        blurred = area.resize((4, 4), Image.Resampling.BOX).resize(area.size)
        photo.paste(blurred, (left, top))
    if plates:
        photo.save(path, "WEBP", quality=80)
        print(f"{path}: {len(plates)}")
