# How to smell

An interactive pocket guide to fragrance. Three sample vials decoded note by note, a tappable scent map, how a perfume changes over time, a wall of 25 popular bottles decoded by family and notes, how the nose and brain detect smell, a history timeline, a myth-or-fact game, a find-your-family quiz and a glossary. Every chapter has a Simple and a Detailed reading level, and a text-size control (Regular, Large, Largest).

## How it is built

Plain static files. No build step and no dependencies.

- `index.html`: layout and styles
- `data.js`: every word and fact on the page, at two reading levels (`s` simple, `d` extra detail)
- `app.js`: behaviour
- `icons.js`: the icon sprite

Fonts load from Google Fonts. Scores, quiz answers and the chosen reading level and text size stay in the visitor's own browser (localStorage). Nothing is sent anywhere.

The bottle wall lives in `data.js` as `bottles`. Each entry names its map slice, its notes (`"Label>noteId"` links a note to its card) and the page its facts were checked against. It was last checked in December 2026; sales ranks and survey results go out of date, so re-check them before trusting them later.

Text sizes are in `rem`, so the text-size control only changes the root font size. `app.js` sets `data-fit` on `<html>` when large text meets a narrow screen, and the side-by-side layouts stack.

## Run it

Open `index.html`, or serve the folder with `python3 -m http.server`.

## Credits

Most icons are from [Tabler Icons](https://tabler.io/icons) (MIT). Sources for the science and history are listed at the bottom of the page.
