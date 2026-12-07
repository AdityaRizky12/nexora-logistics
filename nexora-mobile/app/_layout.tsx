import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/toast-banner";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { COLORS } from "@/theme/colors";

SplashScreen.preventAutoHideAsync().catch(() => {});

const PROGRESS_TRACK_WIDTH = 140;
const PROGRESS_BAR_WIDTH = 52;
const MIN_SPLASH_DURATION_MS = 1600;

function BrandedSplashLoader({ onLayout }: { onLayout: () => void }) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -7,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const barLoop = Animated.loop(
      Animated.timing(barAnim, {
        toValue: 1,
        duration: 1150,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );

    floatLoop.start();
    barLoop.start();

    return () => {
      floatLoop.stop();
      barLoop.stop();
    };
  }, [barAnim, floatAnim]);

  const barTranslateX = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-PROGRESS_BAR_WIDTH, PROGRESS_TRACK_WIDTH],
  });

  return (
    <View style={styles.loadingContainer} onLayout={onLayout}>
      <Animated.View
        style={[
          styles.heroWrap,
          { transform: [{ translateY: floatAnim }] },
        ]}
      >
        <Image
          source={require("../assets/courier-hero.png.jpg")}
          style={styles.heroImage}
          resizeMode="contain"
        />
      </Animated.View>

      <View style={styles.wordmarkRow}>
        <Text style={styles.wordmarkDark}>Nexora </Text>
        <Text style={styles.wordmarkOrange}>Courier</Text>
      </View>

      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            { transform: [{ translateX: barTranslateX }] },
          ]}
        />
      </View>

      <Text style={styles.loadingTitle}>Menyiapkan rute Anda...</Text>
    </View>
  );
}

function RootNavigator() {
  const { token, isLoading } = useAuth();
  const [minSplashDone, setMinSplashDone] = useState(false);
  const splashHiddenRef = useRef(false);
  const segments = useSegments();
  const router = useRouter();

  const showSplash = isLoading || !minSplashDone;

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinSplashDone(true);
    }, MIN_SPLASH_DURATION_MS);

    return () => clearTimeout(timer);
  }, []);

  const handleSplashLayout = useCallback(() => {
    if (splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    if (showSplash) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!token && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (token && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [router, segments, showSplash, token]);

  if (showSplash) {
    return <BrandedSplashLoader onLayout={handleSplashLayout} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  heroWrap: {
    width: 200,
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  heroImage: {
    width: 200,
    height: 200,
  },
  wordmarkRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  wordmarkDark: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.charcoal,
    letterSpacing: -0.4,
  },
  wordmarkOrange: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.primary,
    letterSpacing: -0.4,
  },
  progressTrack: {
    marginTop: 18,
    width: PROGRESS_TRACK_WIDTH,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
  },
  progressFill: {
    width: PROGRESS_BAR_WIDTH,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
  loadingTitle: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textMuted,
  },
});