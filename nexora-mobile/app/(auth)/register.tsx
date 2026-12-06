import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import { ApiError, fetchActiveTenants, registerCourier } from "@/lib/api";
import type { MobileTenantOption } from "@/lib/types";
import { COLORS } from "@/theme/colors";

type RegisterField =
  | "name"
  | "email"
  | "password"
  | "phone"
  | "vehicleInfo"
  | "licenseNumber";

export default function RegisterScreen() {
  const { setAuthNotice } = useAuth();

  const [tenants, setTenants] = useState<MobileTenantOption[]>([]);
  const [loadingTenants, setLoadingTenants] = useState(true);
  const [tenantsError, setTenantsError] = useState<string | null>(null);

  const [selectedTenantId, setSelectedTenantId] = useState<string>("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicleInfo, setVehicleInfo] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");

  const [focusedField, setFocusedField] = useState<RegisterField | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadTenants = useCallback(async () => {
    setLoadingTenants(true);
    setTenantsError(null);
    try {
      const list = await fetchActiveTenants();
      setTenants(list);
      if (list.length > 0) {
        setSelectedTenantId((prev) => prev || list[0].id);
      }
    } catch (error) {
      setTenantsError(
        error instanceof ApiError
          ? error.message
          : "Gagal memuat daftar perusahaan ekspedisi."
      );
    } finally {
      setLoadingTenants(false);
    }
  }, []);

  useEffect(() => {
    loadTenants();
  }, [loadTenants]);

  async function handleRegister() {
    setErrorMsg(null);

    if (!selectedTenantId) {
      setErrorMsg("Pilih perusahaan ekspedisi terlebih dahulu.");
      return;
    }

    if (
      !name.trim() ||
      !email.trim() ||
      !password ||
      !phone.trim() ||
      !vehicleInfo.trim() ||
      !licenseNumber.trim()
    ) {
      setErrorMsg("Seluruh kolom pendaftaran wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerCourier({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim(),
        tenantId: selectedTenantId,
        vehicleInfo: vehicleInfo.trim(),
        licenseNumber: licenseNumber.trim(),
      });

      setAuthNotice(
        res.message ||
          "Pendaftaran berhasil. Akun Anda menunggu verifikasi Super Admin sebelum dapat masuk."
      );
      router.replace("/(auth)/login");
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMsg(error.message);
      } else {
        setErrorMsg("Gagal mengirim pendaftaran. Silakan coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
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
          {/* Back Action */}
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.backRow}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
            <Text style={styles.backText}>Kembali</Text>
          </Pressable>

          <View style={styles.headingBlock}>
            <Text style={styles.title}>Daftar Mitra Kurir</Text>
            <Text style={styles.subtitle}>
              Lengkapi data diri dan kendaraan Anda untuk proses verifikasi
              platform.
            </Text>
          </View>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Ionicons
                name="alert-circle"
                size={18}
                color={COLORS.roseText}
                style={styles.bannerIcon}
              />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {/* Tenant Selection */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Perusahaan Ekspedisi</Text>

            {loadingTenants ? (
              <View style={styles.tenantLoadingBox}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.tenantLoadingText}>
                  Memuat daftar ekspedisi...
                </Text>
              </View>
            ) : tenantsError ? (
              <View style={styles.tenantErrorBox}>
                <Text style={styles.tenantErrorText}>{tenantsError}</Text>
                <Pressable onPress={loadTenants} style={styles.retryPill}>
                  <Text style={styles.retryPillText}>Muat Ulang</Text>
                </Pressable>
              </View>
            ) : tenants.length === 0 ? (
              <Text style={styles.emptyTenantText}>
                Belum ada ekspedisi aktif tersedia.
              </Text>
            ) : (
              <View style={styles.tenantList}>
                {tenants.map((tenant) => {
                  const selected = selectedTenantId === tenant.id;
                  return (
                    <Pressable
                      key={tenant.id}
                      onPress={() => setSelectedTenantId(tenant.id)}
                      style={[
                        styles.tenantOption,
                        selected && styles.tenantOptionSelected,
                      ]}
                    >
                      <View style={styles.tenantInfo}>
                        <Text
                          style={[
                            styles.tenantName,
                            selected && styles.tenantNameSelected,
                          ]}
                        >
                          {tenant.name}
                        </Text>
                        <View
                          style={[
                            styles.prefixBadge,
                            selected && styles.prefixBadgeSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.prefixBadgeText,
                              selected && styles.prefixBadgeTextSelected,
                            ]}
                          >
                            {tenant.codePrefix}
                          </Text>
                        </View>
                      </View>
                      <Ionicons
                        name={
                          selected
                            ? "checkmark-circle"
                            : "ellipse-outline"
                        }
                        size={20}
                        color={selected ? COLORS.primary : COLORS.textMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.formStack}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nama Lengkap</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                onFocus={() => setFocusedField("name")}
                onBlur={() => setFocusedField(null)}
                placeholder="Contoh: Rizky Pratama"
                placeholderTextColor={COLORS.textMuted}
                editable={!submitting}
                style={[
                  styles.input,
                  focusedField === "name" && styles.inputFocused,
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                placeholder="nama@email.com"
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
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField("password")}
                onBlur={() => setFocusedField(null)}
                placeholder="Minimal 6 karakter"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
                autoCapitalize="none"
                editable={!submitting}
                style={[
                  styles.input,
                  focusedField === "password" && styles.inputFocused,
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nomor HP / WhatsApp</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                onFocus={() => setFocusedField("phone")}
                onBlur={() => setFocusedField(null)}
                placeholder="0812xxxxxxxx"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="phone-pad"
                editable={!submitting}
                style={[
                  styles.input,
                  focusedField === "phone" && styles.inputFocused,
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Jenis &amp; Plat Kendaraan</Text>
              <TextInput
                value={vehicleInfo}
                onChangeText={setVehicleInfo}
                onFocus={() => setFocusedField("vehicleInfo")}
                onBlur={() => setFocusedField(null)}
                placeholder="Motor - B 4123 XYZ"
                placeholderTextColor={COLORS.textMuted}
                editable={!submitting}
                style={[
                  styles.input,
                  focusedField === "vehicleInfo" && styles.inputFocused,
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nomor SIM</Text>
              <TextInput
                value={licenseNumber}
                onChangeText={setLicenseNumber}
                onFocus={() => setFocusedField("licenseNumber")}
                onBlur={() => setFocusedField(null)}
                placeholder="SIM-C-998123"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="characters"
                editable={!submitting}
                style={[
                  styles.input,
                  focusedField === "licenseNumber" && styles.inputFocused,
                ]}
              />
            </View>

            <Pressable
              onPress={handleRegister}
              disabled={submitting || loadingTenants}
              style={({ pressed }) => [
                styles.primaryButton,
                (submitting || loadingTenants) && styles.buttonDisabled,
                pressed && !submitting && styles.primaryButtonPressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.primaryButtonText}>Kirim Pendaftaran</Text>
              )}
            </Pressable>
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
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 36,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 18,
    alignSelf: "flex-start",
  },
  backText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  headingBlock: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: COLORS.roseSoft,
    borderRadius: 12,
    padding: 13,
    marginBottom: 16,
  },
  bannerIcon: {
    marginRight: 9,
    marginTop: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.roseText,
  },
  formStack: {
    gap: 15,
    marginTop: 16,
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
  tenantLoadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
  },
  tenantLoadingText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  tenantErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.roseSoft,
  },
  tenantErrorText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.roseText,
  },
  retryPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.white,
  },
  retryPillText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  emptyTenantText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  tenantList: {
    gap: 8,
  },
  tenantOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: "transparent",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: COLORS.surface,
  },
  tenantOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  tenantInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  tenantName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  tenantNameSelected: {
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  prefixBadge: {
    backgroundColor: COLORS.white,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  prefixBadgeSelected: {
    backgroundColor: COLORS.primary,
  },
  prefixBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  prefixBadgeTextSelected: {
    color: COLORS.white,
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
  inputFocused: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.background,
  },
  primaryButton: {
    marginTop: 8,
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
});
