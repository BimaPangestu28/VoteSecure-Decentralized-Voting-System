/**
 * Auth slice tests
 */

import authReducer, {
  setUser,
  clearAuth,
  setLoading,
  setError,
} from "@/store/authSlice";

describe("authSlice", () => {
  const initialState = {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
  };

  describe("reducers", () => {
    it("should return initial state", () => {
      expect(authReducer(undefined, { type: "unknown" })).toEqual(initialState);
    });

    it("should handle setUser", () => {
      const user = {
        id: "user-1",
        email: "test@example.com",
        identityVerified: true,
      };

      const state = authReducer(initialState, setUser(user));

      expect(state.user).toEqual(user);
      expect(state.isAuthenticated).toBe(true);
      expect(state.error).toBeNull();
    });

    it("should handle clearAuth", () => {
      const loggedInState = {
        user: { id: "user-1", email: "test@example.com", identityVerified: true },
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };

      const state = authReducer(loggedInState, clearAuth());

      expect(state.user).toBeNull();
      expect(state.isAuthenticated).toBe(false);
    });

    it("should handle setLoading", () => {
      const state = authReducer(initialState, setLoading(true));
      expect(state.isLoading).toBe(true);

      const state2 = authReducer(state, setLoading(false));
      expect(state2.isLoading).toBe(false);
    });

    it("should handle setError", () => {
      const errorMessage = "Login failed";
      const state = authReducer(initialState, setError(errorMessage));

      expect(state.error).toBe(errorMessage);
    });

    it("should clear error when setting user", () => {
      const stateWithError = {
        ...initialState,
        error: "Previous error",
      };

      const user = { id: "user-1", email: "test@example.com", identityVerified: false };
      const state = authReducer(stateWithError, setUser(user));

      expect(state.error).toBeNull();
    });
  });
});
