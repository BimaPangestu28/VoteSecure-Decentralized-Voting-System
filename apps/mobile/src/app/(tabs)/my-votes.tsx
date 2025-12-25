/**
 * My Votes screen - Shows user's voting history
 */

import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { api } from "@/services/api";

interface VoteRecord {
  id: string;
  electionId: string;
  electionTitle: string;
  candidateName: string;
  votedAt: string;
  transactionHash: string;
  voteCommitment: string;
  verified: boolean;
}

export default function MyVotesScreen() {
  const [votes, setVotes] = useState<VoteRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVotes = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await api.get<{ registrations: VoteRecord[] }>(
        "/voter/registrations"
      );
      // Transform registrations to vote records
      // In a real app, this would come from local storage + blockchain
      setVotes(response.data.registrations || []);
    } catch (err) {
      setError("Failed to load voting history");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVotes();
  }, []);

  const handleVerifyVote = async (vote: VoteRecord) => {
    router.push(`/election/${vote.electionId}?verify=${vote.voteCommitment}`);
  };

  const renderVote = ({ item }: { item: VoteRecord }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.electionTitle}>{item.electionTitle}</Text>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: item.verified ? "#22c55e" : "#f59e0b" },
          ]}
        >
          <Text style={styles.statusText}>
            {item.verified ? "Verified" : "Pending"}
          </Text>
        </View>
      </View>

      <View style={styles.voteInfo}>
        <Text style={styles.label}>Voted for:</Text>
        <Text style={styles.value}>{item.candidateName || "—"}</Text>
      </View>

      <View style={styles.voteInfo}>
        <Text style={styles.label}>Date:</Text>
        <Text style={styles.value}>
          {new Date(item.votedAt).toLocaleDateString()}
        </Text>
      </View>

      {item.transactionHash && (
        <View style={styles.voteInfo}>
          <Text style={styles.label}>Transaction:</Text>
          <Text style={styles.txHash} numberOfLines={1}>
            {item.transactionHash}
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.verifyButton}
        onPress={() => handleVerifyVote(item)}
      >
        <Text style={styles.verifyButtonText}>Verify Vote</Text>
      </TouchableOpacity>
    </View>
  );

  if (isLoading && votes.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchVotes}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={votes}
        renderItem={renderVote}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={fetchVotes} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No Votes Yet</Text>
            <Text style={styles.emptyText}>
              Your voting history will appear here after you cast your first
              vote.
            </Text>
            <TouchableOpacity
              style={styles.browseButton}
              onPress={() => router.push("/(tabs)/elections")}
            >
              <Text style={styles.browseButtonText}>Browse Elections</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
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
  listContent: {
    padding: 16,
  },
  card: {
    backgroundColor: "#1a1a2e",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  electionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#fff",
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#fff",
    textTransform: "uppercase",
  },
  voteInfo: {
    flexDirection: "row",
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    color: "#888",
    width: 100,
  },
  value: {
    fontSize: 14,
    color: "#fff",
    flex: 1,
  },
  txHash: {
    fontSize: 12,
    color: "#4f46e5",
    flex: 1,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  verifyButton: {
    backgroundColor: "#252542",
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
    marginTop: 12,
  },
  verifyButtonText: {
    color: "#4f46e5",
    fontSize: 14,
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
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 8,
  },
  emptyText: {
    color: "#666",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  browseButton: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  browseButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
});
