/**
 * Profile screen
 * Uses shadcn/ui components on web, React Native components on native
 */

import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useAppDispatch, useAppSelector } from "@/store/store";
import { logout } from "@/store/authSlice";
import { api } from "@/services/api";

// Web component
import { ProfilePage } from "@/components/web/ProfilePage";

export default function ProfileScreen() {
  // Use shadcn components on web
  if (Platform.OS === "web") {
    return <ProfilePage />;
  }

  // Native implementation below
  return <NativeProfileScreen />;
}

function NativeProfileScreen() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await dispatch(logout());
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const handleVerifyIdentity = async () => {
    if (user?.identityVerified) return;

    Alert.alert(
      "Verify Identity",
      "To vote in elections, you need to verify your identity. This is a one-time process.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Start Verification",
          onPress: async () => {
            try {
              setIsVerifying(true);
              // In a real app, this would open camera for ID + selfie
              await api.post("/voter/verify-identity", {});
              Alert.alert("Success", "Your identity has been verified!");
            } catch {
              Alert.alert("Error", "Failed to verify identity");
            } finally {
              setIsVerifying(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {user?.email?.charAt(0).toUpperCase() || "?"}
          </Text>
        </View>
        <Text style={styles.email}>{user?.email}</Text>
        <View
          style={[
            styles.verifiedBadge,
            {
              backgroundColor: user?.identityVerified
                ? "rgba(34, 197, 94, 0.2)"
                : "rgba(245, 158, 11, 0.2)",
            },
          ]}
        >
          <Text
            style={[
              styles.verifiedText,
              { color: user?.identityVerified ? "#22c55e" : "#f59e0b" },
            ]}
          >
            {user?.identityVerified ? "Identity Verified" : "Not Verified"}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>

        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuText}>Edit Profile</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuText}>Change Password</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuText}>Wallet Settings</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Security</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={handleVerifyIdentity}
          disabled={isVerifying || user?.identityVerified}
        >
          <View style={styles.menuContent}>
            <Text
              style={[
                styles.menuText,
                user?.identityVerified && styles.menuTextDisabled,
              ]}
            >
              Verify Identity
            </Text>
            {!user?.identityVerified && (
              <Text style={styles.menuSubtext}>Required for voting</Text>
            )}
          </View>
          {isVerifying ? (
            <ActivityIndicator size="small" color="#4f46e5" />
          ) : user?.identityVerified ? (
            <Text style={styles.checkmark}>✓</Text>
          ) : (
            <Text style={styles.menuArrow}>›</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <View style={styles.menuContent}>
            <Text style={styles.menuText}>Biometric Login</Text>
            <Text style={styles.menuSubtext}>Use Face ID or fingerprint</Text>
          </View>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuText}>Two-Factor Authentication</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>

        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuText}>Privacy Policy</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <Text style={styles.menuText}>Terms of Service</Text>
          <Text style={styles.menuArrow}>›</Text>
        </TouchableOpacity>

        <View style={styles.menuItem}>
          <Text style={styles.menuText}>Version</Text>
          <Text style={styles.menuValue}>0.1.0</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>

      <View style={styles.bottomPadding} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f0f1a",
  },
  header: {
    alignItems: "center",
    paddingVertical: 32,
    borderBottomWidth: 1,
    borderBottomColor: "#252542",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#4f46e5",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
  },
  email: {
    fontSize: 18,
    color: "#fff",
    marginBottom: 8,
  },
  verifiedBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: "600",
  },
  section: {
    paddingTop: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#888",
    textTransform: "uppercase",
    marginBottom: 12,
    paddingLeft: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1a1a2e",
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
  },
  menuContent: {
    flex: 1,
  },
  menuText: {
    fontSize: 16,
    color: "#fff",
  },
  menuTextDisabled: {
    color: "#666",
  },
  menuSubtext: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
  },
  menuArrow: {
    fontSize: 20,
    color: "#666",
  },
  menuValue: {
    fontSize: 14,
    color: "#666",
  },
  checkmark: {
    fontSize: 18,
    color: "#22c55e",
  },
  logoutButton: {
    marginHorizontal: 16,
    marginTop: 32,
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  logoutText: {
    color: "#ef4444",
    fontSize: 16,
    fontWeight: "600",
  },
  bottomPadding: {
    height: 32,
  },
});
