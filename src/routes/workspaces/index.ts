import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and } from "drizzle-orm";
import { db } from "../../db";
import { workspaces } from "../../db/schema/workspaces";
import { workspaceUsers } from "../../db/schema/workspace-users";
import { orgUsers } from "../../db/schema/orgs";
import { users } from "../../db/schema/users";
import { authMiddleware, type AuthContext } from "../../middleware/auth";
import {
  CreateWorkspaceBodySchema,
  UpdateWorkspaceBodySchema,
  WorkspaceIdParamSchema,
  OrgWorkspaceParamsSchema,
  AddWorkspaceMemberBodySchema,
  type WorkspaceResponse,
  type WorkspaceListResponse,
  type WorkspaceMemberResponse,
  type WorkspaceMembersListResponse,
} from "../../schemas/workspace.schema";
import type { ErrorResponse } from "../../schemas/auth.schema";

const workspaceRoutes = new Hono<{ Variables: AuthContext }>();

// Apply auth middleware to all workspace routes
workspaceRoutes.use("*", authMiddleware);

/**
 * GET /workspaces - List all workspaces for the authenticated user
 */
workspaceRoutes.get("/", async (c): Promise<Response> => {
  const user = c.get("user");

  const userWorkspaces = await db.query.workspaceUsers.findMany({
    where: eq(workspaceUsers.userId, user.id),
    with: {
      workspace: true,
    },
  });

  const workspaceList: WorkspaceResponse[] = userWorkspaces
    .filter((wu) => wu.workspace)
    .map((wu) => ({
      id: wu.workspace.id,
      uid: wu.workspace.uid,
      orgId: wu.workspace.orgId,
      name: wu.workspace.name,
      description: wu.workspace.description,
      slug: wu.workspace.slug,
      isActive: wu.workspace.isActive,
      settings: wu.workspace.settings as Record<string, unknown>,
      archivedAt: wu.workspace.archivedAt?.toISOString() ?? null,
      createdAt: wu.workspace.createdAt.toISOString(),
      updatedAt: wu.workspace.updatedAt.toISOString(),
    }));

  const response: WorkspaceListResponse = {
    workspaces: workspaceList,
    total: workspaceList.length,
  };

  return c.json(response, 200);
});

/**
 * GET /workspaces/org/:orgId - List workspaces for an organization
 */
workspaceRoutes.get(
  "/org/:orgId",
  zValidator("param", OrgWorkspaceParamsSchema),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { orgId } = c.req.valid("param");

    // Check user has access to org
    const orgMembership = await db.query.orgUsers.findFirst({
      where: and(eq(orgUsers.orgId, orgId), eq(orgUsers.userId, user.id)),
    });

    if (!orgMembership) {
      const response: ErrorResponse = { error: "Organization not found" };
      return c.json(response, 404);
    }

    const orgWorkspaces = await db.query.workspaces.findMany({
      where: eq(workspaces.orgId, orgId),
    });

    const workspaceList: WorkspaceResponse[] = orgWorkspaces.map((ws) => ({
      id: ws.id,
      uid: ws.uid,
      orgId: ws.orgId,
      name: ws.name,
      description: ws.description,
      slug: ws.slug,
      isActive: ws.isActive,
      settings: ws.settings as Record<string, unknown>,
      archivedAt: ws.archivedAt?.toISOString() ?? null,
      createdAt: ws.createdAt.toISOString(),
      updatedAt: ws.updatedAt.toISOString(),
    }));

    const response: WorkspaceListResponse = {
      workspaces: workspaceList,
      total: workspaceList.length,
    };

    return c.json(response, 200);
  }
);

/**
 * POST /workspaces/org/:orgId - Create a workspace in an organization
 */
