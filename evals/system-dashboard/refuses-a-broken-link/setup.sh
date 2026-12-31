#!/usr/bin/env bash
# Dashboard data for a clinic's bookings. One link names a table, "patients", that is not among the parts.
set -euo pipefail
cat > stack.json <<'E'
{"title": "Clinic bookings",
 "layers": [{"id": "table", "name": "Tables"}, {"id": "screen", "name": "Screens"}],
 "kinds": {"table": {"name": "table", "shape": "tile", "color": "c2"}, "screen": {"name": "screen", "shape": "square", "color": "c5"}},
 "links": {"reads": {"name": "read by", "color": "c5"}},
 "systems": [{"id": "book", "name": "Booking"}],
 "nodes": [{"id": "slots", "layer": "table", "kind": "table", "label": "Slots", "systems": ["book"]},
           {"id": "calendar", "layer": "screen", "kind": "screen", "label": "Calendar", "systems": ["book"]}],
 "edges": [["slots", "calendar", "reads"], ["patients", "calendar", "reads"]]}
E
