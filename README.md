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
| Navigation | Links set on a curved sun-path. The pill is a live sky: it warms through the day, birds cross it, a farm clock under the logo ticks from sunrise to moonrise, and after the journal it turns to night with shooting stars. Hover a link and the sun hops toward it; click and it leaps there. On small screens the menu is a sunrise |
| Buttons | Labels roll letter by letter, a fill grows from the pointer, arrows swap, and a click scatters leaves |
| Hero | The barn photo is cut into furrow strips that sway in the "wind" and follow the cursor. Dawn breaks as the page opens and the sun climbs out from behind the barn. The sun is the farm's clock: drag it (or focus it and use the arrow keys) along its arc and the photo relights: a clear blue midday, golden hour, a rose sunset as it sinks behind the hills, then night with stars, a crescent moon, shooting stars, fireflies and lamps glowing in the barn door and windows. A chip under the sun shows the hour and what is happening on the farm then. Beams always fall on the barn, a lens flare follows the pointer, and the sun sinks as you scroll away |
| Harvest tag | A kraft tag hanging on a string over the hills, clear of the barn and silo. It twirls in 3D to show each crop of the week, swings when you brush past, and can be dragged and flicked to the next crop |
| Ribbons | Two crossing wavy text bands whose speed reacts to how fast you scroll |
| Fresh from the fields | A harvest dial you turn yourself: drag or throw it, use the arrows or keys, or let it turn on its own. The crop's months light up on the ring |
| Life on the farm | A round 3D pen. Each round-topped picket carries a slice of a farm photo, so eight photos wrap all the way round. Grab it and spin it, throw it, tap a bay, use the arrows, or let it turn by itself. A round name sign in front follows along |
| Meet your farmers | A portrait with a notepad note taped to it that says what the farmers are doing right now, by the visitor's own clock (picking at dawn, lunch under the mango tree, shutting in the hens at dusk). The task writes itself in by hand |
| Soil to table | A carrot that grows from seed to harvest as you scroll. Tap a step to jump to it |
| Weekly box | Pick a size; produce is tossed into a wooden crate |
| Farm visits | Tickets with a tear-off stub; tap it and the ticket gets stamped |
| For business | A delivery truck drives the road between restaurants, retailers and market traders |
| Healthy soil | An x-ray lens: move over the field to see the roots, fungi and worms beneath |
| Community | Reviews pegged on a twine line; brush past or tap a tag and it swings on its peg |
| Journal | Seed packets that each hold a photo postcard. Hover (tap on phones, or Tab with the keyboard) and the card is pulled out of the packet and laid in front, tilting toward your hand with a stamp and a handwritten caption. Each card speaks: the cow says moo, the greenhouse glass demists to tomatoes that are nearly ripe, and the seedling says hello to the sun |
| FAQ | Answers open as a root grows down beside them |
| Newsletter | A sprout grows from the button when you sign up |
| Footer | A night meadow: grass parts around the cursor and fireflies scatter |

## Files

```
index.html          markup, inline SVG icons
css/style.css       design tokens, every section, responsive and reduced-motion rules
js/core.js          shared helpers, smooth scroll, buttons, skip pill, reveals, preloader, basket
js/sections.js      one init function per section
js/meadow.js        footer canvas
js/main.js          boot order
vendor/             GSAP 3 (ScrollTrigger, MotionPath, Draggable, Inertia) and Lenis, kept locally
assets/img/         photos (Unsplash), WebP
```

Fonts (Fraunces, Instrument Sans, Caveat) load from Google Fonts. The site uses the normal
mouse pointer; links and buttons show the hand, and the dial shows a grab hand.

While a scene holds the page (the growing carrot), a "Skip ahead" pill appears at the bottom
right so nobody has to wait for an animation to finish.

## Before going live

- The newsletter form and "Add to basket" are front-end only. Connect them to your email
  service and shop.
- "EST. 1987", the stats (acres, partners, varieties), prices, reviews and journal entries
  are placeholder content. Edit them in `index.html`.
- Visitors who ask their system for reduced motion get a calm version of every section.
- The farmer portrait (`assets/img/farmer.webp`, photo by Richard Nyoni on Unsplash) can be
  swapped for a photo of one of your own farmers. Keep the same file name, a portrait crop
  works best.
