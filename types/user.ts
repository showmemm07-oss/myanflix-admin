import type { Permission } from "@/lib/permissions";
import type { AppLevel } from "@/types/level";

export type UserRole = "SUPER_ADMIN" | "ADMIN" | "USER" | "CONTENT_UPLOADER";

/**
 * CLOSED (H-16): the owner deleted their own account. It is terminal — the
 * backend refuses every staff change to it (see `isClosedAccountError`).
 */
export type UserStatus = "ACTIVE" | "SUSPENDED" | "BANNED" | "CLOSED";

/** A customer who forgot their withdrawal code, asked for a new one and still waits. */
export interface WithdrawalCodeRequest {
  id: string;
  /** How to reach them, as the customer typed it. Nobody checked it. */
  contact: string | null;
  createdAt: string;
  user: {
    id: string;
    username: string;
    displayName: string | null;
    phone: string | null;
    email: string | null;
  };
}

/** What staff may know about a customer's withdrawal code — never the code itself. */
export interface WithdrawalCodeStatus {
  hasCode: boolean;
  setAt: string | null;
  /** End of the 15-minute lock after 5 wrong tries; null when not locked. */
  lockedUntil: string | null;
  /** Staff removed the code then, and the customer has not made a new one yet. */
  removedByStaffAt: string | null;
  request: Pick<WithdrawalCodeRequest, "id" | "createdAt" | "contact"> | null;
}

export interface AppUser {
  id: string;
  /**
   * The resolved label to render — `userLabel()` output, i.e. the display name
   * the user set, falling back to `username`. Never render `username` in its
   * place; never render it raw where this exists.
   */
  name: string;
  /** The raw login identity, kept verbatim so staff can still see who an account is. */
  username: string;
  /** The name the user chose for themselves; null until they set one. */
  displayName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  balance: number;
  totalDeposited: number;
  totalSpent: number;
  isSubscribed: boolean;
  subscriptionExpiresAt: string | null;
  joinDate: string;
  /**
   * Resolved membership level, or null when no enabled threshold qualifies.
   * ADDITIVE and list-only: the backend populates it on GET /users (batched
   * alongside the wallet summaries); GET /users/:id does not carry it — the
   * profile page reads GET /users/:id/level instead.
   */
  level?: AppLevel | null;
}

/**
 * The signed-in caller. Extends the plain profile with the RBAC state only
 * `GET /users/me` returns — the effective permission set every `can()` call
 * in the admin resolves against, plus the assigned role's display name.
 */
export interface AuthenticatedProfile extends AppUser {
  permissions: Permission[];
  /** `AppRole.name`, e.g. "Super Admin" or a custom role's own name. */
  roleName: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  USER: "User",
  CONTENT_UPLOADER: "Content Uploader",
};
