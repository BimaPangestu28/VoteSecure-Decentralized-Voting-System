/**
 * Election slice tests
 */

import electionReducer, {
  setElections,
  setCurrentElection,
  clearCurrentElection,
  setLoading,
  setError,
} from "@/store/electionSlice";

describe("electionSlice", () => {
  const initialState = {
    elections: [],
    currentElection: null,
    isLoading: false,
    error: null,
  };

  const mockElection = {
    id: "election-1",
    title: "Test Election 2024",
    description: "A test election",
    status: "REGISTRATION_OPEN" as const,
    startTime: new Date().toISOString(),
    endTime: new Date(Date.now() + 86400000).toISOString(),
    registrationDeadline: new Date(Date.now() + 43200000).toISOString(),
    candidates: [
      { id: 1, name: "Candidate A", description: "First candidate" },
      { id: 2, name: "Candidate B", description: "Second candidate" },
    ],
    voterCount: 100,
    totalVotes: 0,
  };

  describe("reducers", () => {
    it("should return initial state", () => {
      expect(electionReducer(undefined, { type: "unknown" })).toEqual(initialState);
    });

    it("should handle setElections", () => {
      const elections = [mockElection];
      const state = electionReducer(initialState, setElections(elections));

      expect(state.elections).toHaveLength(1);
      expect(state.elections[0].id).toBe("election-1");
    });

    it("should handle setCurrentElection", () => {
      const state = electionReducer(initialState, setCurrentElection(mockElection));

      expect(state.currentElection).not.toBeNull();
      expect(state.currentElection?.id).toBe("election-1");
      expect(state.currentElection?.candidates).toHaveLength(2);
    });

    it("should handle clearCurrentElection", () => {
      const stateWithElection = {
        ...initialState,
        currentElection: mockElection,
      };

      const state = electionReducer(stateWithElection, clearCurrentElection());

      expect(state.currentElection).toBeNull();
    });

    it("should handle setLoading", () => {
      const state = electionReducer(initialState, setLoading(true));
      expect(state.isLoading).toBe(true);

      const state2 = electionReducer(state, setLoading(false));
      expect(state2.isLoading).toBe(false);
    });

    it("should handle setError", () => {
      const errorMessage = "Failed to fetch elections";
      const state = electionReducer(initialState, setError(errorMessage));

      expect(state.error).toBe(errorMessage);
    });

    it("should clear error when setting elections", () => {
      const stateWithError = {
        ...initialState,
        error: "Previous error",
      };

      const state = electionReducer(stateWithError, setElections([mockElection]));

      expect(state.error).toBeNull();
    });

    it("should preserve elections when setting current election", () => {
      const stateWithElections = {
        ...initialState,
        elections: [mockElection],
      };

      const state = electionReducer(stateWithElections, setCurrentElection(mockElection));

      expect(state.elections).toHaveLength(1);
      expect(state.currentElection).not.toBeNull();
    });
  });
});
