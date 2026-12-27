import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import WhiteTopSafeArea from '../../../../shared/components/WhiteTopSafeArea';
import {
  LetterRequest,
  LetterRequestStatus,
} from '../../models/Letter.model';
import {
  formatFileSize,
  openExternalFileUrl,
} from '../../services/letterApi.service';
import {
  useLetterServicesController,
  useMyLetterRequestsController,
} from '../../controllers/letter.controller';
import { useAuthController } from '../../../auth/controllers/auth.controller';
import { getLetterStatusStyle } from './MyLettersScreen';
import { Colors } from '../../../../shared/constants/colors';
import { Fonts } from '../../../../shared/constants/fonts';
import { formatDateTime } from '../../../../shared/utils/format.utils';
import { useTranslation } from '../../../../shared/localization';
import ArrowLeftIcon from '../../../../assets/icons/arrow_left.svg';

interface Props {
  request: LetterRequest;
  onBack: () => void;
}

function prettifyFieldKey(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * LetterRequestDetailScreen (Screen 4D)
 * Detail tracking 1 pengajuan surat:
 * - Status badge + trackingCode (dengan salin kode)
 * - Catatan perangkat desa (adminNote)
 * - Penanganan kondisional saat status === 'completed':
 *   • pickup  -> info ambil di Balai Desa
 *   • digital -> tombol Unduh Surat Jadi (PDF)
 *   • both    -> tombol Unduh PDF DAN info ambil fisik di Balai Desa
 *   • fallback defensif jika completionType undefined
 * - Ringkasan data pemohon, jawaban formData, & daftar lampiran
 */
const LetterRequestDetailScreen: React.FC<Props> = ({
  request: initialRequest,
  onBack,
}) => {
  const insets = useSafeAreaInsets();
  const { t, translateCategory } = useTranslation();
  const [authState] = useAuthController();
  const [servicesState] = useLetterServicesController();
  const [, myLetterActions] = useMyLetterRequestsController(
    authState.user?.uid,
  );

  const [request, setRequest] = useState<LetterRequest>(initialRequest);
  const [refreshing, setRefreshing] = useState(false);

  const loadFreshRequest = async (isPullRefresh = false) => {
    try {
      if (isPullRefresh) {
        setRefreshing(true);
      }
      const fresh = await myLetterActions.fetchRequestById(initialRequest.id);
      setRequest(fresh);
    } catch (err) {
      console.warn('[LetterRequestDetail] Refresh error:', err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setRequest(initialRequest);
    loadFreshRequest(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRequest.id]);

  // Peta fieldId -> label asli dari definisi layanan (jika tersedia di cache)
  const fieldLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    const matchedService = servicesState.services.find(
      s => s.id === request.serviceId,
    );
    if (matchedService && Array.isArray(matchedService.formFields)) {
      for (const f of matchedService.formFields) {
        map[f.id] = f.label;
      }
    }
    return map;
  }, [servicesState.services, request.serviceId]);

  const getStatusMeta = (status: LetterRequestStatus) => {
    const colors = getLetterStatusStyle(status);
    switch (status) {
      case 'processing':
        return {
          ...colors,
          label: t.letters.statusProcessing,
          desc: t.letters.statusDescProcessing,
        };
      case 'completed':
        return {
          ...colors,
          label: t.letters.statusCompleted,
          desc: t.letters.statusDescCompleted,
        };
      case 'rejected':
        return {
          ...colors,
          label: t.letters.statusRejected,
          desc: t.letters.statusDescRejected,
        };
      case 'pending':
      default:
        return {
          ...colors,
          label: t.letters.statusPending,
          desc: t.letters.statusDescPending,
        };
    }
  };

  const statusMeta = getStatusMeta(request.status);

  // Penentuan tampilan kondisional saat status === 'completed'
  const isCompleted = request.status === 'completed';
  const hasResultPdf = Boolean(request.resultFile?.url);
  const showDigitalDownload =
    isCompleted &&
    (request.completionType === 'digital' ||
      request.completionType === 'both' ||
      (!request.completionType && hasResultPdf));
  const showPickupInfo =
    isCompleted &&
    (request.completionType === 'pickup' ||
      request.completionType === 'both' ||
      (!request.completionType && !hasResultPdf));

  const handleCopyCode = () => {
    Clipboard.setString(request.trackingCode);
    if (Platform.OS === 'android') {
      ToastAndroid.show(t.letters.codeCopied, ToastAndroid.SHORT);
    } else {
      Alert.alert(t.common.success, t.letters.codeCopied);
    }
  };

  const formEntries = Object.entries(request.formData || {});
  const attachments = Array.isArray(request.attachments)
    ? request.attachments
    : [];

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.safeArea}>
      <WhiteTopSafeArea />

      {/* ─── Top AppBar ─────────────────────────────── */}
      <View style={styles.appBar}>
        <TouchableOpacity
          style={styles.appBarBackBtn}
          onPress={onBack}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeftIcon width={22} height={22} fill="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.appBarTitle} numberOfLines={1}>
          {t.letters.requestDetailTitle}
        </Text>
        <View style={styles.appBarRightSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 36 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadFreshRequest(true)}
            colors={[Colors.primary]}
          />
        }
      >
        {/* ─── Header Status Card ───────────────────── */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.trackingPill}
              onPress={handleCopyCode}
              activeOpacity={0.75}
            >
              <Text style={styles.trackingCode}>{request.trackingCode}</Text>
              <Text style={styles.copyIcon}>📋</Text>
            </TouchableOpacity>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: statusMeta.bg,
                  borderColor: statusMeta.border,
                },
              ]}
            >
              <Text
                style={[styles.statusBadgeText, { color: statusMeta.text }]}
              >
                {statusMeta.label}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{request.serviceTitle}</Text>
          <Text style={styles.category}>
            {translateCategory(request.serviceCategory)}
          </Text>
          <Text style={styles.statusDesc}>{statusMeta.desc}</Text>

          <View style={styles.timeMetaBox}>
            <Text style={styles.timestampText}>
              {t.letters.submittedAt}: {formatDateTime(request.createdAt)}
            </Text>
            {request.processedAt ? (
              <Text style={styles.timestampText}>
                {t.letters.updatedAt}: {formatDateTime(request.processedAt)}
              </Text>
            ) : null}
          </View>
        </View>

        {/* ─── Catatan Perangkat Desa (adminNote) ───── */}
        {request.adminNote ? (
          <View style={[styles.card, styles.noteCard]}>
            <Text style={styles.noteTitle}>💬 {t.letters.adminNoteTitle}</Text>
            <Text style={styles.noteText}>{request.adminNote}</Text>
          </View>
        ) : null}

        {/* ─── Hasil Digital (PDF) saat completed ───── */}
        {showDigitalDownload && request.resultFile?.url ? (
          <View style={[styles.card, styles.digitalCard]}>
            <Text style={styles.resultTitle}>
              📄 {t.letters.digitalReadyTitle}
            </Text>
            <Text style={styles.resultBody}>{t.letters.digitalReadyBody}</Text>
            <View style={styles.resultFileBox}>
              <Text style={styles.resultFileName} numberOfLines={2}>
                {request.resultFile.name}
              </Text>
              {request.resultFile.size ? (
                <Text style={styles.resultFileSize}>
                  {formatFileSize(request.resultFile.size)}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.downloadPdfBtn}
              onPress={() =>
                openExternalFileUrl(
                  request.resultFile?.url,
                  request.resultFile?.name || t.letters.downloadResultPdf,
                )
              }
              activeOpacity={0.85}
            >
              <Text style={styles.downloadPdfBtnText}>
                ⬇ {t.letters.downloadResultPdf}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* ─── Info Ambil di Balai Desa saat completed ─ */}
        {showPickupInfo ? (
          <View style={[styles.card, styles.pickupCard]}>
            <Text style={styles.resultTitle}>
              🏛️{' '}
              {request.completionType === 'both'
                ? t.letters.pickupAlsoReadyTitle
                : t.letters.pickupReadyTitle}
            </Text>
            <Text style={styles.resultBody}>
              {t.letters.pickupReadyBody}{' '}
              <Text style={styles.pickupCodeHighlight}>
                {request.trackingCode}
              </Text>
            </Text>
          </View>
        ) : null}

        {/* ─── Data Pemohon ─────────────────────────── */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t.letters.applicantDataTitle}</Text>
          <InfoRow
            label={t.letters.applicantNameLabel}
            value={request.applicantName}
          />
          <InfoRow
            label={t.letters.applicantNikLabel}
            value={request.applicantNik}
          />
          <InfoRow
            label={t.letters.applicantPhoneLabel}
            value={request.applicantPhone}
          />
          <InfoRow
            label={t.letters.applicantAddressLabel}
            value={request.applicantAddress}
            isLast
          />
        </View>

        {/* ─── Detail Isian Formulir (formData) ─────── */}
        {formEntries.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t.letters.formAnswersTitle}</Text>
            {formEntries.map(([key, val], idx) => (
              <InfoRow
                key={key}
                label={fieldLabelMap[key] || prettifyFieldKey(key)}
                value={String(val || '-')}
                isLast={idx === formEntries.length - 1}
              />
            ))}
          </View>
        ) : null}

        {/* ─── Lampiran Berkas Pemohon ──────────────── */}
        {attachments.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t.letters.attachmentsTitle}</Text>
            {attachments.map((att, idx) => (
              <TouchableOpacity
                key={`${att.fieldId}-${att.name}-${idx}`}
                style={[
                  styles.attachmentRow,
                  idx > 0 && styles.attachmentRowBorder,
                ]}
                onPress={() => openExternalFileUrl(att.url, att.label)}
                activeOpacity={0.75}
              >
                <View style={styles.attIconBox}>
                  <Text style={styles.attIconText}>📎</Text>
                </View>
                <View style={styles.attInfo}>
                  <Text style={styles.attLabel}>{att.label}</Text>
                  <Text style={styles.attName} numberOfLines={1}>
                    {att.name}
                    {att.size ? ` • ${formatFileSize(att.size)}` : ''}
                  </Text>
                </View>
                <View style={styles.attViewPill}>
                  <Text style={styles.attViewText}>{t.letters.viewFile}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const InfoRow: React.FC<{ label: string; value: string; isLast?: boolean }> = ({
  label,
  value,
  isLast = false,
}) => (
  <View style={[styles.infoRow, !isLast && styles.infoRowBorder]}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '-'}</Text>
  </View>
);

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  appBar: {
    height: 56,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  appBarBackBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  appBarTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  appBarRightSpacer: {
    width: 40,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  trackingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 6,
  },
  trackingCode: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.primaryDark,
    letterSpacing: 0.5,
  },
  copyIcon: {
    fontSize: 12,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 19,
    color: Colors.textPrimary,
    lineHeight: 26,
  },
  category: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.primaryDark,
    marginTop: 3,
  },
  statusDesc: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginTop: 10,
  },
  timeMetaBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 3,
  },
  timestampText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  noteCard: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  noteTitle: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: '#92400E',
    marginBottom: 6,
  },
  noteText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: '#78350F',
    lineHeight: 21,
  },
  digitalCard: {
    backgroundColor: '#F0FDF4',
    borderColor: Colors.primaryBorder,
  },
  pickupCard: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  resultTitle: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.primaryDark,
    marginBottom: 6,
  },
  resultBody: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  resultFileBox: {
    marginTop: 10,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 12,
    padding: 12,
  },
  resultFileName: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  resultFileSize: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  downloadPdfBtn: {
    marginTop: 12,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  downloadPdfBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.white,
  },
  pickupCodeHighlight: {
    fontFamily: Fonts.bold,
    color: Colors.primaryDark,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  infoRow: {
    paddingVertical: 8,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  infoValue: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  attachmentRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  attIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  attIconText: {
    fontSize: 16,
  },
  attInfo: {
    flex: 1,
  },
  attLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  attName: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  attViewPill: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  attViewText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.primaryDark,
  },
});

export default LetterRequestDetailScreen;

