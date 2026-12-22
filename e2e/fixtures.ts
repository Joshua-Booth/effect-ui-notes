import {
  type APIRequestContext,
  test as base,
  type Page,
} from "@playwright/test";

interface Seed {
  readonly title: string;
  readonly body?: string;
  readonly tags?: ReadonlyArray<string>;
  readonly pinned?: boolean;
}

export interface Seeded {
  readonly id: string;
  readonly title: string;
}

const seed = async (
  request: APIRequestContext,
  note: Seed
): Promise<Seeded> => {
  const response = await request.post("/api/notes", {
    data: { title: note.title, tags: note.tags ?? [] },
  });
  const created: { id: string; version: number } = await response.json();
  if (note.body !== undefined) {
    await request.put(`/api/notes/${created.id}`, {
      data: {
        title: note.title,
        body: note.body,
        tags: note.tags ?? [],
        version: created.version,
      },
    });
  }
  if (note.pinned === true) {
    await request.put(`/api/notes/${created.id}/pinned`, {
      data: { pinned: true },
    });
  }
  return { id: created.id, title: note.title };
};

// Every test shares one server and one database, and they run at once, so
// each test names what it makes with its own `unique` and looks only at that.
export const test = base.extend<{
  readonly unique: string;
  readonly seed: (note: Seed) => Promise<Seeded>;
}>({
  unique: async ({}, use) => use(crypto.randomUUID().slice(0, 8)),
  seed: async ({ request }, use) => use((note) => seed(request, note)),
});

export const status = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

export const noteLink = (page: Page, note: Seeded) =>
  page.getByRole("link", { name: new RegExp(`^${note.title} `) });

export const allNotesLink = (page: Page) =>
  page
    .getByRole("navigation", { name: "Notes by tag" })
    .getByRole("link", { name: "All notes" });

export { expect } from "@playwright/test";
