import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import WhiteTopSafeArea from '../../../../shared/components/WhiteTopSafeArea';
import {
  LetterRequest,
  LetterRequestAttachment,
  LetterService,
} from '../../models/Letter.model';
import {
  ApiError,
  submitLetterRequest,
} from '../../services/letterApi.service';
import {
  useLetterServicesController,
  useMyLetterRequestsController,
} from '../../controllers/letter.controller';
import { useAuthController } from '../../../auth/controllers/auth.controller';
import DynamicLetterField from '../components/DynamicLetterField';
import { Colors } from '../../../../shared/constants/colors';
import { Fonts } from '../../../../shared/constants/fonts';
import { useTranslation } from '../../../../shared/localization';
import ArrowLeftIcon from '../../../../assets/icons/arrow_left.svg';

interface Props {
  service: LetterService;
  onBack: () => void;
  onSuccessNavigateToMyLetters: () => void;
  onBackToCatalog: () => void;
}

/**
 * LetterRequestFormScreen (Screen 3)
 * Form pengajuan surat dinamis (wajib login Google):
 * - Banner akun Google aktif
 * - Bagian 1: Data Dasar Pemohon (pre-fill Nama, NIK 16 digit, No. WA, Alamat)
 * - Bagian 2: Form Dinamis (6 tipe field: text, textarea, number, date, select, file)
 * - State Sukses dengan Tracking Code + tombol Salin Kode + Lihat di Surat Saya
 */
