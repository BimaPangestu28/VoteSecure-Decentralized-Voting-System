/**
 * API service for communicating with the VoteSecure backend
 */

import * as Storage from "@/utils/storage";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3452/api";
const REQUEST_TIMEOUT = 30000; // 30 seconds

/**
 * Fetch with timeout
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout: number = REQUEST_TIMEOUT
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

interface ApiResponse<T = unknown> {
  data: T;
  status: number;
}

interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async getHeaders(): Promise<HeadersInit> {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    const token = await Storage.getItemAsync("accessToken");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    return headers;
  }

  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    const data = await response.json();

    if (!response.ok) {
      const error = data as ApiError;

      // Handle token expiration
      if (response.status === 401 && error.code === "TOKEN_EXPIRED") {
        const refreshed = await this.refreshToken();
        if (refreshed) {
          // Retry the original request
          throw new Error("TOKEN_REFRESHED");
        }
      }

      throw { response: { data, status: response.status } };
    }

    return { data, status: response.status };
  }

  private async refreshToken(): Promise<boolean> {
    try {
      const refreshToken = await Storage.getItemAsync("refreshToken");
      if (!refreshToken) return false;

      const response = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) return false;

      const data = await response.json();
      await Storage.setItemAsync("accessToken", data.accessToken);
      await Storage.setItemAsync("refreshToken", data.refreshToken);

      // Dynamic import to avoid circular dependency
      const { store } = await import("@/store/store");
      const { setAccessToken } = await import("@/store/authSlice");
      store.dispatch(setAccessToken(data.accessToken));

      return true;
    } catch {
      return false;
    }
  }

  async get<T>(
    path: string,
    options?: { params?: Record<string, string>; headers?: HeadersInit }
  ): Promise<ApiResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined) {
          url.searchParams.append(key, value);
        }
      });
    }

    const headers = await this.getHeaders();
    const response = await fetchWithTimeout(url.toString(), {
      method: "GET",
      headers: { ...headers, ...options?.headers },
    });

    return this.handleResponse<T>(response);
  }

  async post<T>(
    path: string,
    body?: unknown,
    options?: { headers?: HeadersInit }
  ): Promise<ApiResponse<T>> {
    const headers = await this.getHeaders();
    const response = await fetchWithTimeout(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: { ...headers, ...options?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    return this.handleResponse<T>(response);
  }

  async put<T>(
    path: string,
    body?: unknown,
    options?: { headers?: HeadersInit }
  ): Promise<ApiResponse<T>> {
    const headers = await this.getHeaders();
    const response = await fetchWithTimeout(`${this.baseUrl}${path}`, {
      method: "PUT",
      headers: { ...headers, ...options?.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    return this.handleResponse<T>(response);
  }

  async delete<T>(
    path: string,
    options?: { headers?: HeadersInit }
  ): Promise<ApiResponse<T>> {
    const headers = await this.getHeaders();
    const response = await fetchWithTimeout(`${this.baseUrl}${path}`, {
      method: "DELETE",
      headers: { ...headers, ...options?.headers },
    });

    return this.handleResponse<T>(response);
  }
}

export const api = new ApiClient(API_BASE_URL);
