import { z } from "zod";

// ============ Request Schemas ============

export const CreateWorkspaceBodySchema = z.object({
  name: z.string().min(1, "Workspace name is required").max(200),
  description: z.string().max(1000).optional(),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
});

export const UpdateWorkspaceBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).nullable().optional(),
  settings: z.record(z.unknown()).optional(),
});

export const WorkspaceIdParamSchema = z.object({
  workspaceId: z.coerce.number().int().positive(),
});

export const WorkspaceSlugParamSchema = z.object({
  slug: z.string().min(1),
});

export const OrgWorkspaceParamsSchema = z.object({
  orgId: z.coerce.number().int().positive(),
});

export const AddWorkspaceMemberBodySchema = z.object({
  userId: z.number().int().positive(),
  role: z.enum(["workspace_owner", "workspace_admin", "workspace_member"]).default("workspace_member"),
});

export const UpdateWorkspaceMemberBodySchema = z.object({
  role: z.enum(["workspace_owner", "workspace_admin", "workspace_member"]),
});

// ============ Response Schemas ============

export const WorkspaceResponseSchema = z.object({
  id: z.number(),
  uid: z.string().uuid(),
  orgId: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  slug: z.string(),
  isActive: z.boolean(),
  settings: z.record(z.unknown()),
  archivedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const WorkspaceMemberResponseSchema = z.object({
  id: z.number(),
  workspaceId: z.number(),
  userId: z.number(),
  role: z.string(),
  status: z.string(),
  user: z.object({
    id: z.number(),
    uid: z.string().uuid(),
    email: z.string().email(),
    firstName: z.string(),
    lastName: z.string(),
  }).optional(),
});

export const WorkspaceListResponseSchema = z.object({
  workspaces: z.array(WorkspaceResponseSchema),
  total: z.number(),
});

export const WorkspaceMembersListResponseSchema = z.object({
  members: z.array(WorkspaceMemberResponseSchema),
  total: z.number(),
});

// ============ Inferred Types ============

export type CreateWorkspaceBody = z.infer<typeof CreateWorkspaceBodySchema>;
export type UpdateWorkspaceBody = z.infer<typeof UpdateWorkspaceBodySchema>;
export type WorkspaceIdParam = z.infer<typeof WorkspaceIdParamSchema>;
export type WorkspaceSlugParam = z.infer<typeof WorkspaceSlugParamSchema>;
export type OrgWorkspaceParams = z.infer<typeof OrgWorkspaceParamsSchema>;
export type AddWorkspaceMemberBody = z.infer<typeof AddWorkspaceMemberBodySchema>;
export type UpdateWorkspaceMemberBody = z.infer<typeof UpdateWorkspaceMemberBodySchema>;

export type WorkspaceResponse = z.infer<typeof WorkspaceResponseSchema>;
export type WorkspaceMemberResponse = z.infer<typeof WorkspaceMemberResponseSchema>;
export type WorkspaceListResponse = z.infer<typeof WorkspaceListResponseSchema>;
export type WorkspaceMembersListResponse = z.infer<typeof WorkspaceMembersListResponseSchema>;
