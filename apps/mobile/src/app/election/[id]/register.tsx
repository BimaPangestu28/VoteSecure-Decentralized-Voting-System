/**
 * Election registration screen
 */

import { useState } from "react";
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
import { useAppDispatch, useAppSelector } from "@/store/store";
import { registerForElection } from "@/store/electionSlice";
import { generateVoterIdentity, toHex } from "@votesecure/shared";
import * as Storage from "@/utils/storage";

export default function ElectionRegisterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const { currentElection, isLoading } = useAppSelector((state) => state.election);

  const [isRegistering, setIsRegistering] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const handleRegister = async () => {
    if (!id) return;

    try {
      setIsRegistering(true);

      // Generate voter identity
      const identity = generateVoterIdentity();
      const commitment = toHex(identity.commitment);

      // Store identity secrets securely on device
      await Storage.setItemAsync(
        `voter_identity_${id}`,
        JSON.stringify({
          identitySecret: identity.identitySecret.toString(),
          identityNullifier: identity.identityNullifier.toString(),
          commitment,
        })
      );

      // Register with backend
      const result = await dispatch(
        registerForElection({
          electionId: id,
          identityCommitment: commitment,
        })
      );

      if (registerForElection.fulfilled.match(result)) {
        setIsComplete(true);
      } else {
        Alert.alert("Registration Failed", "Please try again later");
      }
    } catch (error) {
      Alert.alert("Error", "Failed to register for election");
    } finally {
      setIsRegistering(false);
    }
  };

  if (!currentElection) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Election not found</Text>
      </View>
    );
  }

  if (isComplete) {
    return (
      <>
        <Stack.Screen options={{ title: "Registration Complete" }} />
        <View style={styles.container}>
          <View style={styles.successContainer}>
            <View style={styles.successIcon}>
              <Text style={styles.successIconText}>✓</Text>
            </View>
            <Text style={styles.successTitle}>Successfully Registered!</Text>
            <Text style={styles.successDescription}>
              You are now registered to vote in this election. You'll be able to
              cast your vote when voting opens.
            </Text>

            <View style={styles.infoCard}>
              <Text style={styles.infoTitle}>What's Next?</Text>
              <Text style={styles.infoText}>
                • Your voter identity has been securely stored on your device
              </Text>
              <Text style={styles.infoText}>
                • When voting opens, return to cast your vote
              </Text>
              <Text style={styles.infoText}>
                • Your vote will be anonymous and verifiable
              </Text>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.replace(`/election/${id}`)}
            >
              <Text style={styles.primaryButtonText}>Back to Election</Text>
            </TouchableOpacity>
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: "Register to Vote" }} />
      <ScrollView style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>Register for Election</Text>
          <Text style={styles.electionName}>{currentElection.title}</Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>How It Works</Text>

            <View style={styles.step}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>1</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Generate Identity</Text>
                <Text style={styles.stepDescription}>
                  A unique cryptographic identity is created and stored securely
                  on your device.
                </Text>
              </View>
            </View>

            <View style={styles.step}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>2</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Register Commitment</Text>
                <Text style={styles.stepDescription}>
                  Only a commitment (hash) of your identity is registered - your
                  actual identity remains private.
                </Text>
              </View>
            </View>

            <View style={styles.step}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>3</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Vote Anonymously</Text>
                <Text style={styles.stepDescription}>
                  When voting opens, use your identity to generate a zero-knowledge
                  proof and vote anonymously.
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.privacyNote}>
            <Text style={styles.privacyTitle}>Your Privacy is Protected</Text>
            <Text style={styles.privacyText}>
              Your identity secrets never leave your device. Only a mathematical
              commitment is stored on the blockchain, making it impossible to
              trace votes back to voters.
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, isRegistering && styles.buttonDisabled]}
            onPress={handleRegister}
            disabled={isRegistering || isLoading}
          >
            {isRegistering ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>Register Now</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </>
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
  content: {
    padding: 16,
  },
  title: {
    fontSize: 14,
    color: "#888",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  electionName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 16,
  },
  step: {
    flexDirection: "row",
    marginBottom: 16,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#4f46e5",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  stepNumberText: {
    color: "#fff",
    fontWeight: "bold",
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 12,
    color: "#888",
    lineHeight: 18,
  },
  privacyNote: {
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  privacyTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#22c55e",
    marginBottom: 8,
  },
  privacyText: {
    fontSize: 12,
    color: "#888",
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: "#4f46e5",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    padding: 16,
    alignItems: "center",
    marginTop: 8,
  },
  secondaryButtonText: {
    color: "#888",
    fontSize: 14,
  },
  successContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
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
  infoCard: {
    backgroundColor: "#1a1a2e",
    borderRadius: 12,
    padding: 16,
    width: "100%",
    marginBottom: 24,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
    marginBottom: 12,
  },
  infoText: {
    fontSize: 12,
    color: "#888",
    marginBottom: 8,
    lineHeight: 18,
  },
  errorText: {
    color: "#ef4444",
    fontSize: 16,
  },
});
