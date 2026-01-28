import { z } from "zod";

// ============ Request Schemas ============

export const CreateOrgBodySchema = z.object({
  name: z.string().min(1, "Organization name is required").max(200),
});

export const UpdateOrgBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  logoUrl: z.string().url().nullable().optional(),
});

export const OrgIdParamSchema = z.object({
  orgId: z.coerce.number().int().positive(),
});

export const AddOrgMemberBodySchema = z.object({
  userId: z.number().int().positive(),
  role: z.enum(["owner", "admin", "member"]).default("member"),
});

export const UpdateOrgMemberBodySchema = z.object({
  role: z.enum(["owner", "admin", "member"]),
});

// ============ Response Schemas ============

export const OrgResponseSchema = z.object({
  id: z.number(),
  uid: z.string().uuid(),
  name: z.string(),
  isActive: z.boolean(),
  subscriptionStatus: z.string(),
  logoUrl: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const OrgMemberResponseSchema = z.object({
  orgId: z.number(),
  userId: z.number(),
  role: z.string(),
  status: z.string(),
  isDefault: z.boolean(),
  user: z.object({
    id: z.number(),
    uid: z.string().uuid(),
    email: z.string().email(),
    firstName: z.string(),
    lastName: z.string(),
  }).optional(),
});

export const OrgListResponseSchema = z.object({
  organizations: z.array(OrgResponseSchema),
  total: z.number(),
});

export const OrgMembersListResponseSchema = z.object({
  members: z.array(OrgMemberResponseSchema),
  total: z.number(),
});

// ============ Inferred Types ============

export type CreateOrgBody = z.infer<typeof CreateOrgBodySchema>;
export type UpdateOrgBody = z.infer<typeof UpdateOrgBodySchema>;
export type OrgIdParam = z.infer<typeof OrgIdParamSchema>;
export type AddOrgMemberBody = z.infer<typeof AddOrgMemberBodySchema>;
export type UpdateOrgMemberBody = z.infer<typeof UpdateOrgMemberBodySchema>;

export type OrgResponse = z.infer<typeof OrgResponseSchema>;
export type OrgMemberResponse = z.infer<typeof OrgMemberResponseSchema>;
export type OrgListResponse = z.infer<typeof OrgListResponseSchema>;
export type OrgMembersListResponse = z.infer<typeof OrgMembersListResponseSchema>;
