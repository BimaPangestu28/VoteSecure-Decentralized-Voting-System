/**
 * Hook for biometric authentication
 * Uses expo-local-authentication for Face ID / Touch ID / Fingerprint
 */

import { useState, useEffect, useCallback } from "react";
import * as LocalAuthentication from "expo-local-authentication";

interface UseBiometricReturn {
  isAvailable: boolean;
  biometricType: LocalAuthentication.AuthenticationType | null;
  authenticate: (reason: string) => Promise<boolean>;
  isAuthenticating: boolean;
  error: string | null;
}

/**
 * Hook for biometric authentication (Face ID / Touch ID / Fingerprint)
 *
 * @returns Object with authentication function and state
 */
export function useBiometric(): UseBiometricReturn {
  const [isAvailable, setIsAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<LocalAuthentication.AuthenticationType | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkBiometricAvailability();
  }, []);

  const checkBiometricAvailability = async () => {
    try {
      // Check if hardware supports biometrics
      const compatible = await LocalAuthentication.hasHardwareAsync();
      if (!compatible) {
        setIsAvailable(false);
        return;
      }

      // Check if biometrics are enrolled
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!enrolled) {
        setIsAvailable(false);
        return;
      }

      // Get supported authentication types
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

      if (types.length > 0) {
        setIsAvailable(true);
        // Prioritize facial recognition over fingerprint
        if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
          setBiometricType(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
        } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
          setBiometricType(LocalAuthentication.AuthenticationType.FINGERPRINT);
        } else {
          setBiometricType(types[0]);
        }
      }
    } catch (err) {
      console.error("Error checking biometric availability:", err);
      setIsAvailable(false);
    }
  };

  const authenticate = useCallback(
    async (reason: string): Promise<boolean> => {
      if (!isAvailable) {
        return false;
      }

      setIsAuthenticating(true);
      setError(null);

      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: reason,
          cancelLabel: "Cancel",
          disableDeviceFallback: false, // Allow PIN/password fallback
          fallbackLabel: "Use passcode",
        });

        if (result.success) {
          return true;
        }

        // Handle different error cases
        if (result.error === "user_cancel") {
          setError("Authentication cancelled");
        } else if (result.error === "user_fallback") {
          // User chose to use passcode instead
          return true;
        } else if (result.error === "lockout") {
          setError("Too many attempts. Please try again later.");
        } else if (result.error === "not_enrolled") {
          setError("No biometrics enrolled on this device");
        } else {
          setError("Authentication failed");
        }

        return false;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Authentication error";
        setError(errorMessage);
        return false;
      } finally {
        setIsAuthenticating(false);
      }
    },
    [isAvailable]
  );

  return {
    isAvailable,
    biometricType,
    authenticate,
    isAuthenticating,
    error,
  };
}

/**
 * Get human-readable name for biometric type
 */
export function getBiometricTypeName(
  type: LocalAuthentication.AuthenticationType | null
): string {
  switch (type) {
    case LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION:
      return "Face ID";
    case LocalAuthentication.AuthenticationType.FINGERPRINT:
      return "Fingerprint";
    case LocalAuthentication.AuthenticationType.IRIS:
      return "Iris";
    default:
      return "Biometric";
  }
}
