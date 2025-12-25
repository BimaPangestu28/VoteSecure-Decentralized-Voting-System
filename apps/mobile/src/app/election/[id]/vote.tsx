/**
 * Voting screen - Cast vote with ZK proof
 */

import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useLocalSearchParams, router, Stack } from "expo-router";
import { useAppSelector } from "@/store/store";
import { useZkProof } from "@/hooks/useZkProof";
import { useBiometric } from "@/hooks/useBiometric";

type VotingStep = "select" | "confirm" | "authenticate" | "generating" | "submitting" | "success";

export default function VoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentElection } = useAppSelector((state) => state.election);

  const [step, setStep] = useState<VotingStep>("select");
  const [selectedCandidate, setSelectedCandidate] = useState<number | null>(null);
  const [voteResult, setVoteResult] = useState<{
    transactionHash: string;
    commitment: string;
  } | null>(null);

  const { generateProof, isGenerating, progress, error: proofError } = useZkProof();
  const { authenticate, isAvailable: biometricAvailable } = useBiometric();

  const handleSelectCandidate = (candidateId: number) => {
    setSelectedCandidate(candidateId);
  };

  const handleConfirmSelection = () => {
    if (selectedCandidate === null) return;
    setStep("confirm");
  };

  const handleProceedToAuth = async () => {
    if (biometricAvailable) {
      setStep("authenticate");
      const success = await authenticate("Confirm your vote");
      if (success) {
        handleGenerateProof();
      } else {
        setStep("confirm");
        Alert.alert("Authentication Failed", "Please try again");
      }
    } else {
      handleGenerateProof();
    }
  };

  const handleGenerateProof = async () => {
    if (!id || selectedCandidate === null) return;

    setStep("generating");

    try {
      const proof = await generateProof(id, selectedCandidate);

      if (proof) {
        setStep("submitting");
        // Submit vote to blockchain
        const result = await submitVote(proof);
        setVoteResult(result);
        setStep("success");
      } else {
        throw new Error("Failed to generate proof");
      }
    } catch (err) {
      Alert.alert(
        "Voting Failed",
        proofError || "An error occurred while processing your vote",
        [{ text: "Try Again", onPress: () => setStep("confirm") }]
      );
    }
  };

  const submitVote = async (proof: unknown): Promise<{ transactionHash: string; commitment: string }> => {
    // Simulate blockchain submission
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return {
      transactionHash: "0x" + Math.random().toString(16).slice(2, 66),
      commitment: "0x" + Math.random().toString(16).slice(2, 66),
    };
  };

  const selectedCandidateData = currentElection?.candidates?.find(
    (c) => c.id === selectedCandidate
  );

  if (!currentElection) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Election not found</Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Cast Your Vote",
          headerBackVisible: step === "select",
        }}
      />
      <ScrollView style={styles.container}>
        {/* Progress Steps */}
        <View style={styles.progressContainer}>
          <ProgressStep
            number={1}
            label="Select"
            isActive={step === "select"}
            isComplete={step !== "select"}
          />
          <View style={styles.progressLine} />
          <ProgressStep
            number={2}
            label="Confirm"
            isActive={step === "confirm" || step === "authenticate"}
            isComplete={["generating", "submitting", "success"].includes(step)}
          />
          <View style={styles.progressLine} />
          <ProgressStep
            number={3}
            label="Vote"
            isActive={["generating", "submitting"].includes(step)}
            isComplete={step === "success"}
          />
        </View>

        {/* Step: Select Candidate */}
        {step === "select" && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Select Your Candidate</Text>
            <Text style={styles.stepDescription}>
              Choose the candidate you want to vote for. Your choice is private
              and cannot be traced back to you.
            </Text>

            {currentElection.candidates?.map((candidate) => (
              <TouchableOpacity
                key={candidate.id}
                style={[
                  styles.candidateOption,
                  selectedCandidate === candidate.id && styles.candidateSelected,
                ]}
                onPress={() => handleSelectCandidate(candidate.id)}
              >
                <View style={styles.radioOuter}>
                  {selectedCandidate === candidate.id && (
                    <View style={styles.radioInner} />
                  )}
                </View>
                <View style={styles.candidateInfo}>
                  <Text style={styles.candidateName}>{candidate.name}</Text>
                  {candidate.description && (
                    <Text style={styles.candidateDescription}>
                      {candidate.description}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[
                styles.primaryButton,
                selectedCandidate === null && styles.buttonDisabled,
              ]}
              onPress={handleConfirmSelection}
              disabled={selectedCandidate === null}
            >
              <Text style={styles.primaryButtonText}>Continue</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Step: Confirm */}
        {step === "confirm" && (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Confirm Your Vote</Text>
            <Text style={styles.stepDescription}>
              Please review your selection before submitting.
            </Text>

            <View style={styles.confirmCard}>
              <Text style={styles.confirmLabel}>Your Vote</Text>
              <Text style={styles.confirmValue}>
                {selectedCandidateData?.name}
              </Text>
            </View>

            <View style={styles.privacyNote}>
              <Text style={styles.privacyTitle}>Privacy Guarantee</Text>
              <Text style={styles.privacyText}>
                Your vote is protected by zero-knowledge cryptography. No one,
                including election administrators, can link your identity to your
                vote.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleProceedToAuth}
            >
              <Text style={styles.primaryButtonText}>
                {biometricAvailable ? "Authenticate & Vote" : "Submit Vote"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => setStep("select")}
            >
              <Text style={styles.secondaryButtonText}>Change Selection</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Step: Generating Proof */}
        {(step === "generating" || step === "submitting") && (
          <View style={styles.stepContent}>
            <View style={styles.processingContainer}>
              <ActivityIndicator size="large" color="#4f46e5" />
              <Text style={styles.processingTitle}>
                {step === "generating"
                  ? "Generating Zero-Knowledge Proof"
                  : "Submitting Your Vote"}
              </Text>
              <Text style={styles.processingDescription}>
                {step === "generating"
                  ? "Creating cryptographic proof of your eligibility..."
                  : "Recording your vote on the blockchain..."}
              </Text>
              {step === "generating" && (
                <View style={styles.progressBar}>
                  <View
                    style={[styles.progressFill, { width: `${progress}%` }]}
                  />
                </View>
              )}
            </View>
          </View>
        )}

        {/* Step: Success */}
        {step === "success" && voteResult && (
          <View style={styles.stepContent}>
            <View style={styles.successContainer}>
              <View style={styles.successIcon}>
                <Text style={styles.successIconText}>✓</Text>
              </View>
              <Text style={styles.successTitle}>Vote Submitted!</Text>
              <Text style={styles.successDescription}>
                Your vote has been securely recorded on the blockchain.
              </Text>

              <View style={styles.receiptCard}>
                <Text style={styles.receiptTitle}>Vote Receipt</Text>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>Transaction:</Text>
                  <Text style={styles.receiptValue} numberOfLines={1}>
                    {voteResult.transactionHash.slice(0, 20)}...
                  </Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>Commitment:</Text>
                  <Text style={styles.receiptValue} numberOfLines={1}>
                    {voteResult.commitment.slice(0, 20)}...
                  </Text>
                </View>
                <Text style={styles.receiptNote}>
                  Save this receipt to verify your vote later.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => router.replace("/(tabs)/my-votes")}
              >
                <Text style={styles.primaryButtonText}>View My Votes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => router.replace("/(tabs)/elections")}
              >
                <Text style={styles.secondaryButtonText}>Back to Elections</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </>
  );
}

function ProgressStep({
  number,
  label,
  isActive,
  isComplete,
}: {
  number: number;
  label: string;
  isActive: boolean;
  isComplete: boolean;
}) {
  return (
    <View style={styles.progressStep}>
      <View
        style={[
          styles.progressCircle,
          isActive && styles.progressCircleActive,
          isComplete && styles.progressCircleComplete,
        ]}
      >
        {isComplete ? (
          <Text style={styles.progressCheck}>✓</Text>
        ) : (
          <Text
            style={[
              styles.progressNumber,
              (isActive || isComplete) && styles.progressNumberActive,
            ]}
          >
            {number}
          </Text>
        )}
      </View>
      <Text
        style={[
          styles.progressLabel,
          (isActive || isComplete) && styles.progressLabelActive,
        ]}
      >
        {label}
      </Text>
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
  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  progressStep: {
    alignItems: "center",
  },
  progressCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#252542",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  progressCircleActive: {
    backgroundColor: "#4f46e5",
  },
  progressCircleComplete: {
    backgroundColor: "#22c55e",
  },
  progressNumber: {
    color: "#666",
    fontWeight: "600",
  },
  progressNumberActive: {
    color: "#fff",
  },
  progressCheck: {
    color: "#fff",
    fontWeight: "bold",
  },
  progressLabel: {
    color: "#666",
    fontSize: 12,
  },
  progressLabelActive: {
    color: "#fff",
  },
  progressLine: {
    flex: 1,
    height: 2,
    backgroundColor: "#252542",
    marginHorizontal: 8,
    marginBottom: 20,
  },
  stepContent: {
    padding: 16,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 8,
  },
  stepDescription: {
    fontSize: 14,
    color: "#888",
    marginBottom: 24,
  },
  candidateOption: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1a1a2e",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "transparent",
  },
  candidateSelected: {
    borderColor: "#4f46e5",
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#4f46e5",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#4f46e5",
  },
  candidateInfo: {
    flex: 1,
  },
  candidateName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },
  candidateDescription: {
    fontSize: 12,
    color: "#888",
    marginTop: 4,
  },
  confirmCard: {
    backgroundColor: "#1a1a2e",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    marginBottom: 24,
  },
  confirmLabel: {
    fontSize: 12,
    color: "#888",
    marginBottom: 8,
    textTransform: "uppercase",
  },
  confirmValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
  },
  privacyNote: {
    backgroundColor: "rgba(79, 70, 229, 0.1)",
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  privacyTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4f46e5",
    marginBottom: 8,
  },
  privacyText: {
    fontSize: 12,
    color: "#888",
    lineHeight: 18,
  },
  processingContainer: {
    alignItems: "center",
    paddingVertical: 48,
  },
  processingTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#fff",
    marginTop: 24,
    marginBottom: 8,
  },
  processingDescription: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
  },
  progressBar: {
    width: "100%",
    height: 4,
    backgroundColor: "#252542",
    borderRadius: 2,
    marginTop: 24,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#4f46e5",
  },
  successContainer: {
    alignItems: "center",
    paddingVertical: 24,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#22c55e",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  successIconText: {
    fontSize: 40,
    color: "#fff",
  },
  successTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 8,
  },
  successDescription: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    marginBottom: 24,
  },
  receiptCard: {
    backgroundColor: "#1a1a2e",
    borderRadius: 12,
    padding: 16,
    width: "100%",
    marginBottom: 24,
  },
  receiptTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 12,
  },
  receiptRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  receiptLabel: {
    fontSize: 12,
    color: "#888",
    width: 100,
  },
  receiptValue: {
    fontSize: 12,
    color: "#4f46e5",
    flex: 1,
    fontFamily: "monospace",
  },
  receiptNote: {
    fontSize: 10,
    color: "#666",
    marginTop: 8,
    fontStyle: "italic",
  },
  primaryButton: {
    backgroundColor: "#4f46e5",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    width: "100%",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    padding: 16,
    alignItems: "center",
    width: "100%",
    marginTop: 8,
  },
  secondaryButtonText: {
    color: "#888",
    fontSize: 14,
  },
  errorText: {
    color: "#ef4444",
    fontSize: 16,
  },
  bottomPadding: {
    height: 32,
  },
});
