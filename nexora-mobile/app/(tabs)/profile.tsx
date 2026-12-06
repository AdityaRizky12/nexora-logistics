import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useToast } from "@/components/toast-banner";
import { useAuth } from "@/context/auth-context";
import { API_BASE_URL } from "@/lib/api";
import { ACCOUNT_STATUS_LABEL, COLORS } from "@/theme/colors";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "KR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function ProfileScreen() {
  const { user, refreshProfile, signOut } = useAuth();
  const { showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [confirmLogoutVisible, setConfirmLogoutVisible] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshProfile();
      showToast({
        type: "success",
        message: "Profil kurir berhasil disinkronkan.",
      });
    } catch {
      // 401 automatically logs out via AuthContext
    } finally {
      setRefreshing(false);
    }
  }

  const statusLabel = user
    ? ACCOUNT_STATUS_LABEL[user.status]
    : ACCOUNT_STATUS_LABEL.ACTIVE;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      {/* Pure White Native Top Header */}
      <View style={styles.topHeader}>
        <Text style={styles.screenTitle}>Profil Saya</Text>
        <Pressable
          onPress={handleRefresh}
          disabled={refreshing}
          style={({ pressed }) => [
            styles.syncAction,
            pressed && styles.btnPressed,
          ]}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons
              name="refresh-outline"
              size={16}
              color={COLORS.primary}
            />
          )}
          <Text style={styles.syncText}>Sinkron</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollBg}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Clean White Identity Header Card */}
        <View style={styles.identityBlock}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {getInitials(user?.name ?? "Kurir")}
            </Text>
          </View>

          <View style={styles.identityBody}>
            <View style={styles.nameRow}>
              <Text style={styles.nameText} numberOfLines={1}>
                {user?.name ?? "-"}
              </Text>
              <View style={styles.activeBadge}>
                <View style={styles.activeDot} />
                <Text style={styles.activeText}>{statusLabel}</Text>
              </View>
            </View>
            <Text style={styles.emailText} numberOfLines={1}>
              {user?.email ?? "-"}
            </Text>
            <Text style={styles.phoneText}>
              {user?.phone ?? "Nomor HP belum tercatat"}
            </Text>
          </View>
        </View>

        {/* Settings List Group: Ekspedisi */}
        <Text style={styles.groupLabel}>Ekspedisi</Text>
        <View style={styles.listGroup}>
          <View style={styles.listRow}>
            <View style={styles.rowLeft}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="business-outline"
                  size={17}
                  color={COLORS.textSecondary}
                />
              </View>
              <Text style={styles.rowLabel}>Perusahaan</Text>
            </View>
            <Text style={styles.rowValue} numberOfLines={1}>
              {user?.tenant?.name ?? "Belum terhubung"}
            </Text>
          </View>

          <View style={styles.hairlineDivider} />

          <View style={styles.listRow}>
            <View style={styles.rowLeft}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="pricetag-outline"
                  size={17}
                  color={COLORS.textSecondary}
                />
              </View>
              <Text style={styles.rowLabel}>Kode Prefix</Text>
            </View>
            <View style={styles.prefixChip}>
              <Text style={styles.prefixText}>
                {user?.tenant?.codePrefix ?? "-"}
              </Text>
            </View>
          </View>
        </View>

        {/* Settings List Group: Armada & Dokumen */}
        <Text style={styles.groupLabel}>Armada &amp; Dokumen</Text>
        <View style={styles.listGroup}>
          <View style={styles.listRow}>
            <View style={styles.rowLeft}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="bicycle-outline"
                  size={17}
                  color={COLORS.textSecondary}
                />
              </View>
              <Text style={styles.rowLabel}>Kendaraan</Text>
            </View>
            <Text style={styles.rowValue} numberOfLines={1}>
              {user?.vehicleInfo ?? "Belum tercatat"}
            </Text>
          </View>

          <View style={styles.hairlineDivider} />

          <View style={styles.listRow}>
            <View style={styles.rowLeft}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="card-outline"
                  size={17}
                  color={COLORS.textSecondary}
                />
              </View>
              <Text style={styles.rowLabel}>Nomor SIM</Text>
            </View>
            <Text style={styles.rowValueMono}>
              {user?.licenseNumber ?? "Belum tercatat"}
            </Text>
          </View>
        </View>

        {/* Settings List Group: Koneksi */}
        <Text style={styles.groupLabel}>Koneksi</Text>
        <View style={styles.listGroup}>
          <View style={styles.listRow}>
            <View style={styles.rowLeft}>
              <View style={styles.iconBox}>
                <Ionicons
                  name="server-outline"
                  size={17}
                  color={COLORS.textSecondary}
                />
              </View>
              <Text style={styles.rowLabel}>Server API</Text>
            </View>
            <Text style={styles.endpointValue} numberOfLines={1}>
              {API_BASE_URL}
            </Text>
          </View>
        </View>

        {/* Soft Logout Button */}
        <Pressable
          onPress={() => setConfirmLogoutVisible(true)}
          style={({ pressed }) => [
            styles.logoutBtn,
            pressed && styles.logoutBtnPressed,
          ]}
        >
          <Ionicons name="log-out-outline" size={18} color={COLORS.roseText} />
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>
      </ScrollView>

      {/* Clean Logout Confirmation Sheet */}
      <Modal
        visible={confirmLogoutVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmLogoutVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setConfirmLogoutVisible(false)}
        >
          <Pressable
            style={styles.confirmSheet}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.confirmTitle}>Keluar dari Akun Kurir?</Text>
            <Text style={styles.confirmDesc}>
              Anda perlu masuk kembali untuk melanjutkan pemindaian dan
              pengantaran paket.
            </Text>

            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => {
                  setConfirmLogoutVisible(false);
                  signOut();
                }}
                style={({ pressed }) => [
                  styles.confirmDangerBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.confirmDangerText}>Ya, Keluar</Text>
              </Pressable>

              <Pressable
                onPress={() => setConfirmLogoutVisible(false)}
                style={({ pressed }) => [
                  styles.confirmCancelBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.confirmCancelText}>Batal</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topHeader: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  syncAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
  },
  btnPressed: {
    opacity: 0.85,
  },
  syncText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  scrollBg: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 34,
  },
  identityBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.primary,
  },
  identityBody: {
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  nameText: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.emerald,
  },
  activeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.emeraldText,
  },
  emailText: {
    marginTop: 3,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  phoneText: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
    fontVariant: ["tabular-nums"],
  },
  groupLabel: {
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  listGroup: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    paddingHorizontal: 14,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 13,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.textPrimary,
  },
  rowValue: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
    textAlign: "right",
    flexShrink: 1,
  },
  rowValueMono: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  prefixChip: {
    backgroundColor: COLORS.primaryTint,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  prefixText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.primary,
    fontVariant: ["tabular-nums"],
  },
  endpointValue: {
    flex: 1,
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.textMuted,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  hairlineDivider: {
    height: 1,
    backgroundColor: COLORS.hairline,
    marginLeft: 42,
  },
  logoutBtn: {
    marginTop: 22,
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.roseSoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutBtnPressed: {
    opacity: 0.85,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.roseText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24, 24, 27, 0.45)",
    justifyContent: "flex-end",
  },
  confirmSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D4D4D8",
    marginBottom: 14,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  confirmDesc: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  confirmActions: {
    marginTop: 18,
    gap: 10,
  },
  confirmDangerBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.rose,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmDangerText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.white,
  },
  confirmCancelBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmCancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
});
