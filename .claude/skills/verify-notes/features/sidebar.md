# Hide the sidebar

Above 720px wide, the button `Sidebar` at the left of the header, or ⌘\\ (Ctrl+\\ off a Mac), hides the column of tags, and the list or the note moves to the middle at the same width. Pressing it again brings the column back. The app remembers the choice, so a reload keeps the sidebar as it was, with no animation on load. Below 720px the tags are a row above the content, which stays whatever was chosen, and the button isn't shown.

## Sub-features

- `sidebar-toggle` is a button named `Sidebar` with `aria-expanded` and `aria-controls="sidebar"`, on the list and note pages but not on the not-found page. Its tooltip reads `Sidebar` and then the shortcut, `⌘\\` in a muted colour, and it has `aria-keyshortcuts="Meta+\\"` (`Control+\\` off a Mac).
- `sidebar-hide` shrinks the column to nothing over 250ms while the tags fade, then hides them from screen readers and the Tab key. The content keeps its 752px width and sits in the middle. With reduced motion it happens at once.
- `sidebar-shortcut` toggles the sidebar from anywhere, even while typing in a note, without typing a backslash. Focus inside the sidebar when it hides moves to the button. The not-found page ignores it.
- `sidebar-remember` keeps the choice in `localStorage` under `notes:sidebar-open`, and a reload starts in that state.
- `sidebar-narrow` keeps the row of tags under 720px even while the sidebar is hidden, with no button.

## How to get to it (user POV)

- Press the panel icon left of `Notes` in the header.
- Reload the page after hiding the sidebar.
- Make the window narrower than 720px.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. The window is 1280px wide unless a step sets `--viewport`.

- **Hide.** Run `V browser open / --run <id>`. `V browser snapshot --run <id>` writes `snapshot.aria.yml`, where the button reads `button "Sidebar" [expanded]`. Run `V browser click --role button --name "Sidebar" --run <id>` and `V browser expect-gone --role navigation --name "Notes by tag" --run <id>`. A new snapshot reads `button "Sidebar"`, with no `[expanded]`. Screenshot `sidebar/hidden.png`: the list is centred, 264px from each edge at 1280px.
- **Remember.** Run `V browser open / --run <id>` again, which reloads. The snapshot still reads `button "Sidebar"` with no `[expanded]`, and has no navigation `Notes by tag`.
- **Shortcut.** Open a note, click `--role textbox --name "Note"`, then `V browser press --key "ControlOrMeta+Backslash" --run <id>`. `V browser expect-gone --role navigation --name "Notes by tag" --run <id>`. The note keeps focus and its text gains no backslash. Press it again to show the sidebar.
- **Narrow.** Run `V browser emulate --viewport 390x844 --run <id>`, `V browser open / --run <id>`, and `V browser expect --role link --name "shopping, 1 note" --run <id>`. `V browser expect-gone --role button --name "Sidebar" --run <id>`. Run `V browser emulate --viewport none --run <id>`.
- **Show.** Click `--role button --name "Sidebar"` again and `V browser expect --role navigation --name "Notes by tag" --text "All notes" --run <id>`. That also resets `localStorage` for the next recipe.

## Gotchas

- The run's browser keeps `localStorage` between recipes. Show the sidebar again before moving on, or later recipes start with it hidden and can't find `Notes by tag`.
- A snapshot or role query can't see the animation. To check it, sample `getComputedStyle(grid).gridTemplateColumns` and the aside's `opacity` on each animation frame after the click, as `pin-fill` does for the pin.
