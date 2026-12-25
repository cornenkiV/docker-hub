import { z } from 'zod';

export const ROLES = ['SUPERADMIN', 'ADMIN', 'USER'] as const;
export const BADGES = ['NONE', 'VERIFIED_PUBLISHER', 'SPONSORED_OSS'] as const;
export const VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const;

export const roleSchema = z.enum(ROLES);
export const badgeSchema = z.enum(BADGES);
export const visibilitySchema = z.enum(VISIBILITIES);

export type Role = z.infer<typeof roleSchema>;
export type Badge = z.infer<typeof badgeSchema>;
export type Visibility = z.infer<typeof visibilitySchema>;
