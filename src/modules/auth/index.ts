// Panel auth module — public surface only (module boundaries enforced by
// dependency-cruiser: other modules import THIS file, never internals).
export { login, logout } from "./service";
export type { LoginSuccess, LoginFailure, LoginMeta } from "./service";
