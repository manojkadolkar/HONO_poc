import { boolean, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { dbtimestamps } from "./columns";
import { workspaceUsers } from "./workspace-users";
import { orgs } from "./orgs";

export const workspaces = pgTable("workspaces", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  orgId: integer().references(() => orgs.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }).notNull(),
  uid: uuid().notNull().defaultRandom(),
  name: text().notNull(),
  description: text(),
  slug: text().notNull().unique(),
  isActive: boolean().notNull().default(true),
  settings: jsonb().notNull().default({}),
  archivedAt: timestamp({ withTimezone: true }),
  ...dbtimestamps,
});

export const workspacesRelations = relations(workspaces, ({ many, one }) => ({
  org: one(orgs, {
    fields: [workspaces.orgId],
    references: [orgs.id],
  }),
  workspaceUsers: many(workspaceUsers),
}));
