---
description: "A request that mixes two levels of detail: each level gets its own diagram."
tags: [architecture-diagram]
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Architecture diagram, please: a photo backup service. The phone app sends photos to an API, the API puts a job on a queue, a worker takes the job and writes to storage. Also show what is inside the worker: a fetcher, a resizer and a writer. Save the Mermaid source as .mmd files, with a PNG of each diagram.
