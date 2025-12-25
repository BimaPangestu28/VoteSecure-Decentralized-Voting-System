/**
 * Election state slice
 */

import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { api } from "@/services/api";
import type { Election, Candidate, ElectionStatus } from "@votesecure/shared";

interface ElectionState {
  elections: Election[];
  currentElection: Election | null;
  isLoading: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const initialState: ElectionState = {
  elections: [],
  currentElection: null,
  isLoading: false,
  error: null,
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
};

// Async thunks
export const fetchElections = createAsyncThunk(
  "election/fetchAll",
  async (
    params: { page?: number; limit?: number; status?: string } = {},
    { rejectWithValue }
  ) => {
    try {
      const response = await api.get("/elections", { params });
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } };
      return rejectWithValue(
        err.response?.data?.error || "Failed to fetch elections"
      );
    }
  }
);

export const fetchElectionById = createAsyncThunk(
  "election/fetchById",
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/elections/${id}`);
      return response.data.election;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } };
      return rejectWithValue(
        err.response?.data?.error || "Failed to fetch election"
      );
    }
  }
);

export const registerForElection = createAsyncThunk(
  "election/register",
  async (
    { electionId, identityCommitment }: { electionId: string; identityCommitment: string },
    { rejectWithValue }
  ) => {
    try {
      const response = await api.post(`/voter/register/${electionId}`, {
        identityCommitment,
      });
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } };
      return rejectWithValue(
        err.response?.data?.error || "Failed to register for election"
      );
    }
  }
);

// Slice
const electionSlice = createSlice({
  name: "election",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearCurrentElection: (state) => {
      state.currentElection = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch elections
      .addCase(fetchElections.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchElections.fulfilled, (state, action) => {
        state.isLoading = false;
        state.elections = action.payload.elections;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchElections.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch election by ID
      .addCase(fetchElectionById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchElectionById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentElection = action.payload;
      })
      .addCase(fetchElectionById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Register for election
      .addCase(registerForElection.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(registerForElection.fulfilled, (state) => {
        state.isLoading = false;
      })
      .addCase(registerForElection.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearError, clearCurrentElection } = electionSlice.actions;
export default electionSlice.reducer;
