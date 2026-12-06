import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { CARD_SHADOW, COLORS } from "@/theme/colors";

export function SkeletonCard() {
  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [pulseAnim]);

  return (
    <Animated.View style={[styles.card, { opacity: pulseAnim }]}>
      <View style={styles.topRow}>
        <View style={styles.awbPlaceholder} />
        <View style={styles.badgePlaceholder} />
      </View>

      <View style={styles.namePlaceholder} />
      <View style={styles.routePlaceholder} />
      <View style={styles.addressPlaceholder} />

      <View style={styles.divider} />

      <View style={styles.actionsRow}>
        <View style={styles.buttonPlaceholder} />
        <View style={styles.buttonPlaceholder} />
      </View>
    </Animated.View>
  );
}

export function SkeletonCardList({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderRadius: 16,
    padding: 16,
    ...CARD_SHADOW,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  awbPlaceholder: {
    width: 130,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.surface,
  },
  badgePlaceholder: {
    width: 80,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
  },
  namePlaceholder: {
    marginTop: 14,
    width: "55%",
    height: 18,
    borderRadius: 6,
    backgroundColor: COLORS.surface,
  },
  routePlaceholder: {
    marginTop: 12,
    width: "75%",
    height: 14,
    borderRadius: 6,
    backgroundColor: COLORS.surface,
  },
  addressPlaceholder: {
    marginTop: 8,
    width: "90%",
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.surface,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.hairline,
    marginVertical: 14,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  buttonPlaceholder: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
  },
});