workspaceRoutes.post(
  "/org/:orgId",
  zValidator("param", OrgWorkspaceParamsSchema),
  zValidator("json", CreateWorkspaceBodySchema, (result, c): Response | void => {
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

    // Check user has admin/owner access to org
    const orgMembership = await db.query.orgUsers.findFirst({
      where: and(eq(orgUsers.orgId, orgId), eq(orgUsers.userId, user.id)),
    });

    if (!orgMembership) {
      const response: ErrorResponse = { error: "Organization not found" };
      return c.json(response, 404);
    }

    if (orgMembership.role !== "owner" && orgMembership.role !== "admin") {
      const response: ErrorResponse = { error: "Insufficient permissions" };
      return c.json(response, 403);
    }

    // Check slug uniqueness
    const existingWorkspace = await db.query.workspaces.findFirst({
      where: eq(workspaces.slug, body.slug),
    });

    if (existingWorkspace) {
      const response: ErrorResponse = { error: "Workspace slug already exists" };
      return c.json(response, 409);
    }

    const result = await db.transaction(async (tx) => {
      // Create workspace
      const [newWorkspace] = await tx
        .insert(workspaces)
        .values({
          orgId,
          name: body.name,
          description: body.description,
          slug: body.slug,
          isActive: true,
          settings: {},
        })
        .returning();

      if (!newWorkspace) {
        throw new Error("Failed to create workspace");
      }

      // Add user as workspace owner
      await tx.insert(workspaceUsers).values({
        workspaceId: newWorkspace.id,
        userId: user.id,
        role: "workspace_owner",
        status: "ACTIVE",
      });

      return newWorkspace;
    });

    const response: WorkspaceResponse = {
      id: result.id,
      uid: result.uid,
      orgId: result.orgId,
      name: result.name,
      description: result.description,
      slug: result.slug,
      isActive: result.isActive,
      settings: result.settings as Record<string, unknown>,
      archivedAt: result.archivedAt?.toISOString() ?? null,
      createdAt: result.createdAt.toISOString(),
      updatedAt: result.updatedAt.toISOString(),
    };

    return c.json(response, 201);
  }
);

/**
 * GET /workspaces/:workspaceId - Get a specific workspace
 */
workspaceRoutes.get(
  "/:workspaceId",
  zValidator("param", WorkspaceIdParamSchema),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { workspaceId } = c.req.valid("param");

    // Check user has access to workspace
    const membership = await db.query.workspaceUsers.findFirst({
      where: and(
        eq(workspaceUsers.workspaceId, workspaceId),
        eq(workspaceUsers.userId, user.id)
      ),
      with: {
        workspace: true,
      },
    });

    if (!membership?.workspace) {
      const response: ErrorResponse = { error: "Workspace not found" };
      return c.json(response, 404);
    }

    const ws = membership.workspace;
    const response: WorkspaceResponse = {
      id: ws.id,
      uid: ws.uid,
      orgId: ws.orgId,
      name: ws.name,
      description: ws.description,
      slug: ws.slug,
      isActive: ws.isActive,
      settings: ws.settings as Record<string, unknown>,
      archivedAt: ws.archivedAt?.toISOString() ?? null,
      createdAt: ws.createdAt.toISOString(),
      updatedAt: ws.updatedAt.toISOString(),
    };

    return c.json(response, 200);
  }
);

/**
 * PATCH /workspaces/:workspaceId - Update a workspace
 */
