---
description: "A deadline on a task: needs a timer on the boundary, not an extra gateway."
tags: [bpmn]
max_turns: 100
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

I need a full BPMN diagram of a hotel booking. A guest sends a request. We hold a room, then wait for the payment. If it has not arrived after 24 hours, we stop waiting and release the room. If it arrives, we confirm the booking to the guest. Save it as booking.bpmn and booking.png.
