---
description: "Undoing finished work: needs compensation."
tags: [bpmn]
max_turns: 100
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Draw this in full BPMN: a travel agent books a flight, then a hotel. If the hotel booking fails, the flight that was already booked has to be cancelled, and the customer is told that the trip is off. If both work, the customer gets an itinerary. Save it as trip.bpmn and trip.png.
