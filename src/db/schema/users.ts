import { boolean, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { dbtimestamps } from "./columns";
import { workspaceUsers } from "./workspace-users";
import { orgs, orgUsers } from "./orgs";

export type AuthCredentialsProvider = "credentials" | "google" | "github";
export type UserTokenType = "password_reset" | "email_verification";

export const users = pgTable("users", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  uid: uuid().notNull().defaultRandom(),
  firstName: text().notNull(),
  lastName: text().notNull(),
  email: text().notNull().unique(),
  isEmailVerified: boolean().notNull().default(false),
  isActive: boolean().notNull().default(true),
  ...dbtimestamps,
});

export const userAccounts = pgTable("user_accounts", {
  id: integer().primaryKey().generatedByDefaultAsIdentity(),
  userId: integer().references(() => users.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }).notNull(),
  provider: text().notNull().$type<AuthCredentialsProvider>().default("credentials"),
  password: text(),
  ...dbtimestamps,
});

export const userTokens = pgTable("usertokens", {
  id: text().primaryKey(),
  userId: integer().references(() => users.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }).notNull(),
  type: text().notNull().$type<UserTokenType>(),
  expiresAt: timestamp().notNull(),
  ...dbtimestamps,
});

export const userInvitations = pgTable("user_invitations", {
  id: text().primaryKey(),
  orgId: integer().references(() => orgs.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }).notNull(),
  role: text().notNull().default("member"),
  email: text().notNull(),
  invitedBy: integer().references(() => users.id, {
    onDelete: "cascade",
    onUpdate: "cascade",
  }).notNull(),
  invitedAt: timestamp().notNull().defaultNow(),
  acceptedAt: timestamp(),
  expiresAt: timestamp().notNull(),
  ...dbtimestamps,
}, t => [
  unique().on(t.orgId, t.email),
]);

export const userRelations = relations(users, ({ many }) => ({
  accounts: many(userAccounts),
  orgUsers: many(orgUsers),
  tokens: many(userTokens),
  workspaceUsers: many(workspaceUsers),
  sentInvitations: many(userInvitations),
}));

export const userInvitationsRelations = relations(userInvitations, ({ one }) => ({
  invitedBy: one(users, {
    fields: [userInvitations.invitedBy],
    references: [users.id],
  }),
}));

export const userTokenRelations = relations(userTokens, ({ one }) => ({
  user: one(users, {
    fields: [userTokens.userId],
    references: [users.id],
  }),
}));

export const userAccountsRelations = relations(userAccounts, ({ one }) => ({
  user: one(users, {
    fields: [userAccounts.userId],
    references: [users.id],
  }),
}));
