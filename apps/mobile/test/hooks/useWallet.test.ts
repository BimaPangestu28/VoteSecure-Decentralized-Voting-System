/**
 * useWallet hook tests
 */

import { renderHook, act, waitFor } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { formatAddress, isValidMnemonic } from "@/hooks/useWallet";

// Reset mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
});

describe("formatAddress", () => {
  it("should format address with default chars", () => {
    const address = "0x1234567890abcdef1234567890abcdef12345678";
    const formatted = formatAddress(address);
    expect(formatted).toBe("0x1234...5678");
  });

  it("should format address with custom chars", () => {
    const address = "0x1234567890abcdef1234567890abcdef12345678";
    const formatted = formatAddress(address, 6);
    expect(formatted).toBe("0x123456...345678");
  });

  it("should handle short addresses", () => {
    const address = "0x1234";
    const formatted = formatAddress(address, 2);
    expect(formatted).toBe("0x12...34");
  });
});

describe("isValidMnemonic", () => {
  it("should validate correct 12-word mnemonic", () => {
    const validMnemonic =
      "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
    expect(isValidMnemonic(validMnemonic)).toBe(true);
  });

  it("should reject invalid mnemonic", () => {
    expect(isValidMnemonic("invalid mnemonic phrase")).toBe(false);
    expect(isValidMnemonic("")).toBe(false);
    expect(isValidMnemonic("one two three")).toBe(false);
  });

  it("should handle mnemonic with extra whitespace", () => {
    const mnemonic =
      "  abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about  ";
    expect(isValidMnemonic(mnemonic)).toBe(true);
  });
});

describe("useWallet storage operations", () => {
  it("should call SecureStore.getItemAsync on initialization", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);

    // Import dynamically to avoid circular dependency issues
    const { useWallet } = await import("@/hooks/useWallet");
    const { result } = renderHook(() => useWallet());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(SecureStore.getItemAsync).toHaveBeenCalledWith("votesecure_wallet");
  });

  it("should return null address when no wallet stored", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);

    const { useWallet } = await import("@/hooks/useWallet");
    const { result } = renderHook(() => useWallet());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.address).toBeNull();
    expect(result.current.isConnected).toBe(false);
  });
});
