/**
 * Election detail screen
 */

import { useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, router, Stack } from "expo-router";
import { useAppDispatch, useAppSelector } from "@/store/store";
import { fetchElectionById, clearCurrentElection } from "@/store/electionSlice";

export default function ElectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const { currentElection, isLoading, error } = useAppSelector(
    (state) => state.election
  );
  const { user } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (id) {
      dispatch(fetchElectionById(id));
    }
    return () => {
      dispatch(clearCurrentElection());
    };
  }, [id, dispatch]);

  const canVote =
    currentElection?.status === "VOTING_ACTIVE" && user?.identityVerified;

  const canRegister =
    currentElection?.status === "REGISTRATION_OPEN" && user?.identityVerified;

  const handleVote = () => {
    router.push(`/election/${id}/vote`);
  };

  const handleRegister = () => {
    router.push(`/election/${id}/register`);
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  if (error || !currentElection) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error || "Election not found"}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.retryText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: currentElection.title }} />
      <ScrollView style={styles.container}>
        {/* Status Badge */}
        <View style={styles.statusContainer}>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(currentElection.status) },
            ]}
          >
            <Text style={styles.statusText}>
              {formatStatus(currentElection.status)}
            </Text>
          </View>
        </View>

        {/* Description */}
        {currentElection.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.description}>{currentElection.description}</Text>
          </View>
        )}

        {/* Timeline */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Timeline</Text>
          <View style={styles.timeline}>
            <TimelineItem
              label="Registration Deadline"
              date={currentElection.registrationDeadline}
              isPast={new Date() > new Date(currentElection.registrationDeadline)}
            />
            <TimelineItem
              label="Voting Starts"
              date={currentElection.startTime}
              isPast={new Date() > new Date(currentElection.startTime)}
            />
            <TimelineItem
              label="Voting Ends"
              date={currentElection.endTime}
              isPast={new Date() > new Date(currentElection.endTime)}
            />
          </View>
        </View>

        {/* Candidates */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Candidates ({currentElection.candidates?.length || 0})
          </Text>
          {currentElection.candidates?.map((candidate) => (
            <View key={candidate.id} style={styles.candidateCard}>
              <View style={styles.candidateAvatar}>
                <Text style={styles.candidateAvatarText}>
                  {candidate.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.candidateInfo}>
                <Text style={styles.candidateName}>{candidate.name}</Text>
                {candidate.description && (
                  <Text style={styles.candidateDescription} numberOfLines={2}>
                    {candidate.description}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>

        {/* Stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Statistics</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {currentElection.voterCount || 0}
              </Text>
              <Text style={styles.statLabel}>Registered Voters</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {currentElection.totalVotes || 0}
              </Text>
              <Text style={styles.statLabel}>Votes Cast</Text>
            </View>
          </View>
        </View>

        {/* Action Button */}
        <View style={styles.actionContainer}>
          {!user?.identityVerified && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                You need to verify your identity before you can vote or register.
              </Text>
              <TouchableOpacity
                style={styles.verifyButton}
                onPress={() => router.push("/(tabs)/profile")}
              >
                <Text style={styles.verifyButtonText}>Verify Identity</Text>
              </TouchableOpacity>
            </View>
          )}

          {canVote && (
            <TouchableOpacity style={styles.primaryButton} onPress={handleVote}>
              <Text style={styles.primaryButtonText}>Cast Your Vote</Text>
            </TouchableOpacity>
          )}

          {canRegister && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleRegister}
            >
              <Text style={styles.primaryButtonText}>Register to Vote</Text>
            </TouchableOpacity>
          )}

          {currentElection.status === "RESULTS_REVEALED" && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push(`/election/${id}/results`)}
            >
              <Text style={styles.primaryButtonText}>View Results</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </>
  );
}

function TimelineItem({
  label,
  date,
  isPast,
}: {
  label: string;
  date: string | Date;
  isPast: boolean;
}) {
  return (
    <View style={styles.timelineItem}>
      <View
        style={[styles.timelineDot, isPast && styles.timelineDotPast]}
      />
      <View style={styles.timelineContent}>
        <Text style={[styles.timelineLabel, isPast && styles.timelineLabelPast]}>
          {label}
        </Text>
        <Text style={styles.timelineDate}>
          {new Date(date).toLocaleString()}
        </Text>
      </View>
    </View>
  );
}

function getStatusColor(status: string): string {
  switch (status) {
    case "REGISTRATION_OPEN":
      return "#22c55e";
    case "VOTING_ACTIVE":
      return "#4f46e5";
    case "VOTING_ENDED":
      return "#f59e0b";
    case "RESULTS_REVEALED":
      return "#06b6d4";
    default:
      return "#6b7280";
  }
}

function formatStatus(status: string): string {
  return status.replace(/_/g, " ");
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f0f1a",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0f0f1a",
  },
  statusContainer: {
    padding: 16,
    alignItems: "flex-start",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#fff",
    textTransform: "uppercase",
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#888",
    marginBottom: 12,
    textTransform: "uppercase",
  },
  description: {
    fontSize: 16,
    color: "#fff",
    lineHeight: 24,
  },
  timeline: {
    borderLeftWidth: 2,
    borderLeftColor: "#252542",
    marginLeft: 8,
  },
  timelineItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
    marginLeft: -9,
  },
  timelineDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#4f46e5",
    marginRight: 12,
  },
  timelineDotPast: {
    backgroundColor: "#22c55e",
  },
  timelineContent: {
    flex: 1,
  },
  timelineLabel: {
    fontSize: 14,
    color: "#fff",
    fontWeight: "500",
  },
  timelineLabelPast: {
    color: "#888",
  },
  timelineDate: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
  },
  candidateCard: {
    flexDirection: "row",
    backgroundColor: "#1a1a2e",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  candidateAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#4f46e5",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  candidateAvatarText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  candidateInfo: {
    flex: 1,
    justifyContent: "center",
  },
  candidateName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },
  candidateDescription: {
    fontSize: 12,
    color: "#888",
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 12,
  },
  statItem: {
    flex: 1,
    backgroundColor: "#1a1a2e",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
  },
  statLabel: {
    fontSize: 12,
    color: "#888",
    marginTop: 4,
  },
  actionContainer: {
    padding: 16,
  },
  warningBox: {
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  warningText: {
    color: "#f59e0b",
    fontSize: 14,
    marginBottom: 12,
  },
  verifyButton: {
    backgroundColor: "#f59e0b",
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
  },
  verifyButtonText: {
    color: "#000",
    fontWeight: "600",
  },
  primaryButton: {
    backgroundColor: "#4f46e5",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  errorText: {
    color: "#ef4444",
    fontSize: 16,
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: "#fff",
    fontWeight: "600",
  },
  bottomPadding: {
    height: 32,
  },
});
