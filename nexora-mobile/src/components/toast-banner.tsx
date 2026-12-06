import { Ionicons } from "@expo/vector-icons";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "@/theme/colors";

export type ToastType = "success" | "error" | "info";

export interface ToastBannerProps {
  visible: boolean;
  type?: ToastType;
  message: string;
  onDismiss?: () => void;
}

const TOAST_STYLE: Record<
  ToastType,
  {
    bg: string;
    border: string;
    text: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconColor: string;
  }
> = {
  success: {
    bg: COLORS.emeraldSoft,
    border: COLORS.emeraldBorder,
    text: COLORS.emeraldText,
    icon: "checkmark-circle",
    iconColor: COLORS.emerald,
  },
  error: {
    bg: COLORS.roseSoft,
    border: COLORS.roseBorder,
    text: COLORS.roseText,
    icon: "alert-circle",
    iconColor: COLORS.rose,
  },
  info: {
    bg: COLORS.primaryTint,
    border: COLORS.primaryBorder,
    text: COLORS.primary,
    icon: "information-circle",
    iconColor: COLORS.primary,
  },
};

export function ToastBanner({
  visible,
  type = "info",
  message,
  onDismiss,
}: ToastBannerProps) {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-80)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const [rendered, setRendered] = useState(visible);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          friction: 8,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -70,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      });
    }
  }, [opacity, translateY, visible]);

  if (!rendered || !message) {
    return null;
  }

  const theme = TOAST_STYLE[type];

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { top: Math.max(insets.top, Platform.OS === "ios" ? 12 : 8) + 6 },
      ]}
    >
      <Animated.View
        style={[
          styles.banner,
          {
            backgroundColor: theme.bg,
            borderColor: theme.border,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <Ionicons name={theme.icon} size={20} color={theme.iconColor} />
        <Text style={[styles.message, { color: theme.text }]} numberOfLines={3}>
          {message}
        </Text>
        {onDismiss ? (
          <Pressable onPress={onDismiss} hitSlop={8} style={styles.closeBtn}>
            <Ionicons name="close" size={16} color={theme.text} />
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

interface ToastContextValue {
  showToast: (params: {
    type?: ToastType;
    message: string;
    durationMs?: number;
  }) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    visible: boolean;
    type: ToastType;
    message: string;
  }>({
    visible: false,
    type: "info",
    message: "",
  });

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setState((prev) => ({ ...prev, visible: false }));
  }, []);

  const showToast = useCallback(
    ({
      type = "info",
      message,
      durationMs = 3400,
    }: {
      type?: ToastType;
      message: string;
      durationMs?: number;
    }) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      setState({
        visible: true,
        type,
        message,
      });

      timerRef.current = setTimeout(() => {
        setState((prev) => ({ ...prev, visible: false }));
        timerRef.current = null;
      }, durationMs);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      <ToastBanner
        visible={state.visible}
        type={state.type}
        message={state.message}
        onDismiss={hideToast}
      />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus digunakan di dalam ToastProvider.");
  }
  return ctx;
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: "center",
  },
  banner: {
    width: "100%",
    maxWidth: 480,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#18181B",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 6,
  },
  message: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  closeBtn: {
    padding: 2,
  },
});
