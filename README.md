# FIELD — a farm website that follows the sun

A static, single-page site for a family farm. The whole page is one day: the sun in the
navigation rises over "Fresh produce", crosses the sky as you scroll, sets at the journal and
turns into a moon above the night-meadow footer.

## Open it

No build step. Either double-click `index.html`, or serve the folder with any static server,
for example `npx serve .` or `python3 -m http.server`, and open the printed address.

## What's inside

| Section | Idea |
| --- | --- |
| Preloader | A seed drops, roots and a stem draw, leaves open, then the soil splits to reveal the page |
| Navigation | Links set on a curved sun-path; the sun tracks the section you're in and becomes a moon at night. On small screens the menu is a sunrise |
| Hero | The barn photo is cut into furrow strips that sway in the "wind" and follow the cursor |
| Ribbons | Two crossing wavy text bands whose speed reacts to how fast you scroll |
| Fresh from the fields | A harvest-clock almanac: the season wheel turns as you scroll, and each crop's months light up |
| Life on the farm | A sideways walk led by a hen that leaves footprints between the photos |
| Soil to table | A carrot that grows from seed to harvest as you scroll through the three steps |
| Weekly box | Pick a size; produce is tossed into a wooden crate |
| Farm visits | Tickets with a tear-off stub; tap it and the ticket gets stamped |
| For business | A delivery truck drives the road between restaurants, retailers and market traders |
| Healthy soil | An x-ray lens: move over the field to see the roots, fungi and worms beneath |
| Community | Reviews pegged on a twine line; brush past or tap a tag and it swings on its peg |
| Journal | Seed packets that open and slide their photo out |
| FAQ | Answers open as a root grows down beside them |
| Newsletter | A sprout grows from the button when you sign up |
| Footer | A night meadow: grass parts around the cursor and fireflies scatter |

## Files

```
index.html          markup, inline SVG icons
css/style.css       design tokens, every section, responsive and reduced-motion rules
js/core.js          shared helpers, smooth scroll, cursor, reveals, preloader, basket
js/sections.js      one init function per section
js/meadow.js        footer canvas
js/main.js          boot order
vendor/             GSAP 3 (ScrollTrigger, MotionPath) and Lenis, kept locally
assets/img/         photos (Unsplash), WebP
```

Fonts (Fraunces, Instrument Sans, Caveat) load from Google Fonts.

## Before going live

- The newsletter form and "Add to basket" are front-end only. Connect them to your email
  service and shop.
- "EST. 1987", the stats (acres, partners, varieties), prices, reviews and journal entries
  are placeholder content. Edit them in `index.html`.
- Visitors who ask their system for reduced motion get a calm version of every section.
