import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and } from "drizzle-orm";
import { db } from "../../db";
import { orgs, orgUsers } from "../../db/schema/orgs";
import { users } from "../../db/schema/users";
import { authMiddleware, type AuthContext } from "../../middleware/auth";
import {
  CreateOrgBodySchema,
  UpdateOrgBodySchema,
  OrgIdParamSchema,
  AddOrgMemberBodySchema,
  type OrgResponse,
  type OrgListResponse,
  type OrgMemberResponse,
  type OrgMembersListResponse,
} from "../../schemas/org.schema";
import type { ErrorResponse } from "../../schemas/auth.schema";

const organizationRoutes = new Hono<{ Variables: AuthContext }>();

// Apply auth middleware to all org routes
organizationRoutes.use("*", authMiddleware);

/**
 * GET /organizations - List all organizations for the authenticated user
 */
organizationRoutes.get("/", async (c): Promise<Response> => {
  const user = c.get("user");

  const userOrgs = await db.query.orgUsers.findMany({
    where: eq(orgUsers.userId, user.id),
    with: {
      org: true,
    },
  });

  const organizations: OrgResponse[] = userOrgs
    .filter((ou) => ou.org)
    .map((ou) => ({
      id: ou.org.id,
      uid: ou.org.uid,
      name: ou.org.name,
      isActive: ou.org.isActive,
      subscriptionStatus: ou.org.subscriptionStatus,
      logoUrl: ou.org.logoUrl,
      createdAt: ou.org.createdAt.toISOString(),
      updatedAt: ou.org.updatedAt.toISOString(),
    }));

  const response: OrgListResponse = {
    organizations,
    total: organizations.length,
  };

  return c.json(response, 200);
});

/**
 * POST /organizations - Create a new organization
 */
organizationRoutes.post(
  "/",
  zValidator("json", CreateOrgBodySchema, (result, c): Response | void => {
    if (!result.success) {
      const response: ErrorResponse = {
        error: "Validation failed",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      };
      return c.json(response, 400);
    }
  }),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const body = c.req.valid("json");

    const result = await db.transaction(async (tx) => {
      // Create organization
      const [newOrg] = await tx
        .insert(orgs)
        .values({
          name: body.name,
          isActive: true,
          subscriptionStatus: "trialing",
        })
        .returning();

      if (!newOrg) {
        throw new Error("Failed to create organization");
      }

      // Add user as owner
      await tx.insert(orgUsers).values({
        orgId: newOrg.id,
        userId: user.id,
        role: "owner",
        isDefault: false,
        status: "ACTIVE",
      });

      return newOrg;
    });

    const response: OrgResponse = {
      id: result.id,
      uid: result.uid,
      name: result.name,
      isActive: result.isActive,
      subscriptionStatus: result.subscriptionStatus,
      logoUrl: result.logoUrl,
      createdAt: result.createdAt.toISOString(),
      updatedAt: result.updatedAt.toISOString(),
    };

    return c.json(response, 201);
  }
);

/**
 * GET /organizations/:orgId - Get a specific organization
 */
organizationRoutes.get(
  "/:orgId",
  zValidator("param", OrgIdParamSchema),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { orgId } = c.req.valid("param");

    // Check user has access to org
    const membership = await db.query.orgUsers.findFirst({
      where: and(eq(orgUsers.orgId, orgId), eq(orgUsers.userId, user.id)),
      with: {
        org: true,
      },
    });

    if (!membership?.org) {
      const response: ErrorResponse = { error: "Organization not found" };
      return c.json(response, 404);
    }

    const org = membership.org;
    const response: OrgResponse = {
      id: org.id,
      uid: org.uid,
      name: org.name,
      isActive: org.isActive,
      subscriptionStatus: org.subscriptionStatus,
      logoUrl: org.logoUrl,
      createdAt: org.createdAt.toISOString(),
      updatedAt: org.updatedAt.toISOString(),
    };

    return c.json(response, 200);
  }
);

/**
 * PATCH /organizations/:orgId - Update an organization
 */
organizationRoutes.patch(
  "/:orgId",
  zValidator("param", OrgIdParamSchema),
  zValidator("json", UpdateOrgBodySchema, (result, c): Response | void => {
    if (!result.success) {
      const response: ErrorResponse = {
        error: "Validation failed",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      };
      return c.json(response, 400);
    }
  }),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { orgId } = c.req.valid("param");
    const body = c.req.valid("json");

    // Check user has admin/owner access
    const membership = await db.query.orgUsers.findFirst({
      where: and(eq(orgUsers.orgId, orgId), eq(orgUsers.userId, user.id)),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Organization not found" };
      return c.json(response, 404);
    }

    if (membership.role !== "owner" && membership.role !== "admin") {
      const response: ErrorResponse = { error: "Insufficient permissions" };
      return c.json(response, 403);
    }

    const [updatedOrg] = await db
      .update(orgs)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(orgs.id, orgId))
      .returning();

    if (!updatedOrg) {
      const response: ErrorResponse = { error: "Failed to update organization" };
      return c.json(response, 500);
    }

    const response: OrgResponse = {
      id: updatedOrg.id,
      uid: updatedOrg.uid,
      name: updatedOrg.name,
      isActive: updatedOrg.isActive,
      subscriptionStatus: updatedOrg.subscriptionStatus,
      logoUrl: updatedOrg.logoUrl,
      createdAt: updatedOrg.createdAt.toISOString(),
      updatedAt: updatedOrg.updatedAt.toISOString(),
    };

    return c.json(response, 200);
  }
);

