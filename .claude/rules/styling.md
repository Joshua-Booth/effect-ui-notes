---
paths:
  - "src/**/ui/**/*.ts"
  - "src/app/root/*.ts"
  - "src/**/*.css"
---

# Styling

StyleX only. The one hand-written stylesheet is `src/shared/ui/base.css`. Import tokens from `#shared/tokens.stylex`, as StyleX only resolves an import path that ends in `.stylex`.

## Controls

- Anything that responds to the pointer takes `states.layer` from `#shared/ui` for hover and press: a see-through tint on `background-image`, above the control's own `background-color`. That's how a filled control, the current tag or a button on a hovered row still shows hover, so give a control its fill with `backgroundColor` and never a `:hover` background of its own.
- A row that holds its own buttons takes `states.hover`, with no pressed tint, because pressing a button also makes every element around it `:active`. `states.held` keeps the pressed tint on a trigger whose menu is open, and `states.iconText` darkens a muted icon on hover.
- Hover only applies under `@media (hover: hover)`, so a tap doesn't leave it on. 32px icon-only buttons use `iconButton`. Text links change colour and underline instead, and menu items and suggestions use the kit's highlight (`popover.highlighted`).
- Use the wrappers in `#shared/ui` (`button`, `TextField`, `TextAreaField`, `link`, `SidebarLayout`) and `sx(...)` to pass StyleX styles to `.class(...)`. To put a button beside an input, pass it as `TextField`'s `action`. `labelHidden` keeps a field's label for screen readers only, for a field already named by its fieldset's legend.
- `sx(...)` only passes class names, so it throws on dynamic StyleX styles (function styles). Give each size its own static style instead.
- Style state through the kit's data attributes and the Model. Never read the DOM.

## Waiting and refusing

- For anything that waits on the network, use `Loading` with `Skeleton` shapes shaped like the content, and `pendingButton` for a button whose action is running. `Loading` hides its shapes from screen readers, announces its label, and only appears after 200ms.
- `pendingButton` keeps its label in place but invisible, so the button keeps its width and name, and centres a `Spinner` over it. It marks itself `aria-busy` and `aria-disabled` rather than `disabled`, because Chromium moves focus off a button that turns disabled. So its `update` must ignore a press while the action runs. Pass `unavailable` for a button that can't act yet, like Save with nothing to save, for the same reason.
- Text heights come from the `lineHeight` tokens, and skeleton bones (`skeleton.textSm` and friends) match them, so nothing jumps when content arrives. A skeleton has to match the real layout's gaps and borders too. Measure its shapes against the loaded elements at the same width.
- When a submit is refused because of what the user typed, count it in the Model, pass the count to `shake` from `#shared/ui` (or `refusals` on `TextField`), and move focus to the field. Server failures don't shake. The shake is off under reduced motion, so check it with the verify skill, which runs with full motion.

## Colour, borders and icons

- Anything that paints the page background uses `page.root` from `#shared/ui`, so text and background always come from the same theme.
- In forced-colours mode the browser replaces author colours. Anything shown only by its background, like a skeleton bone, needs a system colour such as `GrayText` there.
- Give a box its border widths side by side (`borderTopWidth`, `borderInlineStartWidth`, …), not `borderWidth: 0` plus overrides, as StyleX orders shorthands and longhands its own way. Children that paint a background or a focus ring inside a rounded box take `borderRadius: "inherit"`.
- A `visuallyHidden` span is absolutely positioned, so it escapes a scroll container that isn't positioned and widens the page. Give a scroll container `position: relative`.
- Icons come from Lucide: `icon(h, Pin)` from `#shared/ui`, with `import { Pin } from "lucide"`. An icon that switches between outline and filled, like the pin, keeps `fill` at `currentColor` and fades `fillOpacity` with a transition, so a second quick click turns the fade around. Icons that only start an action don't animate: the press scale is their feedback.

## Layout and motion

- The tag sidebar hides from the toggle in the header, above 720px. The `App` puts `data-sidebar="closed"` on `<main>`, and `SidebarLayout` reacts with `stylex.when.ancestor(...)`, so the pages never hear about it. A `when.ancestor` condition outranks a media query at the same level, so `SidebarLayout` is written mobile first, with the hiding inside `@media (min-width: 721px)`.
- Route changes run in a view transition (`.viewTransition(["navigate"])`). The header and sidebar have their own `viewTransitionName`, so they stay put while the content cross-fades. Browsers skip it under reduced motion.
- Pinning from the list asks for a view transition of type `reorder`, and `base.css` names each card (`data-reorders`) only while one runs, as a name lifts an element out of the page's cross-fade. A failed pin can't animate back: the runtime drops a Command's optimistic patch in a render before the result reaches `update`.
