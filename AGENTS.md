## Commits

- Commits use gitmoji with a lowercase imperative subject, checked by commitlint. Don't skip the hooks.
- Before the first commit in a fresh clone, install the hooks with `pnpm install`.
- Work on a short kebab-case feature branch, like `fix-copy-button-width`. Each commit on it gets a short body, one to three lines on what the step does and why.

## Merging

- There are no pull requests. When a branch is done and `pnpm check:all` passes, squash it into `master` with `git merge --squash <branch>`, then commit with one subject-only gitmoji commit for the whole change.
- Delete the branch after it's merged.
- Then push `master` with a plain `git push`, run on its own rather than chained to other commands. Never force it.
