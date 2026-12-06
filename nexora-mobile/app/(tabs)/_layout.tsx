import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "@/theme/colors";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, Platform.OS === "ios" ? 16 : 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.tabInactive,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginTop: 2,
        },
        tabBarStyle: {
          height: 60 + bottomPadding,
          paddingTop: 6,
          paddingBottom: bottomPadding,
          backgroundColor: COLORS.white,
          borderTopWidth: 1,
          borderTopColor: COLORS.hairline,
          elevation: 0,
          shadowOpacity: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Tugas",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "cube" : "cube-outline"}
              size={22}
              color={focused ? COLORS.primary : COLORS.tabInactive}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="scan"
        options={{
          title: "Scan QR",
          tabBarLabel: () => null,
          tabBarButton: ({ onPress, accessibilityLabel, testID }) => (
            <Pressable
              onPress={onPress}
              accessibilityLabel={accessibilityLabel ?? "Scan QR"}
              testID={testID}
              style={({ pressed }) => [
                styles.scanTabWrapper,
                pressed && styles.scanTabPressed,
              ]}
            >
              <View style={styles.scanCircle}>
                <Ionicons
                  name="qr-code-outline"
                  size={23}
                  color={COLORS.white}
                />
              </View>
              <Text style={styles.scanTabLabel}>Scan QR</Text>
            </Pressable>
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={22}
              color={focused ? COLORS.primary : COLORS.tabInactive}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scanTabWrapper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: -16,
  },
  scanTabPressed: {
    opacity: 0.9,
  },
  scanCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  scanTabLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
});
