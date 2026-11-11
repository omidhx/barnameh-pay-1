import type { PanelRole, Permission } from "./catalog";
import { ROLE_DEFAULT_PERMISSIONS } from "./catalog";

/**
 * Effective permissions = role defaults ∪ explicit grants.
 * The base role is the default map; explicit `user_permissions` rows extend it
 * (master spec 7 `user_permissions`: the table overrides the role).
 */
export function getEffectivePermissions(
  role: PanelRole,
  explicitGrants: readonly Permission[],
): Permission[] {
  const set = new Set<Permission>([...ROLE_DEFAULT_PERMISSIONS[role], ...explicitGrants]);
  return [...set];
}

export function hasPermission(effective: readonly Permission[], permission: Permission): boolean {
  return effective.includes(permission);
}
