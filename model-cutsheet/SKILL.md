---
name: model-cutsheet
description: Make a photo cutsheet of 3D models, showing each model from two camera angles with a collage of reference photos of the real thing under it, plus what was checked and what is guessed. Use when asked for a cutsheet of models, to compare a model with photos or references, or to show how close a set of models is to reality. For several takes on one drawing, use woodcut-ornaments.
---

# Model cutsheet

One page pairs two views of a model with photos of the real thing, so that anyone can judge the likeness in seconds. Making the sheet is also the best check a model gets: the two pictures side by side show every mistake.

Needs Node 18 or later and Playwright's Chromium. The views can come from any 3D tool.

## 1. Collect the references

- Use the pictures the user gave first. Then search open collections such as Wikimedia Commons, and read each picture's licence and author from its own page.
- Open every picture and confirm it shows this subject. Names repeat across cities, and a search result can carry the wrong caption.
- Pick three to six that differ: the whole front, a side or corner, a view from above, one or two details. A model counts as compared only with two photos from different sides, because one photo leaves the depth, the back and the setbacks to guesswork. List a model with one photo as half checked. Keep the photos in the project, with a `credits.json` listing file, author, licence, page address and year taken. Buildings gain floors, lose signs and change cladding, so a mismatch may be a change of date.
- A picture with no stated licence (a screenshot, a search result, a hotel's own photo) is **reference only**. It may appear on a private sheet. It stays out of repos, apps and published pages, and nothing is traced from it.
- Where a site refuses requests or asks for slower ones, follow its rules and tell the user which models are waiting for photos.

## 2. Take two cuts

| Cut | Camera |
|---|---|
| From above | The angle the model will be seen from in use, usually 30 to 40 degrees above level |
| From the photo's place | Same side, height and distance as the most useful photo, eye level for a street photo |

To find the photo's place, mark five or more points that appear in both, such as roof corners and window lines, spread across the picture and in depth. Then solve for the camera that puts the model's points on the photo's. Judge the model only after the horizon and the neighbours line up.

The second cut does the work: matching the camera turns "looks about right" into a comparison. Use one background and one light for the whole sheet, so that any difference the eye finds is in the model, and frame the subject to fill the picture.

With a model from landmark-models:

```bash
node cuts.mjs clock-tower.js cuts --street yaw=40,away=45
```

## 3. Compare, fix, and take the cuts again

Go through the pair in this order, largest error first:

1. **Handedness.** Is the tower on the same side as in the photo? A mirrored front looks right until it is beside the photo.
2. **Massing.** Proportions of the main blocks, and what stands taller than what.
3. **Facing.** Which street the front looks at, judged from what stands behind it in the photo.
4. **Counts.** Floors, bays, arches, columns, steps.
5. **Colour.** Compare under similar light; a sunset photo misleads.
6. **Surroundings that define the place.** Trees, stairs, railings, awnings.

Fix what you find without asking, take new cuts, and compare again until the remaining differences are ones the photos cannot settle. Show the user the best version alone, and keep earlier versions out of the sheet.

## 4. Build the sheet

```json
{
  "title": "Market square: 2 models",
  "models": [
    {
      "name": "Market hall and clock tower",
      "checked": "arches, corner strips, copper cap",
      "guessed": "the tower's height, the back wall",
      "cuts": [
        { "src": "cuts/clock-tower-above.jpg", "caption": "Model, from above" },
        { "src": "cuts/clock-tower-street.jpg", "caption": "Model, from where the first photo was taken" }
      ],
      "photos": [
        { "src": "photos/front.jpg", "credit": "A. Person", "licence": "CC BY 4.0" },
        { "src": "photos/corner.jpg", "credit": "Screenshot from the user" }
      ]
    }
  ]
}
```

```bash
node cutsheet.mjs sheet.json out
```

It writes `cutsheet.pdf` and one JPEG a page, two models to a page, sized to fill a phone. Photos are laid out whole, in the order given, as large as the space allows. The tool requires `guessed` for every model and `checked` for every model with photos, prints credits, and gives a model without photos a "No photo yet" box.

- **checked** names the parts that match the photos. **guessed** names what no photo or source settles, in words the user can act on ("the back wall", "the colour of the dome").
- Put models with photos first. A model with no photo still gets its two cuts.

## 5. Look, then show

Open every page image before sending. Check that each photo sits under its own model, the cuts show the current version, and the notes are true of the pictures above them. Send the PDF with one line: how many models, how many were compared with photos, and the weakest guess. If the tool prints `private`, say that the sheet is for the user's eyes and keep it unpublished. When the user wants to share it, build a second sheet with the openly licensed photos and the cuts only.
