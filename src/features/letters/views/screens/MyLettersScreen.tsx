import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import WhiteTopSafeArea from '../../../../shared/components/WhiteTopSafeArea';
import {
  LetterRequest,
  LetterRequestStatus,
} from '../../models/Letter.model';
import { useMyLetterRequestsController } from '../../controllers/letter.controller';
import { useAuthController } from '../../../auth/controllers/auth.controller';
import { LetterListSkeleton } from '../../../../shared/components/Skeleton';
import { Colors } from '../../../../shared/constants/colors';
import { Fonts } from '../../../../shared/constants/fonts';
import { formatDateTime } from '../../../../shared/utils/format.utils';
import { useTranslation } from '../../../../shared/localization';
import ArrowLeftIcon from '../../../../assets/icons/arrow_left.svg';
import ArrowRightIcon from '../../../../assets/icons/arrow_right.svg';

interface Props {
  onBack: () => void;
  onSelectRequest: (request: LetterRequest) => void;
  onOpenLogin: () => void;
}

type StatusFilter = 'all' | LetterRequestStatus;

export function getLetterStatusStyle(status: LetterRequestStatus) {
  switch (status) {
    case 'processing':
      return { bg: '#DBEAFE', text: '#1D4ED8', border: '#BFDBFE' };
    case 'completed':
      return {
        bg: Colors.primaryLight,
        text: Colors.primaryDark,
        border: Colors.primaryBorder,
      };
    case 'rejected':
      return { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' };
    case 'pending':
    default:
      return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
  }
}

/**
 * MyLettersScreen (Screen 4)
 * Riwayat & tracking pengajuan surat milik akun Google yang sedang login
 * (tersinkronisasi otomatis dengan pengajuan dari Portal Web Desa Dlemer).
 */
const MyLettersScreen: React.FC<Props> = ({
  onBack,
  onSelectRequest,
  onOpenLogin,
}) => {
  const insets = useSafeAreaInsets();
  const { t, translateCategory } = useTranslation();
  const [authState] = useAuthController();
  const { user } = authState;

  const [state, actions] = useMyLetterRequestsController(user?.uid);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  useEffect(() => {
    if (user?.uid) {
      actions.fetchMyRequests(user.uid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const getStatusLabel = (status: LetterRequestStatus): string => {
    switch (status) {
      case 'processing':
        return t.letters.statusProcessing;
      case 'completed':
        return t.letters.statusCompleted;
      case 'rejected':
        return t.letters.statusRejected;
      case 'pending':
      default:
        return t.letters.statusPending;
    }
  };

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') {
      return state.requests;
    }
    return state.requests.filter(r => r.status === statusFilter);
  }, [state.requests, statusFilter]);

  const filterOptions: Array<{ key: StatusFilter; label: string }> = [
    { key: 'all', label: t.letters.filterAll },
    { key: 'pending', label: t.letters.statusPending },
    { key: 'processing', label: t.letters.statusProcessing },
    { key: 'completed', label: t.letters.statusCompleted },
    { key: 'rejected', label: t.letters.statusRejected },
  ];

  const renderRequestCard = ({ item }: { item: LetterRequest }) => {
    const badgeColors = getLetterStatusStyle(item.status);
    const hasDigitalPdf =
      item.status === 'completed' && Boolean(item.resultFile?.url);

    return (
      <TouchableOpacity
        style={styles.requestCard}
        onPress={() => onSelectRequest(item)}
        activeOpacity={0.8}
      >
        <View style={styles.cardTopRow}>
          <Text style={styles.trackingCode}>{item.trackingCode}</Text>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: badgeColors.bg,
                borderColor: badgeColors.border,
              },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: badgeColors.text }]}>
              {getStatusLabel(item.status)}
            </Text>
          </View>
        </View>

        <Text style={styles.serviceTitle} numberOfLines={2}>
          {item.serviceTitle}
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.categoryText}>
            {translateCategory(item.serviceCategory)}
          </Text>
          <Text style={styles.dotSeparator}>•</Text>
          <Text style={styles.dateText}>{formatDateTime(item.createdAt)}</Text>
        </View>

        {item.adminNote ? (
          <View style={styles.notePreviewBox}>
            <Text style={styles.notePreviewText} numberOfLines={2}>
              💬 {item.adminNote}
            </Text>
          </View>
        ) : null}

        <View style={styles.cardBottomRow}>
          {hasDigitalPdf ? (
            <View style={styles.pdfReadyPill}>
              <Text style={styles.pdfReadyText}>
                📄 {t.letters.digitalReadyTitle}
              </Text>
            </View>
          ) : (
            <Text style={styles.applicantPreview} numberOfLines={1}>
              {item.applicantName}
            </Text>
          )}
          <ArrowRightIcon width={11} height={11} fill="#64748B" />
        </View>
      </TouchableOpacity>
    );
  };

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
        <Text style={styles.appBarTitle}>{t.letters.myLettersTitle}</Text>
        <View style={styles.appBarRightSpacer} />
      </View>

      {!user ? (
        // ─── Guest View ─────────────────────────────
        <ScrollView
          contentContainerStyle={[
            styles.guestContainer,
            { paddingBottom: insets.bottom + 40 },
          ]}
        >
          <View style={styles.guestCard}>
            <View style={styles.guestIconCircle}>
              <Text style={styles.guestIconText}>📨</Text>
            </View>
            <Text style={styles.guestTitle}>
              {t.letters.myLettersGuestTitle}
            </Text>
            <Text style={styles.guestSubtitle}>
              {t.letters.myLettersGuestSubtitle}
            </Text>
            <TouchableOpacity
              style={styles.loginBtn}
              onPress={onOpenLogin}
              activeOpacity={0.85}
            >
              <Text style={styles.loginBtnText}>{t.profile.loginGoogle}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <>
          {/* ─── Filter Status Chips ────────────────── */}
          <View style={styles.filterContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {filterOptions.map(opt => {
                const isActive = statusFilter === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.filterChip,
                      isActive && styles.filterChipActive,
                    ]}
                    onPress={() => setStatusFilter(opt.key)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isActive && styles.filterChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* ─── Request List / Loading / Error ─────── */}
          {state.loading && state.requests.length === 0 ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 12 }}
            >
              <LetterListSkeleton paddingTop={0} count={4} />
            </ScrollView>
          ) : state.error && state.requests.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Text style={styles.emptyIcon}>⚠️</Text>
              </View>
              <Text style={styles.emptyTitle}>{t.common.error}</Text>
              <Text style={styles.emptySubtitle}>{state.error}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => actions.fetchMyRequests(user.uid)}
                activeOpacity={0.85}
              >
                <Text style={styles.retryBtnText}>{t.letters.retry}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={filteredRequests}
              keyExtractor={item => item.id}
              renderItem={renderRequestCard}
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: insets.bottom + 36 },
                filteredRequests.length === 0 && styles.emptyListContent,
              ]}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={state.refreshing}
                  onRefresh={() => actions.onRefresh(user.uid)}
                  colors={[Colors.primary]}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <View style={styles.emptyIconCircle}>
                    <Text style={styles.emptyIcon}>📄</Text>
                  </View>
                  <Text style={styles.emptyTitle}>
                    {t.letters.myLettersEmptyTitle}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {t.letters.myLettersEmptySubtitle}
                  </Text>
                </View>
              }
            />
          )}
        </>
      )}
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
  },
  appBarRightSpacer: {
    width: 40,
  },
  filterContainer: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterChipText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    fontFamily: Fonts.bold,
    color: Colors.white,
  },
  listContent: {
    padding: 14,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  requestCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  trackingCode: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.primaryDark,
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
  },
  serviceTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    lineHeight: 22,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.primaryDark,
  },
  dotSeparator: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  dateText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  notePreviewBox: {
    marginTop: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  notePreviewText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#78350F',
    lineHeight: 17,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  applicantPreview: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    flex: 1,
  },
  pdfReadyPill: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pdfReadyText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: Colors.primaryDark,
  },
  guestContainer: {
    flexGrow: 1,
    padding: 16,
  },
  guestCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 20,
  },
  guestIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  guestIconText: {
    fontSize: 32,
  },
  guestTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  guestSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  loginBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
  },
  loginBtnText: {
    fontFamily: Fonts.bold,
    color: Colors.white,
    fontSize: 15,
  },
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyIcon: {
    fontSize: 34,
  },
  emptyTitle: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 18,
    backgroundColor: Colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 12,
  },
  retryBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.white,
  },
});

export default MyLettersScreen;

