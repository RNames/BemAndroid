import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { LetterService } from '../../models/Letter.model';
import { Colors } from '../../../../shared/constants/colors';
import { Fonts } from '../../../../shared/constants/fonts';
import { useTranslation } from '../../../../shared/localization';
import ArrowRightIcon from '../../../../assets/icons/arrow_right.svg';

interface Props {
  service: LetterService;
  onPress: (service: LetterService) => void;
}

/**
 * LetterServiceCard
 * Kartu ringkas satu jenis layanan surat desa pada Tab Surat (Screen 1)
 */
const LetterServiceCard: React.FC<Props> = ({ service, onPress }) => {
  const { t, translateCategory } = useTranslation();
  const reqCount = Array.isArray(service.requirements)
    ? service.requirements.length
    : 0;
  const tplCount = Array.isArray(service.templates)
    ? service.templates.length
    : 0;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(service)}
      activeOpacity={0.82}
    >
      {/* Baris Badge Kategori & Mode Layanan */}
      <View style={styles.badgeRow}>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryBadgeText} numberOfLines={1}>
            {translateCategory(service.category)}
          </Text>
        </View>

        <View
          style={[
            styles.modeBadge,
            service.allowOnlineRequest
              ? styles.modeOnlineBadge
              : styles.modeOfflineBadge,
          ]}
        >
          <Text
            style={[
              styles.modeBadgeText,
              service.allowOnlineRequest
                ? styles.modeOnlineText
                : styles.modeOfflineText,
            ]}
            numberOfLines={1}
          >
            {service.allowOnlineRequest
              ? t.letters.onlineBadge
              : t.letters.templateOnlyBadge}
          </Text>
        </View>
      </View>

      {/* Judul & Ringkasan Deskripsi */}
      <Text style={styles.title} numberOfLines={2}>
        {service.title}
      </Text>

      {service.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {service.description}
        </Text>
      ) : null}

      <View style={styles.divider} />

      {/* Metadata Ringkas + Arrow */}
      <View style={styles.footerRow}>
        <View style={styles.metaWrap}>
          {service.estimatedTime ? (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>⏱ {service.estimatedTime}</Text>
            </View>
          ) : null}

          {service.fee ? (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>💰 {service.fee}</Text>
            </View>
          ) : null}

          <View style={styles.metaChip}>
            <Text style={styles.metaChipText}>
              📋 {t.letters.requirementsCount(reqCount)}
            </Text>
          </View>

          {tplCount > 0 ? (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>
                📎 {t.letters.templatesCount(tplCount)}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.arrowCircle}>
          <ArrowRightIcon width={11} height={11} fill={Colors.primaryDark} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  categoryBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryBadgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  modeOnlineBadge: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primaryBorder,
  },
  modeOfflineBadge: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  modeBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
  },
  modeOnlineText: {
    color: Colors.primaryDark,
  },
  modeOfflineText: {
    color: '#B45309',
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    lineHeight: 22,
    marginBottom: 6,
  },
  description: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  metaChipText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default LetterServiceCard;

