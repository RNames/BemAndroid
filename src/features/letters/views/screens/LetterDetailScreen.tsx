import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import WhiteTopSafeArea from '../../../../shared/components/WhiteTopSafeArea';
import { LetterService } from '../../models/Letter.model';
import {
  ApiError,
  formatFileSize,
  openExternalFileUrl,
} from '../../services/letterApi.service';
import { useLetterServicesController } from '../../controllers/letter.controller';
import { Colors } from '../../../../shared/constants/colors';
import { Fonts } from '../../../../shared/constants/fonts';
import { useTranslation } from '../../../../shared/localization';
import ArrowLeftIcon from '../../../../assets/icons/arrow_left.svg';

interface Props {
  service: LetterService;
  onBack: () => void;
  onApplyOnline: (service: LetterService) => void;
}

/**
 * LetterDetailScreen (Screen 2)
 * Akses publik (tanpa login):
 * - Detail kategori, mode, estimasi waktu, biaya
 * - Checklist persyaratan berkas
 * - Panduan langkah bernomor
 * - Unduh format/template surat tanpa login
 * - CTA Ajukan Surat Online (jika allowOnlineRequest === true) atau kotak info offline
 */
const LetterDetailScreen: React.FC<Props> = ({
  service: initialService,
  onBack,
  onApplyOnline,
}) => {
  const insets = useSafeAreaInsets();
  const { t, translateCategory } = useTranslation();
  const [, letterActions] = useLetterServicesController();

  const [service, setService] = useState<LetterService>(initialService);
  const [refreshing, setRefreshing] = useState(false);

  const loadFreshDetail = async (isPullRefresh = false) => {
    try {
      if (isPullRefresh) {
        setRefreshing(true);
      }
      const fresh = await letterActions.fetchServiceById(initialService.id);
      setService(fresh);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        Alert.alert(t.common.notice, t.letters.serviceInactiveError, [
          {
            text: t.common.close,
            onPress: () => {
              letterActions.fetchServices();
              onBack();
            },
          },
        ]);
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setService(initialService);
    loadFreshDetail(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialService.id]);

  const requirements = Array.isArray(service.requirements)
    ? service.requirements
    : [];
  const steps = Array.isArray(service.steps) ? service.steps : [];
  const templates = Array.isArray(service.templates) ? service.templates : [];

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
          {t.letters.detailTitle}
        </Text>
        <View style={styles.appBarRightSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: service.allowOnlineRequest
              ? insets.bottom + 110
              : insets.bottom + 36,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadFreshDetail(true)}
            colors={[Colors.primary]}
          />
        }
      >
        {/* ─── Header Summary Card ──────────────────── */}
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>
                {translateCategory(service.category)}
              </Text>
            </View>
            <View
              style={[
                styles.modePill,
                service.allowOnlineRequest
                  ? styles.modeOnlinePill
                  : styles.modeOfflinePill,
              ]}
            >
              <Text
                style={[
                  styles.modePillText,
                  service.allowOnlineRequest
                    ? styles.modeOnlineText
                    : styles.modeOfflineText,
                ]}
              >
                {service.allowOnlineRequest
                  ? t.letters.onlineBadge
                  : t.letters.templateOnlyBadge}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{service.title}</Text>
          {service.description ? (
            <Text style={styles.description}>{service.description}</Text>
          ) : null}

          <View style={styles.metaGrid}>
            <View style={styles.metaBox}>
              <Text style={styles.metaLabel}>{t.letters.estimatedTime}</Text>
              <Text style={styles.metaValue}>
                {service.estimatedTime || '-'}
              </Text>
            </View>
            <View style={styles.metaDivider} />
            <View style={styles.metaBox}>
              <Text style={styles.metaLabel}>{t.letters.fee}</Text>
              <Text style={[styles.metaValue, styles.metaValueGreen]}>
                {service.fee || '-'}
              </Text>
            </View>
          </View>
        </View>

        {/* ─── Persyaratan Berkas (Checklist) ───────── */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t.letters.requirementsTitle}</Text>
          {requirements.length > 0 ? (
            requirements.map((req, idx) => (
              <View key={`req-${idx}`} style={styles.checkRow}>
                <View style={styles.checkCircle}>
                  <Text style={styles.checkMark}>✓</Text>
                </View>
                <Text style={styles.checkText}>{req}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptySectionText}>
              {t.letters.noRequirements}
            </Text>
          )}
        </View>

        {/* ─── Panduan Langkah-Langkah ──────────────── */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t.letters.stepsTitle}</Text>
          {steps.length > 0 ? (
            steps.map((step, idx) => (
              <View
                key={`step-${idx}`}
                style={[
                  styles.stepRow,
                  idx < steps.length - 1 && styles.stepRowBorder,
                ]}
              >
                <View style={styles.stepNumberCircle}>
                  <Text style={styles.stepNumberText}>{idx + 1}</Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  {step.description ? (
                    <Text style={styles.stepDesc}>{step.description}</Text>
                  ) : null}
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.emptySectionText}>{t.letters.noSteps}</Text>
          )}
        </View>

        {/* ─── Format / Template Surat (Tanpa Login) ── */}
        {templates.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t.letters.templatesTitle}</Text>
            <Text style={styles.sectionSubtitle}>
              {t.letters.templatesSubtitle}
            </Text>

            {templates.map((tpl, idx) => (
              <View
                key={`${tpl.url}-${idx}`}
                style={[
                  styles.templateRow,
                  idx > 0 && styles.templateRowBorder,
                ]}
              >
                <View style={styles.templateIconBox}>
                  <Text style={styles.templateIconText}>📄</Text>
                </View>
                <View style={styles.templateInfo}>
                  <Text style={styles.templateName} numberOfLines={2}>
                    {tpl.name}
                  </Text>
                  <Text style={styles.templateMeta}>
                    {tpl.size ? formatFileSize(tpl.size) : tpl.fileType}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.downloadTplBtn}
                  onPress={() => openExternalFileUrl(tpl.url, tpl.name)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.downloadTplBtnText}>
                    {t.letters.downloadTemplate}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : null}

        {/* ─── Kotak Info Offline jika allowOnlineRequest === false ─── */}
        {!service.allowOnlineRequest ? (
          <View style={styles.offlineNoticeCard}>
            <Text style={styles.offlineNoticeTitle}>
              🏛️ {t.letters.offlineNoticeTitle}
            </Text>
            <Text style={styles.offlineNoticeBody}>
              {t.letters.offlineNoticeBody}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* ─── Sticky Footer CTA (Khusus allowOnlineRequest === true) ─── */}
      {service.allowOnlineRequest ? (
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom + 12, 20) },
          ]}
        >
          <TouchableOpacity
            style={styles.applyBtn}
            onPress={() => onApplyOnline(service)}
            activeOpacity={0.85}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <Text style={styles.applyBtnText}>
                {t.letters.applyOnlineBtn}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </SafeAreaView>
  );
};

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
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  categoryPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  categoryPillText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  modeOnlinePill: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primaryBorder,
  },
  modeOfflinePill: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  modePillText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
  },
  modeOnlineText: {
    color: Colors.primaryDark,
  },
  modeOfflineText: {
    color: '#B45309',
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: Colors.textPrimary,
    lineHeight: 28,
    marginBottom: 8,
  },
  description: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 21,
    marginBottom: 16,
  },
  metaGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  metaBox: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  metaDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#E2E8F0',
  },
  metaLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metaValue: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  metaValueGreen: {
    color: Colors.primaryDark,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: -6,
    marginBottom: 12,
  },
  emptySectionText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 10,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  checkMark: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.primaryDark,
  },
  checkText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
    lineHeight: 20,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 8,
  },
  stepRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12,
    marginBottom: 4,
  },
  stepNumberCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  stepNumberText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.white,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 3,
  },
  stepDesc: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  templateRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  templateIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  templateIconText: {
    fontSize: 18,
  },
  templateInfo: {
    flex: 1,
  },
  templateName: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  templateMeta: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  downloadTplBtn: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  downloadTplBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.primaryDark,
  },
  offlineNoticeCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 16,
  },
  offlineNoticeTitle: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: '#92400E',
    marginBottom: 6,
  },
  offlineNoticeBody: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: '#78350F',
    lineHeight: 20,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  applyBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  applyBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.white,
  },
});

export default LetterDetailScreen;

