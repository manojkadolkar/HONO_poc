import { integer, pgTable, text, unique } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { users } from "./users";
import { dbtimestamps } from "./columns";
import { workspaces } from "./workspaces";

export type WorkspaceRole = "workspace_owner" | "workspace_admin" | "workspace_member";

export const workspaceUsers = pgTable(
  "workspace_users",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity(),
    workspaceId: integer().references(() => workspaces.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }).notNull(),
    userId: integer().references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }).notNull(),
    role: text().notNull().$type<WorkspaceRole>().default("workspace_member"),
    status: text().notNull().default("ACTIVE"),
    ...dbtimestamps,
  },
  t => [unique().on(t.workspaceId, t.userId)],
);

export const workspaceUsersRelations = relations(workspaceUsers, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceUsers.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [workspaceUsers.userId],
    references: [users.id],
  }),
}));
