import { boolean, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { dbtimestamps } from "./columns";
import { users } from "./users";
import { workspaces } from "./workspaces";

export type OrgRole = "owner" | "admin" | "member";
export type SubscriptionStatus = "trialing" | "active" | "canceled" | "past_due" | "incomplete";

export const orgs = pgTable("orgs", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  uid: uuid().notNull().defaultRandom(),
  name: text().notNull(),
  isActive: boolean().notNull().default(true),
  stripeCustomerId: text().unique(),
  stripeSubscriptionId: text().unique(),
  subscriptionStatus: text().notNull().default("trialing").$type<SubscriptionStatus>(),
  subscriptionEnd: timestamp({ withTimezone: true }),
  logoUrl: text(),
  ...dbtimestamps,
});

export const orgUsers = pgTable("org_users", {
  orgId: integer().notNull().references(() => orgs.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  userId: integer().notNull().references(() => users.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }),
  status: text().notNull().default("ACTIVE"),
  isDefault: boolean().notNull().default(false),
  role: text().notNull().$type<OrgRole>().default("member"),
  ...dbtimestamps,
}, t => [
  unique().on(t.orgId, t.userId),
]);

export const orgRelations = relations(orgs, ({ many }) => ({
  orgUsers: many(orgUsers),
  workspaces: many(workspaces),
}));

export const orgUsersRelations = relations(orgUsers, ({ one }) => ({
  org: one(orgs, {
    fields: [orgUsers.orgId],
    references: [orgs.id],
  }),
  user: one(users, {
    fields: [orgUsers.userId],
    references: [users.id],
  }),
}));