const LetterRequestFormScreen: React.FC<Props> = ({
  service,
  onBack,
  onSuccessNavigateToMyLetters,
  onBackToCatalog,
}) => {
  const insets = useSafeAreaInsets();
  const { t, translateCategory } = useTranslation();
  const [authState] = useAuthController();
  const [, letterServiceActions] = useLetterServicesController();
  const [, myLetterActions] = useMyLetterRequestsController(
    authState.user?.uid,
  );

  const defaultApplicantName =
    authState.userProfile?.displayName || authState.user?.displayName || '';
  const accountEmail =
    authState.userProfile?.email || authState.user?.email || '';
  const accountPhoto =
    authState.userProfile?.photoUrl || authState.user?.photoURL;

  // Bagian 1: Data Dasar Pemohon
  const [applicantName, setApplicantName] = useState(defaultApplicantName);
  const [applicantNik, setApplicantNik] = useState('');
  const [applicantPhone, setApplicantPhone] = useState('');
  const [applicantAddress, setApplicantAddress] = useState('');

  // Bagian 2: Form Dinamis
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [attachmentsMap, setAttachmentsMap] = useState<
    Record<string, LetterRequestAttachment>
  >({});
  const [uploadingFields, setUploadingFields] = useState<
    Record<string, boolean>
  >({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Submit & Success State
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    trackingCode: string;
    request: LetterRequest;
  } | null>(null);

  useEffect(() => {
    if (!applicantName && defaultApplicantName) {
      setApplicantName(defaultApplicantName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultApplicantName]);

  const formFields = useMemo(
    () => (Array.isArray(service.formFields) ? service.formFields : []),
    [service.formFields],
  );

  const isAnyFileUploading = useMemo(
    () => Object.values(uploadingFields).some(Boolean),
    [uploadingFields],
  );

  const isDirty = useMemo(() => {
    if (submittedResult) {
      return false;
    }
    const hasCustomName =
      applicantName.trim().length > 0 &&
      applicantName.trim() !== defaultApplicantName.trim();
    const hasBaseInput =
      hasCustomName ||
      applicantNik.trim().length > 0 ||
      applicantPhone.trim().length > 0 ||
      applicantAddress.trim().length > 0;
    const hasDynamicValues = Object.values(formData).some(
      v => v.trim().length > 0,
    );
    const hasAttachments = Object.keys(attachmentsMap).length > 0;
    return hasBaseInput || hasDynamicValues || hasAttachments;
  }, [
    submittedResult,
    applicantName,
    defaultApplicantName,
    applicantNik,
    applicantPhone,
    applicantAddress,
    formData,
    attachmentsMap,
  ]);

  const handleBackPress = () => {
    if (submitting) {
      return;
    }
    if (isDirty) {
      Alert.alert(t.letters.discardFormTitle, t.letters.discardFormMessage, [
        { text: t.common.cancel, style: 'cancel' },
        { text: t.common.discard, style: 'destructive', onPress: onBack },
      ]);
    } else {
      onBack();
    }
  };

  const clearFieldError = (key: string) => {
    setErrors(prev => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleDynamicTextChange = (fieldId: string, value: string) => {
    setFormData(prev => ({ ...prev, [fieldId]: value }));
    clearFieldError(fieldId);
  };

  const handleDynamicAttachmentChange = (
    fieldId: string,
    attachment: LetterRequestAttachment | null,
  ) => {
    setAttachmentsMap(prev => {
      const next = { ...prev };
      if (attachment) {
        next[fieldId] = attachment;
      } else {
        delete next[fieldId];
      }
      return next;
    });
    clearFieldError(fieldId);
  };

  const handleUploadingChange = (fieldId: string, isUploading: boolean) => {
    setUploadingFields(prev => ({ ...prev, [fieldId]: isUploading }));
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (!applicantName.trim()) {
      nextErrors.applicantName = t.letters.validationName;
    }

    const cleanNik = applicantNik.replace(/\D/g, '');
    if (!/^\d{16}$/.test(cleanNik)) {
      nextErrors.applicantNik = t.letters.validationNik;
    }

    const cleanPhone = applicantPhone.replace(/[^\d+]/g, '');
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      nextErrors.applicantPhone = t.letters.validationPhone;
    }

    if (!applicantAddress.trim()) {
      nextErrors.applicantAddress = t.letters.validationAddress;
    }

    for (const field of formFields) {
      if (!field.required) {
        continue;
      }
      if (field.type === 'file') {
        const att = attachmentsMap[field.id];
        if (!att || !att.url) {
          nextErrors[field.id] = t.letters.validationFileRequired(field.label);
        }
      } else {
        const val = (formData[field.id] || '').trim();
        if (!val) {
          nextErrors[field.id] = t.letters.validationFieldRequired(field.label);
        }
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();

    if (isAnyFileUploading) {
      Alert.alert(t.common.notice, t.letters.uploadInProgressNotice);
      return;
    }

    if (!validateForm()) {
      Alert.alert(t.common.warning, t.letters.validationIncompleteBanner);
      return;
    }

    try {
      setSubmitting(true);

      const cleanNik = applicantNik.replace(/\D/g, '');
      const cleanPhone = applicantPhone.replace(/[^\d+]/g, '');

      // Bersihkan nilai non-file formData
      const sanitizedFormData: Record<string, string> = {};
      for (const field of formFields) {
        if (field.type !== 'file') {
          const val = (formData[field.id] || '').trim();
          if (val) {
            sanitizedFormData[field.id] = val;
          }
        }
      }

      const attachmentsList = Object.values(attachmentsMap);

      const res = await submitLetterRequest({
        serviceId: service.id,
        applicantName: applicantName.trim(),
        applicantNik: cleanNik,
        applicantPhone: cleanPhone,
        applicantAddress: applicantAddress.trim(),
        formData: sanitizedFormData,
        attachments: attachmentsList,
      });

      if (res.request) {
        myLetterActions.prependRequest(res.request);
      }

      setSubmittedResult({
        trackingCode: res.trackingCode || res.request?.trackingCode || '',
        request: res.request,
      });
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 404) {
        Alert.alert(t.common.notice, t.letters.serviceInactiveError, [
          {
            text: t.common.close,
            onPress: () => {
              letterServiceActions.fetchServices();
              onBackToCatalog();
            },
          },
        ]);
      } else if (err instanceof ApiError && err.status === 401) {
        Alert.alert(
          t.letters.sessionExpiredTitle,
          t.letters.sessionExpiredMessage,
        );
      } else {
        Alert.alert(t.common.error, err?.message || t.common.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTrackingCode = () => {
    if (!submittedResult?.trackingCode) {
      return;
    }
    Clipboard.setString(submittedResult.trackingCode);
    if (Platform.OS === 'android') {
      ToastAndroid.show(t.letters.codeCopied, ToastAndroid.SHORT);
    } else {
      Alert.alert(t.common.success, t.letters.codeCopied);
    }
  };

  // ─── Success State ─────────────────────────────────────────
  if (submittedResult) {
    return (
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.safeArea}>
        <WhiteTopSafeArea />

        <View style={styles.appBar}>
          <TouchableOpacity
            style={styles.appBarBackBtn}
            onPress={onBackToCatalog}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ArrowLeftIcon width={22} height={22} fill="#0F172A" />
          </TouchableOpacity>
          <Text style={styles.appBarTitle}>{t.letters.formTitle}</Text>
          <View style={styles.appBarRightSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.successContainer,
            { paddingBottom: insets.bottom + 36 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.successCard}>
            <View style={styles.successIconCircle}>
              <Text style={styles.successIconText}>✓</Text>
            </View>

            <Text style={styles.successTitle}>{t.letters.successTitle}</Text>
            <Text style={styles.successServiceName}>{service.title}</Text>
            <Text style={styles.successSubtitle}>
              {t.letters.successSubtitle}
            </Text>

            <View style={styles.trackingBox}>
              <Text style={styles.trackingLabel}>
                {t.letters.trackingCodeLabel}
              </Text>
              <Text style={styles.trackingCodeText} selectable>
                {submittedResult.trackingCode}
              </Text>

              <TouchableOpacity
                style={styles.copyBtn}
                onPress={handleCopyTrackingCode}
                activeOpacity={0.8}
              >
                <Text style={styles.copyBtnText}>📋 {t.letters.copyCode}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.primaryActionBtn}
              onPress={onSuccessNavigateToMyLetters}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryActionBtnText}>
                {t.letters.viewMyLetters}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={onBackToCatalog}
              activeOpacity={0.75}
            >
              <Text style={styles.secondaryActionBtnText}>
                {t.letters.backToCatalog}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Form State ────────────────────────────────────────────
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.safeArea}>
      <WhiteTopSafeArea />

      <View style={styles.appBar}>
        <TouchableOpacity
          style={styles.appBarBackBtn}
          onPress={handleBackPress}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeftIcon width={22} height={22} fill="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.appBarTitle} numberOfLines={1}>
          {t.letters.formTitle}
        </Text>
        <View style={styles.appBarRightSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 40 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Ringkasan Layanan Terpilih */}
          <View style={styles.serviceHeaderCard}>
            <View style={styles.serviceBadge}>
              <Text style={styles.serviceBadgeText}>
                {translateCategory(service.category)}
              </Text>
            </View>
            <Text style={styles.serviceTitle}>{service.title}</Text>
          </View>

          {/* Banner Akun Google Aktif */}
          <View style={styles.accountBanner}>
            {accountPhoto ? (
              <Image
                source={{ uri: accountPhoto }}
                style={styles.accountAvatar}
              />
            ) : (
              <View style={styles.accountAvatarFallback}>
                <Text style={styles.accountAvatarInitial}>
                  {(defaultApplicantName || 'U').charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.accountInfo}>
              <Text style={styles.accountBannerLabel}>
                {t.letters.activeAccountLabel}
              </Text>
              <Text style={styles.accountName} numberOfLines={1}>
                {defaultApplicantName || 'User'}
              </Text>
              <Text style={styles.accountEmail} numberOfLines={1}>
                {accountEmail}
              </Text>
              <Text style={styles.accountHint}>
                {t.letters.activeAccountHint}
              </Text>
            </View>
          </View>

          {/* Bagian 1: Data Dasar Pemohon */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {t.letters.applicantSectionTitle}
            </Text>

            {/* Nama Lengkap */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {t.letters.applicantNameLabel}
                <Text style={styles.required}> *</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  errors.applicantName ? styles.inputError : null,
                ]}
                value={applicantName}
                onChangeText={val => {
                  setApplicantName(val);
                  clearFieldError('applicantName');
                }}
                placeholder={t.letters.applicantNamePlaceholder}
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="words"
                editable={!submitting}
              />
              {errors.applicantName ? (
                <Text style={styles.errorText}>{errors.applicantName}</Text>
              ) : null}
            </View>

            {/* NIK 16 Digit */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>
                  {t.letters.applicantNikLabel}
                  <Text style={styles.required}> *</Text>
                </Text>
                <Text
                  style={[
                    styles.nikCounter,
                    applicantNik.length === 16 && styles.nikCounterValid,
                  ]}
                >
                  {applicantNik.length}/16
                </Text>
              </View>
              <TextInput
                style={[
                  styles.input,
                  errors.applicantNik ? styles.inputError : null,
                ]}
                value={applicantNik}
                onChangeText={val => {
                  const digitsOnly = val.replace(/\D/g, '').slice(0, 16);
                  setApplicantNik(digitsOnly);
                  clearFieldError('applicantNik');
                }}
                placeholder={t.letters.applicantNikPlaceholder}
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                maxLength={16}
                editable={!submitting}
              />
              {errors.applicantNik ? (
                <Text style={styles.errorText}>{errors.applicantNik}</Text>
              ) : null}
            </View>

            {/* No. WhatsApp */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {t.letters.applicantPhoneLabel}
                <Text style={styles.required}> *</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  errors.applicantPhone ? styles.inputError : null,
                ]}
                value={applicantPhone}
                onChangeText={val => {
                  setApplicantPhone(val);
                  clearFieldError('applicantPhone');
                }}
                placeholder={t.letters.applicantPhonePlaceholder}
                placeholderTextColor={Colors.textMuted}
                keyboardType="phone-pad"
                editable={!submitting}
              />
              {errors.applicantPhone ? (
                <Text style={styles.errorText}>{errors.applicantPhone}</Text>
              ) : null}
            </View>

            {/* Alamat Lengkap */}
            <View style={styles.fieldGroupLast}>
              <Text style={styles.label}>
                {t.letters.applicantAddressLabel}
                <Text style={styles.required}> *</Text>
              </Text>
              <TextInput
                style={[
                  styles.input,
                  styles.textarea,
                  errors.applicantAddress ? styles.inputError : null,
                ]}
                value={applicantAddress}
                onChangeText={val => {
                  setApplicantAddress(val);
                  clearFieldError('applicantAddress');
                }}
                placeholder={t.letters.applicantAddressPlaceholder}
                placeholderTextColor={Colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                editable={!submitting}
              />
              {errors.applicantAddress ? (
                <Text style={styles.errorText}>{errors.applicantAddress}</Text>
              ) : null}
            </View>
          </View>

          {/* Bagian 2: Form Dinamis (service.formFields) */}
          {formFields.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                {t.letters.dynamicSectionTitle}
              </Text>

              {formFields.map(field => (
                <DynamicLetterField
                  key={field.id}
                  field={field}
                  value={formData[field.id] || ''}
                  attachment={attachmentsMap[field.id]}
                  error={errors[field.id]}
                  disabled={submitting}
                  onChangeText={handleDynamicTextChange}
                  onChangeAttachment={handleDynamicAttachmentChange}
                  onUploadingChange={handleUploadingChange}
                />
              ))}
            </View>
          ) : null}

          {/* Tombol Submit */}
          <TouchableOpacity
            style={[
              styles.submitBtn,
              (submitting || isAnyFileUploading) && styles.submitBtnDisabled,
            ]}
            onPress={handleSubmit}
            disabled={submitting || isAnyFileUploading}
            activeOpacity={0.85}
          >
            {submitting ? (
              <View style={styles.submittingRow}>
                <ActivityIndicator size="small" color={Colors.white} />
                <Text style={styles.submitBtnText}>
                  {t.letters.submittingRequest}
                </Text>
              </View>
            ) : (
              <Text style={styles.submitBtnText}>
                {t.letters.submitRequestBtn}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex1: {
    flex: 1,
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
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  serviceHeaderCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  serviceBadge: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  serviceBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: Colors.primaryDark,
  },
  serviceTitle: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    lineHeight: 24,
  },
  accountBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  accountAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: Colors.primaryBorder,
  },
  accountAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  accountAvatarInitial: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.primaryDark,
  },
  accountInfo: {
    flex: 1,
  },
  accountBannerLabel: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: Colors.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  accountName: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  accountEmail: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  accountHint: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.primaryDark,
    lineHeight: 16,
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
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 14,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  fieldGroupLast: {
    marginBottom: 0,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  required: {
    color: Colors.danger,
  },
  nikCounter: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 6,
  },
  nikCounterValid: {
    color: Colors.primaryDark,
  },
  input: {
    fontFamily: Fonts.regular,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.textPrimary,
    backgroundColor: '#F8FAFC',
  },
  textarea: {
    minHeight: 86,
  },
  inputError: {
    borderColor: Colors.danger,
    backgroundColor: '#FEF2F2',
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.danger,
    marginTop: 5,
  },
  submitBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    elevation: 3,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submittingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  submitBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.white,
  },
  // Success State
  successContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  successCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  successIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderColor: Colors.primaryBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successIconText: {
    fontFamily: Fonts.bold,
    fontSize: 34,
    color: Colors.primaryDark,
  },
  successTitle: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  successServiceName: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.primaryDark,
    textAlign: 'center',
    marginBottom: 10,
  },
  successSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  trackingBox: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  trackingLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  trackingCodeText: {
    fontFamily: Fonts.extraBold,
    fontSize: 24,
    color: Colors.primaryDark,
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  copyBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  copyBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.primaryDark,
  },
  primaryActionBtn: {
    width: '100%',
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryActionBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.white,
  },
  secondaryActionBtn: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  secondaryActionBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
});

export default LetterRequestFormScreen;

