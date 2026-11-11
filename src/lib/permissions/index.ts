// Permissions barrel — public surface for other modules.
export { PERMISSIONS, ROLE_DEFAULT_PERMISSIONS } from "./catalog";
export type { Permission, PanelRole } from "./catalog";
export { getEffectivePermissions, hasPermission } from "./check";
