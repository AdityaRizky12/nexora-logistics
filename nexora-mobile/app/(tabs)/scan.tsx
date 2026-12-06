import { Ionicons } from "@expo/vector-icons";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from "expo-camera";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useToast } from "@/components/toast-banner";
import {
  ApiError,
  lookupScanShipment,
  submitScanAction,
} from "@/lib/api";
import type {
  MobileScanAction,
  MobileScanActionOption,
  MobileScanShipmentDetail,
} from "@/lib/types";
import {
  CARD_SHADOW,
  COLORS,
  SHIPMENT_STATUS_UI,
  TRANSPORT_MODE_LABEL,
} from "@/theme/colors";

const QUICK_ISSUE_CHIPS = [
  "Alamat tidak ditemukan",
  "Penerima tidak di tempat",
  "Cuaca / Akses terhambat",
] as const;

const SCAN_FRAME_SIZE = 216;

export default function ScanScreen() {
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ awb?: string | string[] }>();
  const [permission, requestPermission] = useCameraPermissions();

  const [isScreenFocused, setIsScreenFocused] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [manualAwb, setManualAwb] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Slide-up bottom sheet state
  const [sheetVisible, setSheetVisible] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupErrorCode, setLookupErrorCode] = useState<number | null>(null);
  const [scannedShipment, setScannedShipment] =
    useState<MobileScanShipmentDetail | null>(null);
  const [availableActions, setAvailableActions] = useState<
    MobileScanActionOption[]
  >([]);

  const [locationInput, setLocationInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [podCameraVisible, setPodCameraVisible] = useState(false);
  const [podTorchEnabled, setPodTorchEnabled] = useState(false);
  const [isCapturingPhoto, setIsCapturingPhoto] = useState(false);
  const [podPhotoDataUri, setPodPhotoDataUri] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] =
    useState<MobileScanAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const podCameraRef = useRef<CameraView | null>(null);
  const lastHandledParamRef = useRef<string | null>(null);
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => {
        setIsScreenFocused(false);
        setTorchEnabled(false);
      };
    }, [])
  );

  // Animated vertical scan laser inside viewfinder
  useEffect(() => {
    const cameraRunning =
      isScreenFocused && !sheetVisible && permission?.granted;
    if (!cameraRunning) {
      scanLineAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 1700,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 1700,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [isScreenFocused, permission?.granted, scanLineAnim, sheetVisible]);

  const closeBottomSheet = useCallback(() => {
    setPodCameraVisible(false);
    setPodTorchEnabled(false);
    setPodPhotoDataUri(null);
    setSheetVisible(false);
    setScannedShipment(null);
    setAvailableActions([]);
    setLookupError(null);
    setLookupErrorCode(null);
    setActionError(null);
    setNotesInput("");
    setLocationInput("");
  }, []);

  const handleLookupAwb = useCallback(async (rawAwb: string) => {
    const cleanAwb = rawAwb.trim();
    if (!cleanAwb) {
      showToast({
        type: "info",
        message: "Masukkan atau pindai nomor resi terlebih dahulu.",
      });
      return;
    }

    setIsLookingUp(true);
    setLookupError(null);
    setLookupErrorCode(null);
    setActionError(null);

    try {
      const result = await lookupScanShipment(cleanAwb);
      const mergedShipment: MobileScanShipmentDetail = {
        ...result.shipment,
        readyForCourier:
          result.shipment.readyForCourier ?? result.readyForCourier ?? true,
        adminStagesCompleted:
          result.shipment.adminStagesCompleted ?? result.adminStagesCompleted,
        adminStagesTotal:
          result.shipment.adminStagesTotal ?? result.adminStagesTotal,
        nextAdminStageLabel:
          result.shipment.nextAdminStageLabel ??
          result.nextAdminStageLabel ??
          null,
        blockedReason:
          result.shipment.blockedReason ?? result.blockedReason ?? null,
      };
      setScannedShipment(mergedShipment);
      setAvailableActions(result.availableActions ?? result.allowedActions ?? []);
      setManualAwb(mergedShipment.trackingNumber);

      const defaultCity =
        mergedShipment.status === "PENDING" ||
        mergedShipment.status === "VERIFIED"
          ? mergedShipment.originCity
          : mergedShipment.destCity;
      setLocationInput(defaultCity);
      setNotesInput("");
      setSheetVisible(true);
    } catch (error) {
      setScannedShipment(null);
      setAvailableActions([]);
      if (error instanceof ApiError) {
        setLookupError(error.message);
        setLookupErrorCode(error.status);
      } else {
        setLookupError("Gagal memeriksa nomor resi. Silakan coba lagi.");
        setLookupErrorCode(0);
      }
      setSheetVisible(true);
    } finally {
      setIsLookingUp(false);
    }
  }, [showToast]);

  useEffect(() => {
    const rawParam = Array.isArray(params.awb) ? params.awb[0] : params.awb;
    const trimmed = rawParam?.trim();

    if (!trimmed) {
      lastHandledParamRef.current = null;
      return;
    }

    if (lastHandledParamRef.current === trimmed) {
      return;
    }

    lastHandledParamRef.current = trimmed;
    setManualAwb(trimmed);
    handleLookupAwb(trimmed);
    router.setParams({ awb: undefined });
  }, [handleLookupAwb, params.awb]);

  function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (isLookingUp || sheetVisible) return;
    const rawData = result.data?.trim();
    if (!rawData) return;

    if (Platform.OS !== "web") {
      Vibration.vibrate(60);
    }

    const trackMatch = rawData.match(/\/track\/([^/?#]+)/i);
    const extractedAwb = trackMatch?.[1]
      ? decodeURIComponent(trackMatch[1]).trim()
      : rawData;

    setManualAwb(extractedAwb);
    handleLookupAwb(extractedAwb);
  }

  async function handleOpenPodCamera() {
    if (!permission?.granted) {
      const grantedResult = await requestPermission();
      if (!grantedResult.granted) {
        showToast({
          type: "error",
          message:
            "Izin kamera diperlukan untuk mengambil foto bukti pengiriman.",
        });
        return;
      }
    }
    setActionError(null);
    setPodCameraVisible(true);
  }

  async function handleCapturePodPhoto() {
    if (!podCameraRef.current || isCapturingPhoto) return;

    setIsCapturingPhoto(true);
    try {
      const photo = await podCameraRef.current.takePictureAsync({
        quality: 0.45,
        base64: true,
      });

      if (!photo?.base64) {
        showToast({
          type: "error",
          message: "Gagal membaca gambar dari kamera. Silakan coba lagi.",
        });
        return;
      }

      const dataUri = `data:image/jpeg;base64,${photo.base64}`;
      setPodPhotoDataUri(dataUri);
      setPodCameraVisible(false);
      setPodTorchEnabled(false);

      if (Platform.OS !== "web") {
        Vibration.vibrate(40);
      }
    } catch {
      showToast({
        type: "error",
        message: "Gagal mengambil foto bukti pengiriman.",
      });
    } finally {
      setIsCapturingPhoto(false);
    }
  }

  async function handleSubmitAction(action: MobileScanAction) {
    if (!scannedShipment) return;

    if (action === "DELIVERED" && !podPhotoDataUri) {
      showToast({
        type: "error",
        message: "Ambil foto bukti paket terlebih dahulu sebelum menyelesaikan.",
      });
      return;
    }

    setSubmittingAction(action);
    setActionError(null);

    try {
      const response = await submitScanAction({
        awb: scannedShipment.trackingNumber,
        action,
        location: locationInput.trim() || undefined,
        notes: notesInput.trim() || undefined,
        ...(action === "DELIVERED" && podPhotoDataUri
          ? { proofPhoto: podPhotoDataUri }
          : {}),
      });

      if (Platform.OS !== "web") {
        Vibration.vibrate(60);
      }

      closeBottomSheet();
      setManualAwb("");
      showToast({
        type: "success",
        message:
          response.message ||
          `Paket ${scannedShipment.trackingNumber} berhasil diperbarui.`,
      });

      if (action === "PICKUP" || action === "OUT_FOR_DELIVERY") {
        router.replace({
          pathname: "/(tabs)",
          params: { tab: "active", refreshAt: String(Date.now()) },
        });
      } else if (action === "DELIVERED") {
        router.replace({
          pathname: "/(tabs)",
          params: { tab: "history", refreshAt: String(Date.now()) },
        });
      }
    } catch (error) {
      const errorMessage =
        error instanceof ApiError
          ? error.message
          : "Gagal memperbarui status paket. Silakan coba lagi.";
      setActionError(errorMessage);
      showToast({
        type: "error",
        message: errorMessage,
      });
    } finally {
      setSubmittingAction(null);
    }
  }

  const cameraActive = isScreenFocused && !sheetVisible && !isLookingUp;

  const isReadyForCourier =
    scannedShipment !== null
      ? (scannedShipment.readyForCourier ?? true)
      : false;

  const isUnclaimedPool =
    scannedShipment !== null &&
    isReadyForCourier &&
    scannedShipment.courierId === null &&
    scannedShipment.status !== "DELIVERED";

  const claimActionOption =
    availableActions.find((a) => a.action === "OUT_FOR_DELIVERY") ??
    availableActions.find((a) => a.action === "PICKUP") ??
    null;

  const canDeliver = availableActions.some((a) => a.action === "DELIVERED");
  const canOutForDelivery = availableActions.some(
    (a) => a.action === "OUT_FOR_DELIVERY"
  );
  const canReportIssue = availableActions.some((a) => a.action === "ISSUE");

  const scanLineTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [8, SCAN_FRAME_SIZE - 12],
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.container}>
          {/* Modern Top Title */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerTitle}>Pemindai QR Kurir</Text>
              <Text style={styles.headerSubtitle}>
                Scan label paket untuk klaim atau selesaikan pengantaran.
              </Text>
            </View>
          </View>

          {/* Viewfinder Area */}
          <View style={styles.cameraCard}>
            {!permission ? (
              <View style={styles.permissionBox}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.permissionText}>
                  Memeriksa izin kamera...
                </Text>
              </View>
            ) : !permission.granted ? (
              <View style={styles.permissionBox}>
                <View style={styles.permissionIconWrap}>
                  <Ionicons
                    name="camera-outline"
                    size={30}
                    color={COLORS.primary}
                  />
                </View>
                <Text style={styles.permissionTitle}>
                  Izin Kamera Diperlukan
                </Text>
                <Text style={styles.permissionText}>
                  Aktifkan kamera untuk memindai QR Code pada label paket secara
                  instan, atau gunakan input resi manual di bawah.
                </Text>
                <Pressable
                  onPress={requestPermission}
                  style={styles.permissionBtn}
                >
                  <Text style={styles.permissionBtnText}>Izinkan Kamera</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.cameraViewport}>
                {cameraActive ? (
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    facing="back"
                    enableTorch={torchEnabled}
                    barcodeScannerSettings={{
                      barcodeTypes: ["qr", "code128"],
                    }}
                    onBarcodeScanned={handleBarcodeScanned}
                  />
                ) : (
                  <View style={styles.pausedOverlay}>
                    <ActivityIndicator size="small" color={COLORS.white} />
                    <Text style={styles.pausedText}>Memproses resi...</Text>
                  </View>
                )}

                {/* Dark Scrim + Clear Center Window */}
                <View style={styles.scrimOverlay} pointerEvents="box-none">
                  {/* Top Bar Inside Viewfinder */}
                  <View style={styles.scrimTop}>
                    <View style={styles.cameraTopBar}>
                      <View style={styles.liveChip}>
                        <View style={styles.liveDot} />
                        <Text style={styles.liveText}>Live Scanner</Text>
                      </View>

                      <Pressable
                        onPress={() => setTorchEnabled((prev) => !prev)}
                        style={[
                          styles.flashBtn,
                          torchEnabled && styles.flashBtnActive,
                        ]}
                      >
                        <Ionicons
                          name={
                            torchEnabled ? "flashlight" : "flashlight-outline"
                          }
                          size={16}
                          color={torchEnabled ? COLORS.primary : COLORS.white}
                        />
                        <Text
                          style={[
                            styles.flashBtnText,
                            torchEnabled && styles.flashBtnTextActive,
                          ]}
                        >
                          {torchEnabled ? "Senter Aktif" : "Senter"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* Middle Row: Side Scrims + Transparent Aiming Window */}
                  <View style={styles.scrimMiddleRow}>
                    <View style={styles.scrimSide} />
                    <View style={styles.reticleBox}>
                      <View style={[styles.corner, styles.cornerTL]} />
                      <View style={[styles.corner, styles.cornerTR]} />
                      <View style={[styles.corner, styles.cornerBL]} />
                      <View style={[styles.corner, styles.cornerBR]} />

                      {cameraActive ? (
                        <Animated.View
                          style={[
                            styles.scanLine,
                            {
                              transform: [{ translateY: scanLineTranslateY }],
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                    <View style={styles.scrimSide} />
                  </View>

                  {/* Bottom Scrim with Hint */}
                  <View style={styles.scrimBottom}>
                    <Text style={styles.reticleHint}>
                      Arahkan kotak ke QR / Barcode label pengiriman
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Compact Manual Input Card */}
          <View style={styles.manualCard}>
            <Text style={styles.manualLabel}>Input Nomor Resi Manual</Text>
            <View style={styles.manualRow}>
              <TextInput
                value={manualAwb}
                onChangeText={setManualAwb}
                placeholder="Contoh: NXR-20261130-001"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!isLookingUp}
                returnKeyType="search"
                onSubmitEditing={() => handleLookupAwb(manualAwb)}
                style={styles.manualInput}
              />
              <Pressable
                onPress={() => handleLookupAwb(manualAwb)}
                disabled={isLookingUp}
                style={({ pressed }) => [
                  styles.searchBtn,
                  isLookingUp && styles.btnDisabled,
                  pressed && !isLookingUp && styles.searchBtnPressed,
                ]}
              >
                {isLookingUp ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <>
                    <Ionicons
                      name="search-outline"
                      size={16}
                      color={COLORS.white}
                    />
                    <Text style={styles.searchBtnText}>Cari</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Slide-Up Bottom Sheet Modal (swaps seamlessly to full-screen POD Camera) */}
      <Modal
        visible={sheetVisible}
        transparent={!podCameraVisible}
        animationType="slide"
        onRequestClose={() => {
          if (podCameraVisible) {
            setPodCameraVisible(false);
            setPodTorchEnabled(false);
          } else {
            closeBottomSheet();
          }
        }}
      >
        {podCameraVisible ? (
          <View style={styles.podCameraScreen}>
            <CameraView
              ref={podCameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={podTorchEnabled}
            />

            <SafeAreaView style={styles.podCameraOverlay} edges={["top", "bottom"]}>
              <View style={styles.podCameraTopBar}>
                <Pressable
                  onPress={() => {
                    setPodCameraVisible(false);
                    setPodTorchEnabled(false);
                  }}
                  style={styles.podCancelBtn}
                >
                  <Ionicons name="close" size={18} color={COLORS.white} />
                  <Text style={styles.podCancelText}>Batal</Text>
                </Pressable>

                <Pressable
                  onPress={() => setPodTorchEnabled((prev) => !prev)}
                  style={[
                    styles.flashBtn,
                    podTorchEnabled && styles.flashBtnActive,
                  ]}
                >
                  <Ionicons
                    name={
                      podTorchEnabled ? "flashlight" : "flashlight-outline"
                    }
                    size={16}
                    color={podTorchEnabled ? COLORS.primary : COLORS.white}
                  />
                  <Text
                    style={[
                      styles.flashBtnText,
                      podTorchEnabled && styles.flashBtnTextActive,
                    ]}
                  >
                    {podTorchEnabled ? "Senter Aktif" : "Senter"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.podCameraBottomBar}>
                <Text style={styles.podCameraHint}>
                  Foto paket di lokasi atau tangan penerima sebagai bukti POD
                </Text>

                <Pressable
                  onPress={handleCapturePodPhoto}
                  disabled={isCapturingPhoto}
                  accessibilityLabel="Ambil foto bukti pengiriman"
                  style={({ pressed }) => [
                    styles.shutterOuter,
                    pressed && !isCapturingPhoto && styles.shutterPressed,
                  ]}
                >
                  {isCapturingPhoto ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <View style={styles.shutterInner} />
                  )}
                </Pressable>
              </View>
            </SafeAreaView>
          </View>
        ) : (
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable style={styles.backdropDismiss} onPress={closeBottomSheet} />

          <View style={styles.bottomSheet}>
            <View style={styles.sheetHandle} />

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetScrollContent}
            >
              {lookupError ? (
                /* Error / Already Claimed Alert Card inside Bottom Sheet */
                <View style={styles.errorSheetContent}>
                  <View
                    style={[
                      styles.warningCard,
                      lookupErrorCode === 403 || lookupErrorCode === 409
                        ? styles.warningAmber
                        : styles.warningRose,
                    ]}
                  >
                    <Ionicons
                      name="alert-circle"
                      size={26}
                      color={
                        lookupErrorCode === 403 || lookupErrorCode === 409
                          ? COLORS.amberText
                          : COLORS.roseText
                      }
                    />
                    <Text
                      style={[
                        styles.warningTitle,
                        lookupErrorCode === 403 || lookupErrorCode === 409
                          ? styles.warningTitleAmber
                          : styles.warningTitleRose,
                      ]}
                    >
                      {lookupErrorCode === 403 || lookupErrorCode === 409
                        ? "Paket Tidak Dapat Diambil"
                        : "Resi Tidak Ditemukan"}
                    </Text>
                    <Text
                      style={[
                        styles.warningDesc,
                        lookupErrorCode === 403 || lookupErrorCode === 409
                          ? styles.warningDescAmber
                          : styles.warningDescRose,
                      ]}
                    >
                      {lookupError}
                    </Text>
                  </View>

                  <Pressable
                    onPress={closeBottomSheet}
                    style={({ pressed }) => [
                      styles.primarySheetBtn,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <Ionicons
                      name="scan-outline"
                      size={18}
                      color={COLORS.white}
                    />
                    <Text style={styles.primarySheetBtnText}>
                      Scan Paket Lain
                    </Text>
                  </Pressable>
                </View>
              ) : scannedShipment ? (
                <View style={styles.sheetStack}>
                  {/* Top: Ownership / Pool Status Badge + Big AWB + Prominent Route */}
                  <View style={styles.sheetTopBadges}>
                    {!isReadyForCourier &&
                    scannedShipment.status !== "DELIVERED" ? (
                      <View style={styles.blockedBadge}>
                        <Ionicons
                          name="time-outline"
                          size={13}
                          color={COLORS.amberText}
                        />
                        <Text style={styles.blockedBadgeText}>
                          Menunggu Proses Admin
                        </Text>
                      </View>
                    ) : isUnclaimedPool ? (
                      <View style={styles.poolBadge}>
                        <View style={styles.poolDot} />
                        <Text style={styles.poolBadgeText}>
                          Siap Diambil — Pool Hub
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.ownedBadge}>
                        <Ionicons
                          name="shield-checkmark"
                          size={13}
                          color={COLORS.emeraldText}
                        />
                        <Text style={styles.ownedBadgeText}>Paket Anda</Text>
                      </View>
                    )}

                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor:
                            SHIPMENT_STATUS_UI[scannedShipment.status].bg,
                          borderColor:
                            SHIPMENT_STATUS_UI[scannedShipment.status].border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor:
                              SHIPMENT_STATUS_UI[scannedShipment.status].dot,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusPillText,
                          {
                            color:
                              SHIPMENT_STATUS_UI[scannedShipment.status].text,
                          },
                        ]}
                      >
                        {SHIPMENT_STATUS_UI[scannedShipment.status].label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.awbMetaRow}>
                    <Text style={styles.sheetAwb}>
                      {scannedShipment.trackingNumber}
                    </Text>
                    <View style={styles.metaPill}>
                      <Text style={styles.metaPillText}>
                        {scannedShipment.weightKg} kg ·{" "}
                        {TRANSPORT_MODE_LABEL[scannedShipment.transportMode]}
                      </Text>
                    </View>
                  </View>

                  {/* Prominent Receiver & Full Destination Address Card */}
                  <View style={styles.receiverCard}>
                    <View style={styles.destBanner}>
                      <Ionicons
                        name="location"
                        size={16}
                        color={COLORS.primary}
                      />
                      <Text style={styles.destBannerCity}>
                        Tujuan: {scannedShipment.destCity}
                      </Text>
                      <Text style={styles.destBannerOrigin}>
                        (dari {scannedShipment.originCity})
                      </Text>
                    </View>

                    <Text style={styles.receiverAddress}>
                      {scannedShipment.receiverAddress}
                    </Text>

                    <View style={styles.receiverDivider} />

                    <View style={styles.receiverInlineRow}>
                      <Ionicons
                        name="person-outline"
                        size={14}
                        color={COLORS.textSecondary}
                      />
                      <Text style={styles.receiverTitle}>
                        {scannedShipment.receiverName}
                      </Text>
                      <Text style={styles.receiverPhone}>
                        · {scannedShipment.receiverPhone}
                      </Text>
                    </View>
                  </View>

                  {actionError ? (
                    <View style={styles.inlineError}>
                      <Ionicons
                        name="alert-circle"
                        size={16}
                        color={COLORS.roseText}
                      />
                      <Text style={styles.inlineErrorText}>{actionError}</Text>
                    </View>
                  ) : null}

                  {/* Contextual One-Tap Actions */}
                  {scannedShipment.status === "DELIVERED" ? (
                    <View style={styles.deliveredBox}>
                      <Ionicons
                        name="checkmark-done-circle"
                        size={26}
                        color={COLORS.emerald}
                      />
                      <Text style={styles.deliveredTitle}>
                        Paket Sudah Terkirim
                      </Text>
                      <Text style={styles.deliveredDesc}>
                        Pengiriman ini telah selesai dan tercatat di riwayat.
                      </Text>
                      <Pressable
                        onPress={closeBottomSheet}
                        style={({ pressed }) => [
                          styles.primarySheetBtn,
                          styles.deliveredCta,
                          pressed && styles.btnPressed,
                        ]}
                      >
                        <Text style={styles.primarySheetBtnText}>
                          Scan Paket Lain
                        </Text>
                      </Pressable>
                    </View>
                  ) : !isReadyForCourier ? (
                    <View style={styles.sheetActions}>
                      <View style={styles.blockedWarningBox}>
                        <View style={styles.blockedWarningHeader}>
                          <Ionicons
                            name="alert-circle"
                            size={18}
                            color={COLORS.amberText}
                          />
                          <Text style={styles.blockedWarningTitle}>
                            Belum Siap Diantar Kurir
                          </Text>
                        </View>
                        <Text style={styles.blockedWarningBody}>
                          {`Menunggu penyelesaian tahapan di Admin (Progres ${
                            scannedShipment.adminStagesCompleted ??
                            scannedShipment.currentStep
                          }/${scannedShipment.adminStagesTotal ?? 0}).${
                            scannedShipment.nextAdminStageLabel
                              ? ` Tahap berikutnya: ${scannedShipment.nextAdminStageLabel}.`
                              : ""
                          }`}
                        </Text>
                      </View>

                      <Pressable
                        onPress={closeBottomSheet}
                        style={({ pressed }) => [
                          styles.neutralScanBtn,
                          pressed && styles.outlinePressed,
                        ]}
                      >
                        <Ionicons
                          name="scan-outline"
                          size={17}
                          color={COLORS.textPrimary}
                        />
                        <Text style={styles.neutralScanBtnText}>
                          Scan Resi Lain
                        </Text>
                      </Pressable>
                    </View>
                  ) : isUnclaimedPool && claimActionOption ? (
                    /* Unclaimed Pool Hub Parcel */
                    <View style={styles.sheetActions}>
                      <Pressable
                        onPress={() =>
                          handleSubmitAction(claimActionOption.action)
                        }
                        disabled={submittingAction !== null}
                        style={({ pressed }) => [
                          styles.claimBigBtn,
                          submittingAction !== null && styles.btnDisabled,
                          pressed &&
                            submittingAction === null &&
                            styles.btnPressed,
                        ]}
                      >
                        {submittingAction === claimActionOption.action ? (
                          <ActivityIndicator
                            size="small"
                            color={COLORS.white}
                          />
                        ) : (
                          <Ionicons
                            name="hand-left-outline"
                            size={19}
                            color={COLORS.white}
                          />
                        )}
                        <Text style={styles.claimBigBtnText}>
                          Ambil &amp; Antar Paket
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={closeBottomSheet}
                        disabled={submittingAction !== null}
                        style={({ pressed }) => [
                          styles.cancelOutlineBtn,
                          pressed && styles.outlinePressed,
                        ]}
                      >
                        <Text style={styles.cancelOutlineText}>
                          Batal / Scan Lagi
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    /* Already Owned by Current Courier */
                    <View style={styles.ownedFormStack}>
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>
                          Nama Penerima / Catatan Lapangan
                        </Text>
                        <TextInput
                          value={notesInput}
                          onChangeText={setNotesInput}
                          placeholder="Contoh: Diterima langsung oleh Ibu Rina"
                          placeholderTextColor={COLORS.textMuted}
                          editable={submittingAction === null}
                          style={styles.notesInput}
                        />

                        {/* Quick Issue Chips */}
                        {canReportIssue ? (
                          <View style={styles.chipsWrap}>
                            {QUICK_ISSUE_CHIPS.map((chip) => {
                              const selected = notesInput === chip;
                              return (
                                <Pressable
                                  key={chip}
                                  onPress={() => setNotesInput(chip)}
                                  style={[
                                    styles.issueChip,
                                    selected && styles.issueChipSelected,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.issueChipText,
                                      selected && styles.issueChipTextSelected,
                                    ]}
                                  >
                                    {chip}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : null}
                      </View>

                      {/* Foto Bukti Pengiriman (Wajib saat menyelesaikan DELIVERED) */}
                      {canDeliver ? (
                        <View style={styles.podSection}>
                          <View style={styles.podHeaderRow}>
                            <Text style={styles.inputLabel}>
                              Foto Bukti Pengiriman (Wajib)
                            </Text>
                            {podPhotoDataUri ? (
                              <View style={styles.podReadyPill}>
                                <Ionicons
                                  name="checkmark-circle"
                                  size={12}
                                  color={COLORS.emeraldText}
                                />
                                <Text style={styles.podReadyText}>
                                  Foto Siap
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          {podPhotoDataUri ? (
                            <View style={styles.podPreviewCard}>
                              <Image
                                source={{ uri: podPhotoDataUri }}
                                style={styles.podThumbnail}
                                resizeMode="cover"
                              />
                              <View style={styles.podPreviewMeta}>
                                <Text style={styles.podPreviewTitle}>
                                  Bukti paket terlampir
                                </Text>
                                <Text style={styles.podPreviewSub}>
                                  Akan tersimpan otomatis saat Anda menekan
                                  Selesai Terkirim.
                                </Text>
                                <Pressable
                                  onPress={handleOpenPodCamera}
                                  disabled={submittingAction !== null}
                                  style={({ pressed }) => [
                                    styles.retakeBtn,
                                    pressed && styles.outlinePressed,
                                  ]}
                                >
                                  <Ionicons
                                    name="camera-reverse-outline"
                                    size={14}
                                    color={COLORS.textPrimary}
                                  />
                                  <Text style={styles.retakeBtnText}>
                                    Foto Ulang
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          ) : (
                            <Pressable
                              onPress={handleOpenPodCamera}
                              disabled={submittingAction !== null}
                              style={({ pressed }) => [
                                styles.takePhotoBtn,
                                pressed && styles.outlinePressed,
                              ]}
                            >
                              <View style={styles.takePhotoIconWrap}>
                                <Ionicons
                                  name="camera-outline"
                                  size={20}
                                  color={COLORS.primary}
                                />
                              </View>
                              <View style={styles.takePhotoCopy}>
                                <Text style={styles.takePhotoTitle}>
                                  Ambil Foto Bukti Paket
                                </Text>
                                <Text style={styles.takePhotoSub}>
                                  Wajib sebelum menandai paket selesai terkirim
                                </Text>
                              </View>
                              <Ionicons
                                name="chevron-forward"
                                size={18}
                                color={COLORS.textMuted}
                              />
                            </Pressable>
                          )}
                        </View>
                      ) : null}

                      <View style={styles.sheetActions}>
                        {canDeliver ? (
                          <Pressable
                            onPress={() => handleSubmitAction("DELIVERED")}
                            disabled={
                              !podPhotoDataUri || submittingAction !== null
                            }
                            style={({ pressed }) => [
                              styles.deliverBigBtn,
                              (!podPhotoDataUri || submittingAction !== null) &&
                                styles.deliverBtnDisabled,
                              pressed &&
                                podPhotoDataUri &&
                                submittingAction === null &&
                                styles.btnPressed,
                            ]}
                          >
                            {submittingAction === "DELIVERED" ? (
                              <ActivityIndicator
                                size="small"
                                color={COLORS.white}
                              />
                            ) : (
                              <Ionicons
                                name="checkmark-circle-outline"
                                size={20}
                                color={COLORS.white}
                              />
                            )}
                            <Text style={styles.claimBigBtnText}>
                              {podPhotoDataUri
                                ? "Selesai Terkirim"
                                : "Ambil Foto untuk Selesai"}
                            </Text>
                          </Pressable>
                        ) : canOutForDelivery ? (
                          <Pressable
                            onPress={() =>
                              handleSubmitAction("OUT_FOR_DELIVERY")
                            }
                            disabled={submittingAction !== null}
                            style={({ pressed }) => [
                              styles.amberBigBtn,
                              submittingAction !== null && styles.btnDisabled,
                              pressed &&
                                submittingAction === null &&
                                styles.btnPressed,
                            ]}
                          >
                            {submittingAction === "OUT_FOR_DELIVERY" ? (
                              <ActivityIndicator
                                size="small"
                                color={COLORS.white}
                              />
                            ) : (
                              <Ionicons
                                name="bicycle-outline"
                                size={20}
                                color={COLORS.white}
                              />
                            )}
                            <Text style={styles.claimBigBtnText}>
                              Antar ke Alamat
                            </Text>
                          </Pressable>
                        ) : null}

                        {canReportIssue ? (
                          <Pressable
                            onPress={() => handleSubmitAction("ISSUE")}
                            disabled={submittingAction !== null}
                            style={({ pressed }) => [
                              styles.issueOutlineBtn,
                              submittingAction !== null && styles.btnDisabled,
                              pressed &&
                                submittingAction === null &&
                                styles.issueOutlinePressed,
                            ]}
                          >
                            {submittingAction === "ISSUE" ? (
                              <ActivityIndicator
                                size="small"
                                color={COLORS.roseText}
                              />
                            ) : (
                              <Ionicons
                                name="warning-outline"
                                size={18}
                                color={COLORS.roseText}
                              />
                            )}
                            <Text style={styles.issueOutlineText}>
                              Laporkan Kendala
                            </Text>
                          </Pressable>
                        ) : null}

                        <Pressable
                          onPress={closeBottomSheet}
                          disabled={submittingAction !== null}
                          style={({ pressed }) => [
                            styles.cancelTextBtn,
                            pressed && styles.outlinePressed,
                          ]}
                        >
                          <Text style={styles.cancelTextLabel}>
                            Tutup / Scan Lain
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
        )}
      </Modal>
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
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
  },
  headerRow: {
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  cameraCard: {
    flex: 1,
    minHeight: 320,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.hairline,
    backgroundColor: COLORS.charcoal,
    ...CARD_SHADOW,
  },
  cameraViewport: {
    flex: 1,
    position: "relative",
  },
  pausedOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: COLORS.charcoal,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  pausedText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#CBD5E1",
  },
  scrimOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  scrimTop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.56)",
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  cameraTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  liveChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.emerald,
  },
  liveText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.white,
  },
  flashBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  flashBtnActive: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.white,
  },
  flashBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.white,
  },
  flashBtnTextActive: {
    color: COLORS.primary,
  },
  scrimMiddleRow: {
    height: SCAN_FRAME_SIZE,
    flexDirection: "row",
  },
  scrimSide: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.56)",
  },
  reticleBox: {
    width: SCAN_FRAME_SIZE,
    height: SCAN_FRAME_SIZE,
    position: "relative",
    overflow: "hidden",
  },
  corner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: COLORS.primary,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 10,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 10,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 10,
  },
  scanLine: {
    position: "absolute",
    left: 10,
    right: 10,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  scrimBottom: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.56)",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  reticleHint: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.white,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    overflow: "hidden",
  },
  permissionBox: {
    flex: 1,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 26,
  },
  permissionIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  permissionTitle: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  permissionText: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    color: COLORS.textSecondary,
  },
  permissionBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  permissionBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.white,
  },
  manualCard: {
    marginTop: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
    ...CARD_SHADOW,
  },
  manualLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textSecondary,
    marginBottom: 7,
  },
  manualRow: {
    flexDirection: "row",
    gap: 8,
  },
  manualInput: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  searchBtn: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  searchBtnPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  searchBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.white,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnPressed: {
    opacity: 0.9,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  backdropDismiss: {
    flex: 1,
  },
  bottomSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === "ios" ? 28 : 22,
    maxHeight: "86%",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 16,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 42,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: "#CBD5E1",
    marginBottom: 14,
  },
  sheetScrollContent: {
    paddingBottom: 8,
  },
  errorSheetContent: {
    gap: 14,
  },
  warningCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
    alignItems: "center",
  },
  warningAmber: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
  },
  warningRose: {
    backgroundColor: COLORS.roseSoft,
    borderColor: COLORS.roseBorder,
  },
  warningTitle: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: "700",
  },
  warningTitleAmber: {
    color: COLORS.amberText,
  },
  warningTitleRose: {
    color: COLORS.roseText,
  },
  warningDesc: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  warningDescAmber: {
    color: COLORS.amberText,
  },
  warningDescRose: {
    color: COLORS.roseText,
  },
  primarySheetBtn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primarySheetBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.white,
  },
  sheetStack: {
    gap: 12,
  },
  sheetTopBadges: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  poolBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  poolDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  poolBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  blockedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  blockedBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.amberText,
  },
  ownedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ownedBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.emeraldText,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  awbMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sheetAwb: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.textPrimary,
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
  },
  destBanner: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 5,
    marginBottom: 6,
  },
  destBannerCity: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.primary,
  },
  destBannerOrigin: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  receiverInlineRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 5,
  },
  receiverCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 13,
  },
  receiverTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  receiverPhone: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  metaPill: {
    borderWidth: 1,
    borderColor: COLORS.hairline,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  receiverDivider: {
    height: 1,
    backgroundColor: COLORS.hairline,
    marginVertical: 9,
  },
  receiverAddress: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  inlineError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    backgroundColor: COLORS.roseSoft,
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.roseText,
  },
  deliveredBox: {
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  deliveredTitle: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.emeraldText,
  },
  deliveredDesc: {
    marginTop: 3,
    fontSize: 12,
    textAlign: "center",
    color: COLORS.emeraldText,
  },
  deliveredCta: {
    marginTop: 12,
    width: "100%",
  },
  sheetActions: {
    gap: 9,
    marginTop: 2,
  },
  blockedWarningBox: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  blockedWarningHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  blockedWarningTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#B45309",
  },
  blockedWarningBody: {
    fontSize: 12,
    lineHeight: 18,
    color: "#B45309",
  },
  neutralScanBtn: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D4D4D8",
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  neutralScanBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  claimBigBtn: {
    height: 50,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  deliverBigBtn: {
    height: 50,
    borderRadius: 11,
    backgroundColor: COLORS.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  amberBigBtn: {
    height: 50,
    borderRadius: 11,
    backgroundColor: COLORS.amber,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  claimBigBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.white,
  },
  cancelOutlineBtn: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  outlinePressed: {
    backgroundColor: COLORS.background,
  },
  cancelOutlineText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  ownedFormStack: {
    gap: 10,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },
  notesInput: {
    height: 46,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  issueChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  issueChipSelected: {
    borderColor: COLORS.roseBorder,
    backgroundColor: COLORS.roseSoft,
  },
  issueChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  issueChipTextSelected: {
    color: COLORS.roseText,
  },
  issueOutlineBtn: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.roseBorder,
    backgroundColor: COLORS.roseSoft,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  issueOutlinePressed: {
    opacity: 0.85,
  },
  issueOutlineText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.roseText,
  },
  cancelTextBtn: {
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelTextLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  podSection: {
    gap: 6,
  },
  podHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  podReadyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  podReadyText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.emeraldText,
  },
  takePhotoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryTint,
    borderRadius: 12,
    padding: 12,
  },
  takePhotoIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  takePhotoCopy: {
    flex: 1,
  },
  takePhotoTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  takePhotoSub: {
    marginTop: 2,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  podPreviewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: 12,
    padding: 10,
  },
  podThumbnail: {
    width: 78,
    height: 78,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
  },
  podPreviewMeta: {
    flex: 1,
    gap: 4,
  },
  podPreviewTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.emeraldText,
  },
  podPreviewSub: {
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.emeraldText,
  },
  retakeBtn: {
    alignSelf: "flex-start",
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retakeBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  deliverBtnDisabled: {
    opacity: 0.45,
  },
  podCameraScreen: {
    flex: 1,
    backgroundColor: COLORS.charcoal,
  },
  podCameraOverlay: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  podCameraTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  podCancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(24, 24, 27, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  podCancelText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.white,
  },
  podCameraBottomBar: {
    alignItems: "center",
    gap: 16,
    paddingBottom: 14,
  },
  podCameraHint: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.white,
    backgroundColor: "rgba(24, 24, 27, 0.74)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    overflow: "hidden",
    textAlign: "center",
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: COLORS.white,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.white,
  },
});
