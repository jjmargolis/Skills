---
description: "A process in chat: one Mermaid block with the BPMN stand-in shapes."
tags: [bpmn-mermaid]
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Sketch our expense approval process in Mermaid so that I can paste it into a README. An employee submits a claim. If it is under $100, it is paid at once. Otherwise the manager reviews it, and either approves it, so it is paid, or sends it back. Reply with the code block and one line about it.
