#!/usr/bin/env bash
# Three small pictures of a tower, written with Python's standard library: two stand for views of a model, one for a photo.
set -euo pipefail
python3 - <<'PY'
import struct, zlib

def picture(path, sky, wall, roof, left):
    width, height, rows = 400, 300, []
    for y in range(height):
        row = bytearray([0])
        for x in range(width):
            middle = left + 40
            color = roof if 50 <= y < 90 and abs(x - middle) <= (y - 50) * 1.2 else wall if left <= x < left + 80 and 90 <= y < 260 else (120, 150, 90) if y >= 260 else sky
            row += bytes(color)
        rows.append(bytes(row))
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(b"".join(rows))) + chunk(b"IEND", b""))

picture("model-above.png", (235, 231, 222), (180, 90, 70), (90, 90, 100), 150)
picture("model-street.png", (235, 231, 222), (180, 90, 70), (90, 90, 100), 170)
picture("photo.png", (150, 190, 225), (165, 80, 60), (70, 75, 85), 160)
PY
