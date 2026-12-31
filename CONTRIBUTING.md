# Contributing

This repo is public. It holds general-purpose skills and the files they need to run, and nothing else.

## What belongs here

- A skill folder: `SKILL.md` plus the scripts, templates, fonts and reference files the skill uses. Code goes in its own file, so that it is copied and never retyped.
- Examples written for the skill itself, with invented or public-domain subjects.
- Example drawings made with woodcut-ornaments, in `drawings/` and `images/`, added only when the user picks one to keep.
- Test cases for a skill, in `evals/<skill>/`, with invented prompts. They stay outside the skill folder to keep the skill light.
- Repo files: README, license, this guide, and `.claude-plugin/marketplace.json`, which lists the skills for installation.

## What stays in its own project

- Work made with a skill: drawings, charts, documents, packets, audits and their source code.
- Any text, name, path, data or example taken from a project, private or public. Replace it with a generic example before it comes here.
- Personal details. Skills say "the user".

## Before opening a PR

1. Read every changed line for project names, project vocabulary, file paths from other repos, and people's names.
2. Rewrite each one as a generic example, or drop it.
3. Name in the PR body the source of any example that is not invented.
4. For a new, renamed or removed skill, update `.claude-plugin/marketplace.json` and the README table.
