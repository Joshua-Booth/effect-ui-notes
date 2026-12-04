import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const notes = pgTable("notes", {
  id: text().primaryKey(),
  title: text().notNull(),
  body: text().notNull().default(""),
  tags: text().array().notNull().default([]),
  pinned: boolean().notNull().default(false),
  version: integer().notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
});

export type NoteRow = typeof notes.$inferSelect;

// Keyed by tag name, not by note, so a tag keeps its colour when it's
// deleted and put back.
export const tagColors = pgTable(
  "tag_colors",
  {
    name: text().primaryKey(),
    color: text(),
  },
  (table) => [
    check("tag_colors_color_hex", sql`${table.color} ~ '^#[0-9a-f]{6}$'`),
  ]
);
