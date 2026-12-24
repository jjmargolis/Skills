---
description: "A plain process with two roles: valid BPMN, lanes, only the simple palette."
tags: [bpmn-light]
max_turns: 100
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Make a process map with swimlanes for lending a library book. A member asks for a book. The librarian checks whether it is in. If it is, the librarian records the loan and hands it over. If it isn't, the stock clerk orders a copy from another branch and the member is told to wait. Save it as loan.bpmn and loan.png.
