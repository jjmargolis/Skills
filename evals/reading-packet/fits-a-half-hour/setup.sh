#!/usr/bin/env bash
# Two plain PDFs with text on every page, written with Python's standard library.
set -euo pipefail
python3 - <<'PY'
def pdf(path, title, chapters):
    pages = [(name, n) for name, count in chapters for n in range(1, count + 1)]
    objects = ["<< /Type /Catalog /Pages 2 0 R >>",
               f"<< /Type /Pages /Count {len(pages)} /Kids [{' '.join(f'{4 + 2 * i} 0 R' for i in range(len(pages)))}] >>",
               "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>"]
    for i, (name, n) in enumerate(pages):
        lines = [title, f"{name}, page {n} of the chapter"] + ["Plain filler text for a test page."] * 20
        text = "BT /F1 12 Tf 72 700 Td 18 TL " + " ".join(f"({line}) Tj T*" for line in lines) + " ET"
        objects += [f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents {5 + 2 * i} 0 R /Resources << /Font << /F1 3 0 R >> >> >>",
                    f"<< /Length {len(text)} >>\nstream\n{text}\nendstream"]
    out, at = b"%PDF-1.4\n", []
    for i, body in enumerate(objects, 1):
        at.append(len(out)); out += f"{i} 0 obj\n{body}\nendobj\n".encode()
    table = "".join(f"{x:010d} 00000 n \n" for x in at)
    out += f"xref\n0 {len(at) + 1}\n0000000000 65535 f \n{table}trailer\n<< /Size {len(at) + 1} /Root 1 0 R >>\nstartxref\n{len(out)}\n%%EOF\n".encode()
    open(path, "wb").write(out)

pdf("bridges.pdf", "A Handbook of Bridges", [("Chapter 1. Beams", 10), ("Chapter 2. Arches", 12), ("Chapter 3. Cables", 14)])
pdf("rivers.pdf", "Notes on Rivers", [("Part 1. Floods", 8), ("Part 2. Silt", 9)])
PY
