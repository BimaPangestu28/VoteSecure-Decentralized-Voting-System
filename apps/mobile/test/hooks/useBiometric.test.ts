/**
 * useBiometric hook tests
 */

import { renderHook, act, waitFor } from "@testing-library/react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { useBiometric, getBiometricTypeName } from "@/hooks/useBiometric";

// Reset mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
});

describe("useBiometric", () => {
  describe("initialization", () => {
    it("should check biometric availability on mount", async () => {
      (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(true);
      (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValue(true);
      (LocalAuthentication.supportedAuthenticationTypesAsync as jest.Mock).mockResolvedValue([
        LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
      ]);

      const { result } = renderHook(() => useBiometric());

      await waitFor(() => {
        expect(result.current.isAvailable).toBe(true);
      });

      expect(LocalAuthentication.hasHardwareAsync).toHaveBeenCalled();
      expect(LocalAuthentication.isEnrolledAsync).toHaveBeenCalled();
    });

    it("should set isAvailable to false when no hardware", async () => {
      (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(false);

      const { result } = renderHook(() => useBiometric());

      await waitFor(() => {
        expect(result.current.isAvailable).toBe(false);
      });
    });

    it("should set isAvailable to false when not enrolled", async () => {
      (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(true);
      (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValue(false);

      const { result } = renderHook(() => useBiometric());

      await waitFor(() => {
        expect(result.current.isAvailable).toBe(false);
      });
    });
  });

  describe("authenticate", () => {
    it("should return true on successful authentication", async () => {
      (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(true);
      (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValue(true);
      (LocalAuthentication.supportedAuthenticationTypesAsync as jest.Mock).mockResolvedValue([1]);
      (LocalAuthentication.authenticateAsync as jest.Mock).mockResolvedValue({
        success: true,
      });

      const { result } = renderHook(() => useBiometric());

      await waitFor(() => {
        expect(result.current.isAvailable).toBe(true);
      });

      let authResult: boolean = false;
      await act(async () => {
        authResult = await result.current.authenticate("Confirm action");
      });

      expect(authResult).toBe(true);
      expect(LocalAuthentication.authenticateAsync).toHaveBeenCalledWith({
        promptMessage: "Confirm action",
        cancelLabel: "Cancel",
        disableDeviceFallback: false,
        fallbackLabel: "Use passcode",
      });
    });

    it("should return false on cancelled authentication", async () => {
      (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(true);
      (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValue(true);
      (LocalAuthentication.supportedAuthenticationTypesAsync as jest.Mock).mockResolvedValue([1]);
      (LocalAuthentication.authenticateAsync as jest.Mock).mockResolvedValue({
        success: false,
        error: "user_cancel",
      });

      const { result } = renderHook(() => useBiometric());

      await waitFor(() => {
        expect(result.current.isAvailable).toBe(true);
      });

      let authResult: boolean = false;
      await act(async () => {
        authResult = await result.current.authenticate("Confirm action");
      });

      expect(authResult).toBe(false);
      expect(result.current.error).toBe("Authentication cancelled");
    });

    it("should return false when biometric not available", async () => {
      (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(false);

      const { result } = renderHook(() => useBiometric());

      await waitFor(() => {
        expect(result.current.isAvailable).toBe(false);
      });

      let authResult: boolean = false;
      await act(async () => {
        authResult = await result.current.authenticate("Confirm action");
      });

      expect(authResult).toBe(false);
    });
  });
});

describe("getBiometricTypeName", () => {
  it("should return Face ID for facial recognition", () => {
    expect(
      getBiometricTypeName(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
    ).toBe("Face ID");
  });

  it("should return Fingerprint for fingerprint", () => {
    expect(
      getBiometricTypeName(LocalAuthentication.AuthenticationType.FINGERPRINT)
    ).toBe("Fingerprint");
  });

  it("should return Iris for iris", () => {
    expect(
      getBiometricTypeName(LocalAuthentication.AuthenticationType.IRIS)
    ).toBe("Iris");
  });

  it("should return Biometric for null", () => {
    expect(getBiometricTypeName(null)).toBe("Biometric");
  });
});
