---
description: "A small system with one manual step: every edge labeled, straight lines, a legend."
tags: [architecture-diagram]
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Draw me an architecture diagram of our shop. A React web app calls a FastAPI service over HTTPS with JSON. The service reads and writes a Postgres database. Every night a Python job reads the database and writes a CSV report to object storage. Once a week a manager uploads a price list to the service by hand. Save it as shop.mmd and shop.png.
