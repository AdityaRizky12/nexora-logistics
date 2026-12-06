import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SkeletonCardList } from "@/components/skeleton-card";
import { useToast } from "@/components/toast-banner";
import { useAuth } from "@/context/auth-context";
import { ApiError, fetchCourierShipments } from "@/lib/api";
import type { MobileShipmentItem } from "@/lib/types";
import {
  CARD_SHADOW,
  COLORS,
  SHIPMENT_STATUS_UI,
  TRANSPORT_MODE_LABEL,
} from "@/theme/colors";

type TaskTab = "active" | "history";

const AUTO_POLL_INTERVAL_MS = 10_000;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "KR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D+/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export default function ShipmentsTaskScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{
    tab?: string | string[];
    refreshAt?: string | string[];
  }>();

  const paramTabRaw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const paramRefreshRaw = Array.isArray(params.refreshAt)
    ? params.refreshAt[0]
    : params.refreshAt;

  const [activeTab, setActiveTab] = useState<TaskTab>(
    paramTabRaw === "history" ? "history" : "active"
  );
  const [shipments, setShipments] = useState<MobileShipmentItem[]>([]);
  const [counts, setCounts] = useState({
    activeCount: 0,
    completedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [contactTarget, setContactTarget] = useState<MobileShipmentItem | null>(
    null
  );
  const [proofPreview, setProofPreview] = useState<{
    trackingNumber: string;
    uri: string;
  } | null>(null);

  const onlinePulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(onlinePulse, {
          toValue: 0.4,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(onlinePulse, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [onlinePulse]);

  const latestRequestIdRef = useRef(0);
  const lastHandledNavRef = useRef<string | null>(null);

  const loadShipments = useCallback(
    async (
      tabToLoad: TaskTab,
      options: { isPullRefresh?: boolean; silent?: boolean } = {}
    ) => {
      const { isPullRefresh = false, silent = false } = options;
      const requestId = ++latestRequestIdRef.current;

      if (isPullRefresh) {
        setRefreshing(true);
      }
      if (!silent) {
        setErrorMsg(null);
      }

      try {
        const res = await fetchCourierShipments(tabToLoad);
        if (requestId !== latestRequestIdRef.current) return;

        setShipments(res.shipments);
        setCounts({
          activeCount: res.activeCount,
          completedCount: res.completedCount,
        });
        setErrorMsg(null);
      } catch (error) {
        if (requestId !== latestRequestIdRef.current) return;

        if (!silent) {
          setErrorMsg(
            error instanceof ApiError
              ? error.message
              : "Gagal memuat daftar tugas pengiriman."
          );
        }
      } finally {
        if (requestId === latestRequestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!paramTabRaw && !paramRefreshRaw) return;
    const navKey = `${paramTabRaw ?? ""}:${paramRefreshRaw ?? ""}`;
    if (lastHandledNavRef.current === navKey) return;
    lastHandledNavRef.current = navKey;

    const targetTab: TaskTab = paramTabRaw === "history" ? "history" : "active";
    setActiveTab(targetTab);
    setLoading(true);
    loadShipments(targetTab, { silent: false });
  }, [loadShipments, paramRefreshRaw, paramTabRaw]);

  useFocusEffect(
    useCallback(() => {
      loadShipments(activeTab, { silent: false });

      const intervalId = setInterval(() => {
        loadShipments(activeTab, { silent: true });
      }, AUTO_POLL_INTERVAL_MS);

      return () => {
        clearInterval(intervalId);
      };
    }, [activeTab, loadShipments])
  );

  function handleTabChange(nextTab: TaskTab) {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setLoading(true);
    loadShipments(nextTab);
  }

  async function openContactUrl(url: string, fallbackError: string) {
    setContactTarget(null);
    try {
      await Linking.openURL(url);
    } catch {
      showToast({ type: "error", message: fallbackError });
    }
  }

  function handleOpenWhatsApp(shipment: MobileShipmentItem) {
    const rawPhone = shipment.receiverPhone?.trim();
    if (!rawPhone) {
      setContactTarget(null);
      showToast({ type: "error", message: "Nomor HP penerima tidak tercatat." });
      return;
    }

    const waNumber = normalizeWhatsAppPhone(rawPhone);
    const waText = encodeURIComponent(
      `Halo ${shipment.receiverName}, saya kurir ${
        user?.tenant?.name ?? "Nexora"
      } untuk pengiriman resi ${shipment.trackingNumber}.`
    );
    openContactUrl(
      `https://wa.me/${waNumber}?text=${waText}`,
      "Aplikasi WhatsApp tidak tersedia di perangkat ini."
    );
  }

  function handleOpenCall(shipment: MobileShipmentItem) {
    const rawPhone = shipment.receiverPhone?.trim();
    if (!rawPhone) {
      setContactTarget(null);
      showToast({
        type: "error",
        message: "Nomor telepon penerima tidak tercatat.",
      });
      return;
    }
    openContactUrl(
      `tel:${rawPhone}`,
      "Tidak dapat memulai panggilan telepon dari perangkat ini."
    );
  }

  function handleOpenScan(trackingNumber?: string) {
    if (trackingNumber) {
      router.push({
        pathname: "/(tabs)/scan",
        params: { awb: trackingNumber },
      });
      return;
    }
    router.navigate("/(tabs)/scan");
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      {/* Clean Pure White Top Bar */}
      <View style={styles.topHeader}>
        <View style={styles.topBarRow}>
          <View style={styles.profileLeft}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {getInitials(user?.name ?? "Kurir")}
              </Text>
            </View>
            <View style={styles.profileTextWrap}>
              <Text style={styles.courierName} numberOfLines={1}>
                {user?.name ?? "Mitra Kurir"}
              </Text>
              <Text style={styles.tenantSubtext} numberOfLines={1}>
                {user?.tenant?.name ?? "Nexora Logistics"}
              </Text>
            </View>
          </View>

          <View style={styles.onlineStatusWrap}>
            <Animated.View
              style={[styles.onlineDot, { opacity: onlinePulse }]}
            />
            <Text style={styles.onlineText}>Online</Text>
          </View>
        </View>

        {/* Minimalist 1-Row Metric Strip */}
        <View style={styles.summaryStrip}>
          <View style={styles.summaryHalf}>
            <Text style={styles.summaryLabel}>Paket Aktif</Text>
            <Text style={styles.summaryValue}>{counts.activeCount}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryHalf}>
            <Text style={styles.summaryLabel}>Selesai Hari Ini</Text>
            <Text style={[styles.summaryValue, styles.summaryValueSuccess]}>
              {counts.completedCount}
            </Text>
          </View>
        </View>

        {/* Underline Tabs */}
        <View style={styles.tabsBar}>
          <Pressable
            onPress={() => handleTabChange("active")}
            style={styles.tabItem}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === "active" && styles.tabLabelActive,
              ]}
            >
              Berjalan ({counts.activeCount})
            </Text>
            {activeTab === "active" ? <View style={styles.tabIndicator} /> : null}
          </Pressable>

          <Pressable
            onPress={() => handleTabChange("history")}
            style={styles.tabItem}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === "history" && styles.tabLabelActive,
              ]}
            >
              Riwayat ({counts.completedCount})
            </Text>
            {activeTab === "history" ? (
              <View style={styles.tabIndicator} />
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Main List Canvas */}
      <View style={styles.canvas}>
        {errorMsg ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.roseText} />
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable
              onPress={() => loadShipments(activeTab)}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Muat Ulang</Text>
            </Pressable>
          </View>
        ) : null}

        {loading ? (
          <SkeletonCardList count={3} />
        ) : (
          <FlatList
            data={shipments}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() =>
                  loadShipments(activeTab, { isPullRefresh: true })
                }
                tintColor={COLORS.primary}
              />
            }
            ListEmptyComponent={
              activeTab === "active" ? (
                <View style={styles.emptyContainer}>
                  <Image
                    source={require("../../assets/courier-hero.png.jpg")}
                    style={styles.emptyHeroImage}
                    resizeMode="contain"
                  />
                  <Text style={styles.emptyTitle}>Belum Ada Paket Aktif</Text>
                  <Text style={styles.emptySubtitle}>
                    Pindai QR pada label paket untuk mulai mengantar dan
                    memperbarui status pengiriman.
                  </Text>
                  <Pressable
                    onPress={() => handleOpenScan()}
                    style={({ pressed }) => [
                      styles.emptyCtaBtn,
                      pressed && styles.primaryBtnPressed,
                    ]}
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={18}
                      color={COLORS.white}
                    />
                    <Text style={styles.emptyCtaText}>Mulai Scan QR</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.emptyContainer}>
                  <View style={styles.emptyHistoryCircle}>
                    <Ionicons
                      name="checkmark-done-outline"
                      size={30}
                      color={COLORS.textMuted}
                    />
                  </View>
                  <Text style={styles.emptyTitle}>
                    Belum Ada Riwayat Selesai
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    Pengiriman yang sudah Anda selesaikan akan muncul di sini.
                  </Text>
                </View>
              )
            }
            renderItem={({ item }) => {
              const statusUi = SHIPMENT_STATUS_UI[item.status];
              const isDelivered = item.status === "DELIVERED";
              const proofPhoto = item.proofPhotoUrl ?? item.podImageUrl;

              return (
                <View style={styles.parcelCard}>
                  {/* Top Row: Subtle AWB & Single Status Pill */}
                  <View style={styles.cardTopRow}>
                    <Text style={styles.awbMuted}>
                      {item.trackingNumber} ·{" "}
                      {TRANSPORT_MODE_LABEL[item.transportMode]}
                    </Text>

                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: statusUi.bg },
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: statusUi.dot },
                        ]}
                      />
                      <Text
                        style={[styles.statusText, { color: statusUi.text }]}
                      >
                        {statusUi.label}
                      </Text>
                    </View>
                  </View>

                  {/* Primary Focus: Destination City & Receiver Name */}
                  <Text style={styles.primaryFocusTitle}>
                    {item.destCity} · {item.receiverName}
                  </Text>

                  {/* Clean Vertical Route Indicator */}
                  <View style={styles.routeTimeline}>
                    <View style={styles.routeStep}>
                      <View style={styles.routeDotsCol}>
                        <View style={styles.dotOrigin} />
                        <View style={styles.dotLine} />
                      </View>
                      <Text style={styles.originCityText}>
                        Asal: {item.originCity}
                      </Text>
                    </View>

                    <View style={styles.routeStep}>
                      <View style={styles.routeDotsCol}>
                        <View style={styles.dotDest} />
                      </View>
                      <View style={styles.destBody}>
                        <Text style={styles.destAddressText} numberOfLines={2}>
                          {item.receiverAddress}
                        </Text>
                        <Text style={styles.metaWeightText}>
                          Berat {item.weightKg} kg
                        </Text>
                      </View>
                    </View>
                  </View>

                  {isDelivered && proofPhoto ? (
                    <Pressable
                      onPress={() =>
                        setProofPreview({
                          trackingNumber: item.trackingNumber,
                          uri: proofPhoto,
                        })
                      }
                      style={({ pressed }) => [
                        styles.proofLinkRow,
                        pressed && styles.outlinePressed,
                      ]}
                    >
                      <Ionicons
                        name="camera-outline"
                        size={14}
                        color={COLORS.primary}
                      />
                      <Text style={styles.proofLinkText}>Ada Foto Bukti</Text>
                    </Pressable>
                  ) : null}

                  {/* Bottom Hairline + 2 Clean Action Buttons */}
                  <View style={styles.cardFooter}>
                    <Pressable
                      onPress={() => setContactTarget(item)}
                      style={({ pressed }) => [
                        styles.contactBtn,
                        pressed && styles.outlinePressed,
                      ]}
                    >
                      <Ionicons
                        name="call-outline"
                        size={15}
                        color={COLORS.textPrimary}
                      />
                      <Text style={styles.contactBtnText}>Hubungi</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleOpenScan(item.trackingNumber)}
                      style={({ pressed }) => [
                        styles.updateBtn,
                        isDelivered && styles.detailBtnDark,
                        pressed &&
                          (isDelivered
                            ? styles.darkBtnPressed
                            : styles.primaryBtnPressed),
                      ]}
                    >
                      <Ionicons
                        name={isDelivered ? "eye-outline" : "qr-code-outline"}
                        size={15}
                        color={COLORS.white}
                      />
                      <Text style={styles.updateBtnText}>
                        {isDelivered ? "Lihat Detail" : "Update Status"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>

      {/* Clean Contact Sheet Modal */}
      <Modal
        visible={contactTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setContactTarget(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setContactTarget(null)}
        >
          <Pressable
            style={styles.contactSheet}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.contactTitle}>
              Hubungi {contactTarget?.receiverName}
            </Text>
            <Text style={styles.contactPhone}>
              {contactTarget?.receiverPhone ?? "-"}
            </Text>

            <View style={styles.contactActions}>
              <Pressable
                onPress={() =>
                  contactTarget && handleOpenWhatsApp(contactTarget)
                }
                style={({ pressed }) => [
                  styles.contactWhatsappBtn,
                  pressed && styles.btnFadePressed,
                ]}
              >
                <Ionicons
                  name="logo-whatsapp"
                  size={18}
                  color={COLORS.white}
                />
                <Text style={styles.contactWhatsappText}>Chat WhatsApp</Text>
              </Pressable>

              <Pressable
                onPress={() => contactTarget && handleOpenCall(contactTarget)}
                style={({ pressed }) => [
                  styles.contactCallBtn,
                  pressed && styles.outlinePressed,
                ]}
              >
                <Ionicons
                  name="call-outline"
                  size={18}
                  color={COLORS.textPrimary}
                />
                <Text style={styles.contactCallText}>Telepon Langsung</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Proof Photo Preview Modal */}
      <Modal
        visible={proofPreview !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setProofPreview(null)}
      >
        <Pressable
          style={styles.previewBackdrop}
          onPress={() => setProofPreview(null)}
        >
          <Pressable
            style={styles.previewCard}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.previewHeader}>
              <Text style={styles.previewTitle}>
                Bukti Pengiriman · {proofPreview?.trackingNumber}
              </Text>
              <Pressable
                onPress={() => setProofPreview(null)}
                hitSlop={8}
                style={styles.previewCloseBtn}
              >
                <Ionicons name="close" size={18} color={COLORS.textPrimary} />
              </Pressable>
            </View>
            {proofPreview ? (
              <Image
                source={{ uri: proofPreview.uri }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            ) : null}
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
    paddingTop: 10,
  },
  topBarRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  profileLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    flex: 1,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.primary,
  },
  profileTextWrap: {
    flex: 1,
  },
  courierName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  tenantSubtext: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  onlineStatusWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.emerald,
  },
  onlineText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.emeraldText,
  },
  summaryStrip: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  summaryHalf: {
    flex: 1,
    alignItems: "center",
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.hairline,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  summaryValue: {
    marginTop: 2,
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  summaryValueSuccess: {
    color: COLORS.emerald,
  },
  tabsBar: {
    marginTop: 12,
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 11,
    position: "relative",
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  tabIndicator: {
    position: "absolute",
    bottom: 0,
    left: 24,
    right: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
  canvas: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  errorBox: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.roseSoft,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.roseText,
  },
  retryButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.white,
  },
  retryButtonText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  emptyContainer: {
    marginTop: 12,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: "center",
    ...CARD_SHADOW,
  },
  emptyHeroImage: {
    width: 168,
    height: 168,
  },
  emptyHistoryCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  emptySubtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    color: COLORS.textSecondary,
  },
  emptyCtaBtn: {
    marginTop: 18,
    height: 48,
    paddingHorizontal: 22,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.white,
  },
  parcelCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    ...CARD_SHADOW,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  awbMuted: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    fontVariant: ["tabular-nums"],
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  primaryFocusTitle: {
    marginTop: 10,
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  routeTimeline: {
    marginTop: 12,
  },
  routeStep: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  routeDotsCol: {
    width: 12,
    alignItems: "center",
    paddingTop: 4,
  },
  dotOrigin: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.textMuted,
  },
  dotLine: {
    width: 1.5,
    height: 16,
    backgroundColor: COLORS.hairline,
    marginVertical: 2,
  },
  dotDest: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  originCityText: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  destBody: {
    flex: 1,
  },
  destAddressText: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  metaWeightText: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    fontVariant: ["tabular-nums"],
  },
  proofLinkRow: {
    marginTop: 10,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  proofLinkText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  cardFooter: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.hairline,
    flexDirection: "row",
    gap: 10,
  },
  contactBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    backgroundColor: COLORS.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  outlinePressed: {
    backgroundColor: COLORS.surface,
  },
  contactBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  updateBtn: {
    flex: 1.3,
    height: 40,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  detailBtnDark: {
    backgroundColor: COLORS.charcoal,
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  darkBtnPressed: {
    backgroundColor: COLORS.charcoalMuted,
  },
  btnFadePressed: {
    opacity: 0.9,
  },
  updateBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24, 24, 27, 0.45)",
    justifyContent: "flex-end",
  },
  contactSheet: {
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
  contactTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  contactPhone: {
    marginTop: 3,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
    fontVariant: ["tabular-nums"],
  },
  contactActions: {
    marginTop: 16,
    gap: 10,
  },
  contactWhatsappBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  contactWhatsappText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.white,
  },
  contactCallBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  contactCallText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24, 24, 27, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  previewCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    overflow: "hidden",
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  previewTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  previewCloseBtn: {
    padding: 4,
  },
  previewImage: {
    width: "100%",
    height: 360,
    backgroundColor: COLORS.charcoal,
  },
});
