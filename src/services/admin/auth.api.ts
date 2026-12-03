// ============================================================
// ADMIN AUTH SERVICE, LIVE (NestJS /admin/auth)
//
// Operators sign in with their normal platform credentials; the backend
// only lets SUPER_ADMIN / ADMIN accounts through and returns their profile
// plus the permission slugs the API will enforce. The access token is kept in
// memory by the shared auth storage (the refresh token is an httpOnly cookie),
// so every API call the console makes is authenticated as that operator and
// the API client's silent token refresh keeps working.
//
// No impersonation: the backend has no account switching, so those parts of
// the interface report "unavailable".
// ============================================================

import { apiClient, type ApiError } from "@/lib/api-client";
import { clearAuthTokens, setAccessToken } from "@/lib/auth-storage";
import type { AdminProfile, AdminRole } from "@/types/admin";
import type {
  AdminAuthFailure,
  AdminAuthService,
  AdminLoginStepResult,
  AdminMfaSetupResult,
  AdminMfaVerifyResult,
} from "./auth.service";

interface BackendOperator {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  /** The campus a Campus Admin is limited to. */
  campusId?: string | null;
  title: string;
  avatar: string;
  lastLoginAt: string | null;
  permissions: string[];
}

interface LoginStepResponse {
  mfa: { enrolled: boolean; challengeToken: string };
}

interface MfaSetupResponse {
  secret: string;
  otpauthUrl: string;
}

interface VerifyResponse {
  admin: BackendOperator;
  // The refresh token is an httpOnly cookie; the body only carries the access token.
  tokens: { accessToken: string };
  /** Only on the very first successful code. */
  backupCodes?: string[];
}

function toProfile(op: BackendOperator): AdminProfile {
  return {
    id: op.id,
    name: op.name,
    email: op.email,
    role: op.role,
    campusId: op.campusId ?? null, // null for SUPER_ADMIN / ADMIN: platform-wide
    avatar: op.avatar,
    title: op.title,
    lastLoginAt: op.lastLoginAt ?? "",
    permissions: op.permissions,
  };
}

function failure(error: ApiError | null): AdminAuthFailure {
  if (error?.status === 401) {
    return { success: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password." };
  }
  if (error?.status === 403) {
    return {
      success: false,
      code: "FORBIDDEN",
      message: "This account doesn't have operator access.",
    };
  }
  return {
    success: false,
    code: "INVALID_CREDENTIALS",
    message: error?.message || "Unable to reach the auth service. Please try again.",
  };
}

const UNREACHABLE: AdminAuthFailure = {
  success: false,
  code: "INVALID_CREDENTIALS",
  message: "Can't reach the server. Check that the API is running and try again.",
};

/** POST that turns "fetch itself failed" (API down, wrong URL, CORS) into a failure value. */
async function post<T>(
  path: string,
  body: Record<string, unknown>
): Promise<{ data: T | null; error: ApiError | null } | { unreachable: AdminAuthFailure }> {
  try {
    return await apiClient.post<Record<string, unknown>, T>(path, body);
  } catch {
    return { unreachable: UNREACHABLE };
  }
}

/** Failures of the set-up and code calls, where 401 means a wrong code or an expired step 1. */
function codeFailure(error: ApiError | null): AdminAuthFailure {
  const text = error?.message ?? "";
  if (error?.status === 401) {
    return /expired|start again/i.test(text)
      ? {
          success: false,
          code: "CHALLENGE_EXPIRED",
          message: "That sign-in timed out. Enter your password again.",
        }
      : {
          success: false,
          code: "INVALID_CODE",
          message: "That code didn't work. Check your authenticator app and try again.",
        };
  }
  if (error?.status === 429) {
    return {
      success: false,
      code: "LOCKED",
      message: text || "Too many wrong codes. Try again in a few minutes.",
    };
  }
  if (error?.status === 409) {
    // Show the server's own explanation: it differs between "already set up"
    // (set-up call) and "your set-up can't be read on the server" (code call).
    return {
      success: false,
      code: "FORBIDDEN",
      message: text || "Two-factor sign-in is already set up for this account.",
    };
  }
  return failure(error);
}

export function createApiAdminAuthService(): AdminAuthService {
  return {
    async login({ email, password }): Promise<AdminLoginStepResult> {
      // Never carry a previous (possibly non-operator) session into a login.
      clearAuthTokens();
      const response = await post<LoginStepResponse>("/admin/auth/login", {
        email,
        password,
      });
      if ("unreachable" in response) return response.unreachable;
      const { data, error } = response;
      if (error || !data?.mfa?.challengeToken) return failure(error);
      return {
        success: true,
        challengeToken: data.mfa.challengeToken,
        enrolled: data.mfa.enrolled,
      };
    },

    async startMfaSetup(challengeToken): Promise<AdminMfaSetupResult> {
      const response = await post<MfaSetupResponse>("/admin/auth/mfa/setup", {
        challengeToken,
      });
      if ("unreachable" in response) return response.unreachable;
      const { data, error } = response;
      if (error || !data?.secret) return codeFailure(error);
      return { success: true, secret: data.secret, otpauthUrl: data.otpauthUrl };
    },

    async verifyMfa({ challengeToken, code }): Promise<AdminMfaVerifyResult> {
      const response = await post<VerifyResponse>("/admin/auth/mfa/verify", {
        challengeToken,
        code: code.trim(),
      });
      if ("unreachable" in response) return response.unreachable;
      const { data, error } = response;
      if (error || !data?.admin || !data.tokens) return codeFailure(error);

      setAccessToken(data.tokens.accessToken);
      return {
        success: true,
        admin: toProfile(data.admin),
        token: data.tokens.accessToken,
        ...(data.backupCodes?.length ? { backupCodes: data.backupCodes } : {}),
      };
    },

    // The token argument is the console's marker; the API client sends the
    // stored access token itself (and refreshes it when it expires).
    async getCurrentSession() {
      const { data, error } = await apiClient.get<{ admin: BackendOperator }>("/admin/auth/session");
      if (error) {
        // Only a definite "no valid session" answer ends the session. A network
        // failure, throttle (429) or server error says nothing about it, so
        // throw and let the caller keep the sign-in for the next attempt.
        if (error.status === 401 || error.status === 403) return null;
        throw error;
      }
      if (!data?.admin) return null;
      return { admin: toProfile(data.admin) };
    },

    async logout() {
      try {
        // Revokes the session behind the httpOnly refresh cookie and clears it.
        await apiClient.post<Record<string, unknown>, unknown>("/auth/logout", {});
      } catch {
        // Revoking server-side is best effort; the operator is signed out locally regardless.
      } finally {
        clearAuthTokens();
      }
      return { success: true };
    },

    async switchAccount() {
      return {
        success: false,
        code: "FORBIDDEN",
        message: "Switching operator accounts isn't available.",
      };
    },

    async listActiveAdmins() {
      return [];
    },

    getDemoCredentials() {
      return [];
    },
  };
}
