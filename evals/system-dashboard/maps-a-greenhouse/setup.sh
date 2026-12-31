#!/usr/bin/env bash
# A greenhouse controller: two sources, four settings, three jobs. vents.py repeats max_temp instead of reading it.
set -euo pipefail
mkdir -p greenhouse/jobs
cat > greenhouse/README.md <<'E'
# Greenhouse controller

Settings live in settings.json, each with the source it came from. The scripts in jobs/ do the work.
E
cat > greenhouse/settings.json <<'E'
{
  "max_temp": {"value": 28, "unit": "C", "source": "Grower's handbook"},
  "min_temp": {"value": 12, "unit": "C", "source": "Grower's handbook"},
  "soil_dry": {"value": 30, "unit": "%", "source": "Sensor data sheet"},
  "lamp_hours": {"value": 14, "unit": "h", "source": "Grower's handbook"}
}
E
cat > greenhouse/jobs/heat.py <<'E'
import json
S = json.load(open("settings.json"))
def run(temp): return temp < S["min_temp"]["value"]
E
cat > greenhouse/jobs/water.py <<'E'
import json
S = json.load(open("settings.json"))
def run(soil): return soil < S["soil_dry"]["value"]
E
cat > greenhouse/jobs/vents.py <<'E'
MAX_TEMP = 28
def run(temp): return temp > MAX_TEMP
E
