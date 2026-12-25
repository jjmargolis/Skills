# Skills

General-purpose Claude skills, one folder each, kept here as a portable, provider-independent backup. The repo holds skills only: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Install

Claude can read the skills straight from this repo, as a plugin marketplace.

- **Claude chat, web or desktop:** open [Customize > Plugins](https://claude.ai/customize/plugins), choose **Add > Add marketplace**, and enter `jjmargolis/Skills`. Add the `general-skills` plugin, then turn on **Sync automatically** for the marketplace to receive changes as they merge.
- **Claude Code:** run `claude plugin marketplace add jjmargolis/Skills`, then `claude plugin install general-skills@jjmargolis-skills`.

`general-skills` holds every skill below except voice-audit. That one is a separate plugin because it works best as a personal copy with your own examples.

## Skills

| Skill | Purpose |
|---|---|
| [architecture-diagram](architecture-diagram/) | Architecture and data-flow diagrams in Mermaid under strict layout rules |
| [bpmn](bpmn-skills/bpmn/) | Business process diagrams in full BPMN 2.0.2, with the spec distilled in [spec.md](bpmn-skills/bpmn/spec.md) |
| [bpmn-light](bpmn-skills/bpmn-light/) | Business process diagrams in the small BPMN subset anyone can read |
| [bpmn-mermaid](bpmn-skills/bpmn-mermaid/) | BPMN-style process sketches in Mermaid, for GitHub and Copilot |
| [breakdown](breakdown/) | HTML page that breaks a dense document into a click-to-expand tree of graded points and a table of key figures, each opening to the verbatim text |
| [carovision](carovision/) | Typeset documents as a classic trade-book PDF (Times, Bodoni Bold) |
| [landmark-models](landmark-models/) | Real places as small 3D models in code, at true size from mapped outlines and photos, with sources and guesses recorded; then fitted into a map or drawn as icons |
| [model-cutsheet](model-cutsheet/) | PDF of 3D models, each from two angles above a collage of reference photos, with what was checked and what is guessed |
| [obsidian-graph](obsidian-graph/) | Read-only HTML page of an Obsidian vault: touch force graph, filters, and a reader with links and backlinks |
| [one-pager](one-pager/) | One textbook-style page on any topic: a worked example, a set of questions, a comparison or a derivation |
| [pen-review-page](pen-review-page/) | Phone page for reviewing with a stylus: ink on any part, typed comments at a finger tap, self-made pinch zoom and pan, marks saved for Claude to read back |
| [political-spectrum-heatmap](political-spectrum-heatmap/) | Sourced chart of where voter guides agree and disagree on a ballot |
| [reading-packet](reading-packet/) | One PDF of excerpts from many sources, each sized to a time budget, with divider pages, source-page stamps and bookmarks |
| [relief-map](relief-map/) | 3D relief map of a real place for a web page: ground, coast, contour lines, roads and buildings from open data, with pins and a route that plays |
| [voice-audit](voice-audit/) | Table of Claude-sounding strings in app copy or docs, each with a plain rewrite for the user to accept, keep or reword before one PR applies them |
| [voronoi-treemap](voronoi-treemap/) | Circular Voronoi treemap of a 2- or 3-level dataset: a disc of cells sized by value, grouped by colour and rim arcs |
| [woodcut-ornaments](woodcut-ornaments/) | Drawings in a two-ink woodcut style written as math: exact lines and arcs in code, six independent takes on a cutsheet, buildings and places modelled as solids under one sun, then SVG, inline SVG or Android VectorDrawable |

`bpmn/spec.md` is distilled from the OMG BPMN 2.0.2 specification, available from [omg.org/spec/BPMN/2.0.2](https://www.omg.org/spec/BPMN/2.0.2/).

[drawings/woodshed](drawings/woodshed/) is a finished woodcut-ornaments example: a launcher icon and UI fleurons, from first cutsheet to shipped files.

Three takes on Munch's etching *The Kiss* (1895), drawn with woodcut-ornaments:

![Three woodcut takes on Munch's The Kiss: cross-contour hoops, line alone, echoed contours](images/kiss.png)

Packaged copies of carovision and one-pager, ready to upload to a Claude account, are in [dist/](dist/).

## Evals

[evals/](evals/) holds at least three test cases for every skill: a prompt a user would type and the checks its result must pass. `evals/run.sh one-pager` runs them with and without the skill and compares the scores. It needs Claude Code 2.1.269 or later, the tools the skill itself needs, and, on Linux, bubblewrap and socat. Runs are billed to your Claude account; the script stops starting runs at $5 of list-price cost unless `MAX_USD` is set.

| Option | Effect |
|---|---|
| `--runs 1` | One run per case and arm (the default is 3) |
| `--case draws-one-lighthouse-icon` | One case |
| `--tag quick` | Only the cases that check the skill stays out of unrelated requests |

The files a case starts from are made by its `setup.sh`. The sites a run may reach are listed in `evals/<skill>/domains.txt`.

## License

Licensed under [CC BY 4.0](LICENSE): use, adapt and share anything here, including commercially, with credit to Jacob Margolis and a link to this repo.