workspaceRoutes.patch(
  "/:workspaceId",
  zValidator("param", WorkspaceIdParamSchema),
  zValidator("json", UpdateWorkspaceBodySchema, (result, c): Response | void => {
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
    const { workspaceId } = c.req.valid("param");
    const body = c.req.valid("json");

    // Check user has admin/owner access
    const membership = await db.query.workspaceUsers.findFirst({
      where: and(
        eq(workspaceUsers.workspaceId, workspaceId),
        eq(workspaceUsers.userId, user.id)
      ),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Workspace not found" };
      return c.json(response, 404);
    }

    if (
      membership.role !== "workspace_owner" &&
      membership.role !== "workspace_admin"
    ) {
      const response: ErrorResponse = { error: "Insufficient permissions" };
      return c.json(response, 403);
    }

    const [updatedWorkspace] = await db
      .update(workspaces)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(workspaces.id, workspaceId))
      .returning();

    if (!updatedWorkspace) {
      const response: ErrorResponse = { error: "Failed to update workspace" };
      return c.json(response, 500);
    }

    const response: WorkspaceResponse = {
      id: updatedWorkspace.id,
      uid: updatedWorkspace.uid,
      orgId: updatedWorkspace.orgId,
      name: updatedWorkspace.name,
      description: updatedWorkspace.description,
      slug: updatedWorkspace.slug,
      isActive: updatedWorkspace.isActive,
      settings: updatedWorkspace.settings as Record<string, unknown>,
      archivedAt: updatedWorkspace.archivedAt?.toISOString() ?? null,
      createdAt: updatedWorkspace.createdAt.toISOString(),
      updatedAt: updatedWorkspace.updatedAt.toISOString(),
    };

    return c.json(response, 200);
  }
);

/**
 * GET /workspaces/:workspaceId/members - List workspace members
 */
workspaceRoutes.get(
  "/:workspaceId/members",
  zValidator("param", WorkspaceIdParamSchema),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { workspaceId } = c.req.valid("param");

    // Check user has access to workspace
    const membership = await db.query.workspaceUsers.findFirst({
      where: and(
        eq(workspaceUsers.workspaceId, workspaceId),
        eq(workspaceUsers.userId, user.id)
      ),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Workspace not found" };
      return c.json(response, 404);
    }

    const members = await db.query.workspaceUsers.findMany({
      where: eq(workspaceUsers.workspaceId, workspaceId),
      with: {
        user: true,
      },
    });

    const memberResponses: WorkspaceMemberResponse[] = members.map((m) => ({
      id: m.id,
      workspaceId: m.workspaceId,
      userId: m.userId,
      role: m.role,
      status: m.status,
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

    const response: WorkspaceMembersListResponse = {
      members: memberResponses,
      total: memberResponses.length,
    };

    return c.json(response, 200);
  }
);

/**
 * POST /workspaces/:workspaceId/members - Add a member to workspace
 */
workspaceRoutes.post(
  "/:workspaceId/members",
  zValidator("param", WorkspaceIdParamSchema),
  zValidator("json", AddWorkspaceMemberBodySchema, (result, c): Response | void => {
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
    const { workspaceId } = c.req.valid("param");
    const body = c.req.valid("json");

    // Check current user has admin/owner access
    const membership = await db.query.workspaceUsers.findFirst({
      where: and(
        eq(workspaceUsers.workspaceId, workspaceId),
        eq(workspaceUsers.userId, currentUser.id)
      ),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Workspace not found" };
      return c.json(response, 404);
    }

    if (
      membership.role !== "workspace_owner" &&
      membership.role !== "workspace_admin"
    ) {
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
    const existingMembership = await db.query.workspaceUsers.findFirst({
      where: and(
        eq(workspaceUsers.workspaceId, workspaceId),
        eq(workspaceUsers.userId, body.userId)
      ),
    });

    if (existingMembership) {
      const response: ErrorResponse = { error: "User is already a member" };
      return c.json(response, 409);
    }

    const [newMember] = await db
      .insert(workspaceUsers)
      .values({
        workspaceId,
        userId: body.userId,
        role: body.role,
        status: "ACTIVE",
      })
      .returning();

    if (!newMember) {
      const response: ErrorResponse = { error: "Failed to add member" };
      return c.json(response, 500);
    }

    const response: WorkspaceMemberResponse = {
      id: newMember.id,
      workspaceId: newMember.workspaceId,
      userId: newMember.userId,
      role: newMember.role,
      status: newMember.status,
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
 * DELETE /workspaces/:workspaceId - Delete a workspace
 */
workspaceRoutes.delete(
  "/:workspaceId",
  zValidator("param", WorkspaceIdParamSchema),
  async (c): Promise<Response> => {
    const user = c.get("user");
    const { workspaceId } = c.req.valid("param");

    // Check user is workspace owner
    const membership = await db.query.workspaceUsers.findFirst({
      where: and(
        eq(workspaceUsers.workspaceId, workspaceId),
        eq(workspaceUsers.userId, user.id)
      ),
    });

    if (!membership) {
      const response: ErrorResponse = { error: "Workspace not found" };
      return c.json(response, 404);
    }

    if (membership.role !== "workspace_owner") {
      const response: ErrorResponse = {
        error: "Only workspace owner can delete workspace",
      };
      return c.json(response, 403);
    }

    await db.delete(workspaces).where(eq(workspaces.id, workspaceId));

    return c.json({ success: true, message: "Workspace deleted" }, 200);
  }
);

export { workspaceRoutes };
