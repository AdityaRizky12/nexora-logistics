import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/auth-context";
import { ApiError } from "@/lib/api";
import { COLORS } from "@/theme/colors";

export default function LoginScreen() {
  const { signIn, authNotice, clearAuthNotice } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPendingNotice, setIsPendingNotice] = useState(false);

  async function handleLogin() {
    clearAuthNotice();
    setErrorMsg(null);
    setIsPendingNotice(false);

    if (!email.trim() || !password) {
      setErrorMsg("Email dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (error) {
      if (error instanceof ApiError) {
        const lowerMsg = error.message.toLowerCase();
        const waitingApproval =
          error.status === 403 &&
          (lowerMsg.includes("menunggu") || lowerMsg.includes("konfirmasi"));
        setIsPendingNotice(waitingApproval);
        setErrorMsg(error.message);
      } else {
        setErrorMsg("Terjadi kesalahan saat masuk. Silakan coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCourier() {
    clearAuthNotice();
    setErrorMsg(null);
    setIsPendingNotice(false);
    setEmail("kurir@nexora.id");
    setPassword("password123");
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Illustration */}
          <View style={styles.heroBox}>
            <Image
              source={require("../../assets/courier-hero.png.jpg")}
              style={styles.heroImage}
              resizeMode="contain"
            />
          </View>

          {/* Humanized Heading */}
          <View style={styles.headingBlock}>
            <Text style={styles.title}>Halo, Mitra Kurir</Text>
            <Text style={styles.subtitle}>
              Masuk untuk mulai memindai dan mengantar paket hari ini.
            </Text>
          </View>

          {/* Banners */}
          {authNotice ? (
            <View style={styles.noticeBanner}>
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={COLORS.emerald}
                style={styles.bannerIcon}
              />
              <Text style={styles.noticeText}>{authNotice}</Text>
            </View>
          ) : null}

          {errorMsg ? (
            <View
              style={[
                styles.alertBanner,
                isPendingNotice ? styles.pendingBanner : styles.errorBanner,
              ]}
            >
              <Ionicons
                name={isPendingNotice ? "time-outline" : "alert-circle"}
                size={18}
                color={isPendingNotice ? COLORS.amberText : COLORS.roseText}
                style={styles.bannerIcon}
              />
              <View style={styles.bannerBody}>
                {isPendingNotice ? (
                  <Text style={styles.pendingTitle}>
                    Menunggu Verifikasi Super Admin
                  </Text>
                ) : null}
                <Text
                  style={
                    isPendingNotice ? styles.pendingText : styles.errorText
                  }
                >
                  {errorMsg}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Full-Bleed Native Form */}
          <View style={styles.formStack}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                placeholder="kurir@nexora.id"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitting}
                style={[
                  styles.input,
                  focusedField === "email" && styles.inputFocused,
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Kata Sandi</Text>
              <View
                style={[
                  styles.passwordWrapper,
                  focusedField === "password" && styles.inputFocused,
                ]}
              >
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Masukkan kata sandi"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  editable={!submitting}
                  style={styles.passwordInput}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  style={styles.eyeButton}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={COLORS.textMuted}
                  />
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={handleLogin}
              disabled={submitting}
              style={({ pressed }) => [
                styles.primaryButton,
                submitting && styles.buttonDisabled,
                pressed && !submitting && styles.primaryButtonPressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.primaryButtonText}>Masuk</Text>
              )}
            </Pressable>

            <Pressable
              onPress={fillDemoCourier}
              disabled={submitting}
              hitSlop={8}
              style={styles.demoLinkBtn}
            >
              <Text style={styles.demoLinkText}>
                Gunakan akun demo (kurir@nexora.id)
              </Text>
            </Pressable>
          </View>

          {/* Footer Register Link */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Baru bergabung sebagai mitra?</Text>
            <Link href="/(auth)/register" asChild>
              <Pressable hitSlop={8}>
                <Text style={styles.footerLink}>Daftar Mitra Kurir</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 28,
  },
  heroBox: {
    alignItems: "center",
    marginBottom: 14,
  },
  heroImage: {
    width: "100%",
    height: 150,
  },
  headingBlock: {
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  noticeBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: 12,
    padding: 13,
    marginBottom: 16,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: COLORS.emeraldText,
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 12,
    padding: 13,
    marginBottom: 16,
  },
  errorBanner: {
    backgroundColor: COLORS.roseSoft,
  },
  pendingBanner: {
    backgroundColor: COLORS.amberSoft,
  },
  bannerIcon: {
    marginRight: 9,
    marginTop: 1,
  },
  bannerBody: {
    flex: 1,
  },
  pendingTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.amberText,
    marginBottom: 2,
  },
  pendingText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.amberText,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.roseText,
  },
  formStack: {
    gap: 16,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
    marginLeft: 2,
  },
  input: {
    height: 52,
    borderWidth: 1.5,
    borderColor: "transparent",
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  passwordWrapper: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "transparent",
    borderRadius: 14,
    backgroundColor: COLORS.surface,
  },
  inputFocused: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.background,
  },
  passwordInput: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 16,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  eyeButton: {
    paddingHorizontal: 16,
    height: "100%",
    justifyContent: "center",
  },
  primaryButton: {
    marginTop: 6,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.white,
  },
  demoLinkBtn: {
    alignSelf: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  demoLinkText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  footerRow: {
    marginTop: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  footerText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
});
