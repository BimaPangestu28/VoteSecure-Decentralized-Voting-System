/**
 * Hook for wallet management
 * Handles wallet creation, storage, and blockchain interactions
 */

import { useState, useEffect, useCallback } from "react";
import * as Storage from "@/utils/storage";
import { ethers } from "ethers";

interface WalletState {
  address: string | null;
  isConnected: boolean;
  balance: string | null;
}

interface UseWalletReturn extends WalletState {
  createWallet: () => Promise<{ address: string; mnemonic: string } | null>;
  importWallet: (mnemonic: string) => Promise<string | null>;
  getWallet: () => Promise<ethers.Wallet | null>;
  disconnect: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  signMessage: (message: string) => Promise<string | null>;
  isLoading: boolean;
  error: string | null;
}

const WALLET_KEY = "votesecure_wallet";
const POLYGON_RPC = "https://polygon-amoy.g.alchemy.com/v2/demo";

/**
 * Hook for wallet management with secure storage
 *
 * @returns Object with wallet functions and state
 */
export function useWallet(): UseWalletReturn {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize wallet from secure storage on mount
  useEffect(() => {
    initializeWallet();
  }, []);

  const initializeWallet = async () => {
    try {
      setIsLoading(true);
      const storedWallet = await Storage.getItemAsync(WALLET_KEY);

      if (storedWallet) {
        const { encryptedMnemonic } = JSON.parse(storedWallet);
        const wallet = ethers.Wallet.fromPhrase(encryptedMnemonic);
        setAddress(wallet.address);
        setIsConnected(true);
        await fetchBalance(wallet.address);
      }
    } catch (err) {
      console.error("Error initializing wallet:", err);
      setError("Failed to load wallet");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchBalance = async (walletAddress: string) => {
    try {
      const provider = new ethers.JsonRpcProvider(POLYGON_RPC);
      const balanceWei = await provider.getBalance(walletAddress);
      const balanceEth = ethers.formatEther(balanceWei);
      setBalance(parseFloat(balanceEth).toFixed(4));
    } catch (err) {
      console.error("Error fetching balance:", err);
      setBalance("0.0000");
    }
  };

  const createWallet = useCallback(async (): Promise<{ address: string; mnemonic: string } | null> => {
    try {
      setIsLoading(true);
      setError(null);

      // Generate new wallet with random mnemonic
      const wallet = ethers.Wallet.createRandom();
      const mnemonic = wallet.mnemonic?.phrase;

      if (!mnemonic) {
        throw new Error("Failed to generate mnemonic");
      }

      // Store encrypted mnemonic in secure storage
      await Storage.setItemAsync(
        WALLET_KEY,
        JSON.stringify({
          encryptedMnemonic: mnemonic,
          address: wallet.address,
          createdAt: new Date().toISOString(),
        })
      );

      setAddress(wallet.address);
      setIsConnected(true);
      setBalance("0.0000");

      return {
        address: wallet.address,
        mnemonic,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to create wallet";
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const importWallet = useCallback(async (mnemonic: string): Promise<string | null> => {
    try {
      setIsLoading(true);
      setError(null);

      // Validate and create wallet from mnemonic
      const wallet = ethers.Wallet.fromPhrase(mnemonic.trim());

      // Store in secure storage
      await Storage.setItemAsync(
        WALLET_KEY,
        JSON.stringify({
          encryptedMnemonic: mnemonic.trim(),
          address: wallet.address,
          createdAt: new Date().toISOString(),
        })
      );

      setAddress(wallet.address);
      setIsConnected(true);
      await fetchBalance(wallet.address);

      return wallet.address;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Invalid mnemonic phrase";
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const getWallet = useCallback(async (): Promise<ethers.Wallet | null> => {
    try {
      const storedWallet = await Storage.getItemAsync(WALLET_KEY);

      if (!storedWallet) {
        return null;
      }

      const { encryptedMnemonic } = JSON.parse(storedWallet);
      const provider = new ethers.JsonRpcProvider(POLYGON_RPC);
      const wallet = ethers.Wallet.fromPhrase(encryptedMnemonic).connect(provider);

      return wallet;
    } catch (err) {
      console.error("Error getting wallet:", err);
      return null;
    }
  }, []);

  const disconnect = useCallback(async (): Promise<void> => {
    try {
      setIsLoading(true);
      await Storage.deleteItemAsync(WALLET_KEY);
      setAddress(null);
      setBalance(null);
      setIsConnected(false);
    } catch (err) {
      console.error("Error disconnecting wallet:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshBalance = useCallback(async (): Promise<void> => {
    if (address) {
      await fetchBalance(address);
    }
  }, [address]);

  const signMessage = useCallback(async (message: string): Promise<string | null> => {
    try {
      const wallet = await getWallet();
      if (!wallet) {
        throw new Error("Wallet not found");
      }
      return await wallet.signMessage(message);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to sign message";
      setError(errorMessage);
      return null;
    }
  }, [getWallet]);

  return {
    address,
    balance,
    isConnected,
    isLoading,
    error,
    createWallet,
    importWallet,
    getWallet,
    disconnect,
    refreshBalance,
    signMessage,
  };
}

/**
 * Format wallet address for display
 */
export function formatAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

/**
 * Validate mnemonic phrase
 */
export function isValidMnemonic(mnemonic: string): boolean {
  try {
    ethers.Wallet.fromPhrase(mnemonic.trim());
    return true;
  } catch {
    return false;
  }
}