/**
 * GET /organizations/:orgId/members - List organization members
 */
organizationRoutes.get(
  "/:orgId/members",
  zValidator("param", OrgIdParamSchema),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { orgId } = c.req.valid("param");

    // Check user has access to org
    const membership = await db.query.orgUsers.findFirst({
      where: and(eq(orgUsers.orgId, orgId), eq(orgUsers.userId, user.id)),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Organization not found" };
      return c.json(response, 404);
    }

    const members = await db.query.orgUsers.findMany({
      where: eq(orgUsers.orgId, orgId),
      with: {
        user: true,
      },
    });

    const memberResponses: OrgMemberResponse[] = members.map((m) => ({
      orgId: m.orgId,
      userId: m.userId,
      role: m.role,
      status: m.status,
      isDefault: m.isDefault,
      user: m.user
        ? {
            id: m.user.id,
            uid: m.user.uid,
            email: m.user.email,
            firstName: m.user.firstName,
            lastName: m.user.lastName,
          }
        : undefined,
    }));

    const response: OrgMembersListResponse = {
      members: memberResponses,
      total: memberResponses.length,
    };

    return c.json(response, 200);
  }
);

/**
 * POST /organizations/:orgId/members - Add a member to organization
 */
organizationRoutes.post(
  "/:orgId/members",
  zValidator("param", OrgIdParamSchema),
  zValidator("json", AddOrgMemberBodySchema, (result, c): Response | void => {
    if (!result.success) {
      const response: ErrorResponse = {
        error: "Validation failed",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      };
      return c.json(response, 400);
    }
  }),
  async (c): Promise<Response> => {
    const currentUser = c.get("user");
    const { orgId } = c.req.valid("param");
    const body = c.req.valid("json");

    // Check current user has admin/owner access
    const membership = await db.query.orgUsers.findFirst({
      where: and(
        eq(orgUsers.orgId, orgId),
        eq(orgUsers.userId, currentUser.id)
      ),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Organization not found" };
      return c.json(response, 404);
    }

    if (membership.role !== "owner" && membership.role !== "admin") {
      const response: ErrorResponse = { error: "Insufficient permissions" };
      return c.json(response, 403);
    }

    // Check if user exists
    const targetUser = await db.query.users.findFirst({
      where: eq(users.id, body.userId),
    });

    if (!targetUser) {
      const response: ErrorResponse = { error: "User not found" };
      return c.json(response, 404);
    }

    // Check if already a member
    const existingMembership = await db.query.orgUsers.findFirst({
      where: and(eq(orgUsers.orgId, orgId), eq(orgUsers.userId, body.userId)),
    });

    if (existingMembership) {
      const response: ErrorResponse = { error: "User is already a member" };
      return c.json(response, 409);
    }

    await db.insert(orgUsers).values({
      orgId,
      userId: body.userId,
      role: body.role,
      isDefault: false,
      status: "ACTIVE",
    });

    const response: OrgMemberResponse = {
      orgId,
      userId: body.userId,
      role: body.role,
      status: "ACTIVE",
      isDefault: false,
      user: {
        id: targetUser.id,
        uid: targetUser.uid,
        email: targetUser.email,
        firstName: targetUser.firstName,
        lastName: targetUser.lastName,
      },
    };

    return c.json(response, 201);
  }
);

/**
 * DELETE /organizations/:orgId - Delete an organization
 */
organizationRoutes.delete(
  "/:orgId",
  zValidator("param", OrgIdParamSchema),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { orgId } = c.req.valid("param");

    // Check user is owner
    const membership = await db.query.orgUsers.findFirst({
      where: and(eq(orgUsers.orgId, orgId), eq(orgUsers.userId, user.id)),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Organization not found" };
      return c.json(response, 404);
    }

    if (membership.role !== "owner") {
      const response: ErrorResponse = { error: "Only owner can delete organization" };
      return c.json(response, 403);
    }

    await db.delete(orgs).where(eq(orgs.id, orgId));

    return c.json({ success: true, message: "Organization deleted" }, 200);
  }
);

export { organizationRoutes };
