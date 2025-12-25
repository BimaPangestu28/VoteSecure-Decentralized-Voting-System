/**
 * Root layout for the VoteSecure mobile app
 *
 * Sets up:
 * - Redux store provider
 * - Navigation structure
 * - Global error boundary
 * - Theme configuration
 */

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Provider } from "react-redux";
import { store } from "@/store/store";
import { useColorScheme, Platform } from "react-native";

// Import global styles for web
import "@/styles/globals.css";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  // Force dark mode on web since we use dark theme
  const isDark = Platform.OS === "web" ? true : colorScheme === "dark";

  return (
    <Provider store={store}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: "#1a1a2e",
          },
          headerTintColor: "#ffffff",
          headerTitleStyle: {
            fontWeight: "bold",
          },
          contentStyle: {
            backgroundColor: "#0f0f1a",
          },
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            title: "VoteSecure",
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="(auth)"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false,
          }}
        />
      </Stack>
    </Provider>
  );
}
