/**
 * Main tabs layout
 */

import { Tabs } from "expo-router";
import { useColorScheme, Platform } from "react-native";

export default function TabsLayout() {
  const colorScheme = useColorScheme();
  // Force dark mode on web since we use dark theme
  const isDark = Platform.OS === "web" ? true : colorScheme === "dark";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#4f46e5",
        tabBarInactiveTintColor: "#888",
        tabBarStyle: {
          backgroundColor: "#1a1a2e",
          borderTopColor: "#252542",
        },
        headerStyle: {
          backgroundColor: "#1a1a2e",
        },
        headerTintColor: "#fff",
        // Ensure content area has dark background
        sceneStyle: {
          backgroundColor: "#0f0f1a",
        },
      }}
    >
      <Tabs.Screen
        name="elections"
        options={{
          title: "Elections",
          tabBarLabel: "Elections",
        }}
      />
      <Tabs.Screen
        name="my-votes"
        options={{
          title: "My Votes",
          tabBarLabel: "My Votes",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarLabel: "Profile",
        }}
      />
    </Tabs>
  );
}
