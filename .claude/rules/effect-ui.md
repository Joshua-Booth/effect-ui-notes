---
paths:
  - "src/**/ui/**/*.ts"
  - "src/**/api/**/*.ts"
  - "src/app/**/*.ts"
---

# Effect UI components

- I/O goes through a `Command.Service` in the slice's `api/` or a `Query.Service` in `shared/api/queries/`. Each component file builds `XNoDeps` and exports `X = XNoDeps.pipe(Component.provide(...))` with its own Command and Query layers. Those need `Notes`, which `app/entrypoint/browser.ts` provides once as `Notes.layerHttp`.
- Map typed errors with `Match.valueTags` or `SaveProblem.match`, never with a catch-all, so a new error in the contract fails to compile until each view handles it.
- A query that fails after it has succeeded keeps the old value in `previousSuccess`. Keep showing it, with a notice and a retry, instead of replacing the view. `AsyncResult.value` already falls back to it.
- A query served from the cache when a component mounts again arrives first as a settled `Success`, even when it's stale, and only then refetches. "Not waiting" doesn't mean fresh. The note editor takes a newer copy through a Subscription keyed on `props.note.version`, and `takesNewer` only lets it replace the draft when nothing would be lost.
- `h.queries` exists only on the view helper a Def passes to `view`, not on `Html.H<M>`. Pass a query result into a helper as a parameter.
- `Command.afterRefetch` holds a Command's success until every query it invalidated has reloaded, but the queries land one by one before that. While it runs, show the state the user asked for from the Model, not `!props.x`.
- `mode: "queue"` orders a Command's runs within one component instance, grouped by its `group` args. `SetPinned` queues per note id, so a note's pins must come from one place: the list page, or the note page's `PinButton`.
- A parent's Commands run before its children re-render with new props. The note page sets `deleting` and navigates in one update, so the editor's `Router.blocked` hold can still catch that navigation. `leaveStep` lets a note being deleted go.

## Keys, moves and focus

- Component keys must be unique across the whole view of the component that renders them, not just among siblings. Two `PinButton`s keyed `"pin"` in different list items crash the view.
- An element, with the components and focus inside it, survives a move only between keyed siblings of the same parent (Effect UI uses `moveBefore()`). Moved to another parent, it's rebuilt and focus is lost. That's why the notes index is one list, with the group headings inside the first item of each group.
- A page keyed by its path alone keeps its last query result when only the search changes. The App keys `NotesIndexPage` by its tag as well. After a route change it moves focus to `main`, like the skip link.
- To move focus when a component mounts, send a message from a keyed Subscription (`Subscription.make("mounted", props.tag, ...)`) and run `HtmlCommand.focus` in `update`. A focus Command from `init` runs after the first commit, and in Storybook `fromCase` mounts into a detached `div`, so the element isn't in the document yet. `DeleteTagPrompt` does this.

## Deletes and toasts

- A component's run is interrupted when it unmounts, so a page can't run a delete it then leaves, and a row can't run one that removes it. Deletes run in the `App`: the pages emit `RequestedDelete` or `RequestedDeleteTag` and leave or move focus at once, and the `App` runs the Command and its toast. The `App` passes the deletes still running to `NotesIndexPage` as `deleting`, which leaves them out of the list, as a Command's optimistic patch only reaches query entries already loaded when it's issued.
- Post a toast with the `ShowToast` Command from `#shared/ui`. `$.send(ToastProvider, ...)` adds the provider's requirement to the sender's type, and it rises through every parent, so a page that renders the sender stops compiling. Only a component drawn inside the provider's closure, like the Undo buttons, sends to it directly.
- The kit's toast actions send their messages to the component whose closure draws them, so a toast can't carry an Undo handler. The toast's `id` carries what Undo needs (`deleted-note:<id>`, `deleted-tag:<json>`), and the `ToastHost` picks the Undo component from it.

## Tooltips, menus and names

- Every icon-only button gets a tooltip from `withTip` in `#shared/ui`, and nothing else does. The kit's `Tooltip` leaves `open` to the component that draws it, so each one needs a Model field, like `tip`. `tipGroup` around neighbours shows the next one at once.
- A kit `Menu` numbers its triggers by how often its `trigger` part runs in its own render. Drawn from inside a `Tooltip`'s `view`, the menu loses its anchor once it opens. Draw the `Menu` inside the `Tooltip` instead, as `tipped` does for `ActionMenu`.
- Use `aria-label` only when the visible text is part of it, or voice-control users can't say what they see. To add words for screen readers, put them in a `visuallyHidden` span and `aria-hidden` the visible parts.
- Two buttons on one page need different names. The sidebar's retry says "Load tags again", not "Try again".
