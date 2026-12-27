import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type {
  LetterFormField,
  LetterRequestAttachment,
} from '../../models/Letter.model';
import {
  pickDocumentFile,
  pickImageFile,
  uploadLetterAttachment,
} from '../../services/documentUpload.service';
import { formatFileSize } from '../../services/letterApi.service';
import { Colors } from '../../../../shared/constants/colors';
import { Fonts } from '../../../../shared/constants/fonts';
import { useTranslation } from '../../../../shared/localization';

interface Props {
  field: LetterFormField;
  value: string;
  attachment?: LetterRequestAttachment;
  error?: string;
  disabled?: boolean;
  onChangeText: (fieldId: string, value: string) => void;
  onChangeAttachment: (
    fieldId: string,
    attachment: LetterRequestAttachment | null,
  ) => void;
  onUploadingChange?: (fieldId: string, uploading: boolean) => void;
}

const MONTH_NAMES = {
  id: [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ],
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
};

const WEEKDAYS = {
  id: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

function formatDateYMD(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

/**
 * DynamicLetterField
 * Merender seluruh 6 tipe formFields dinamis (text, textarea, number, date, select, file)
 * dengan tema visual Desa Dlemer (#16A34A & DM Sans).
 */
const DynamicLetterField: React.FC<Props> = ({
  field,
  value,
  attachment,
  error,
  disabled = false,
  onChangeText,
  onChangeAttachment,
  onUploadingChange,
}) => {
  const { t, currentLang } = useTranslation();
  const langKey = currentLang === 'id' ? 'id' : 'en';

  const [showSelectModal, setShowSelectModal] = useState(false);
  const [showFileSourceModal, setShowFileSourceModal] = useState(false);
  const [showDateModal, setShowDateModal] = useState(false);
  const [showYearList, setShowYearList] = useState(false);

  const now = new Date();
  const [pickerYear, setPickerYear] = useState(now.getFullYear());
  const [pickerMonth, setPickerMonth] = useState(now.getMonth());
  const [pickerDay, setPickerDay] = useState<number | null>(null);

  const [uploading, setUploading] = useState(false);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list: number[] = [];
    for (let y = currentYear + 5; y >= 1920; y--) {
      list.push(y);
    }
    return list;
  }, []);

  const openDateModal = () => {
    if (disabled) return;
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      setPickerYear(y);
      setPickerMonth(m - 1);
      setPickerDay(d);
    } else {
      const today = new Date();
      setPickerYear(today.getFullYear());
      setPickerMonth(today.getMonth());
      setPickerDay(today.getDate());
    }
    setShowYearList(false);
    setShowDateModal(true);
  };

  const handlePrevMonth = () => {
    if (pickerMonth === 0) {
      setPickerMonth(11);
      setPickerYear(y => y - 1);
    } else {
      setPickerMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (pickerMonth === 11) {
      setPickerMonth(0);
      setPickerYear(y => y + 1);
    } else {
      setPickerMonth(m => m + 1);
    }
  };

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(pickerYear, pickerMonth, 1).getDay();
    const daysInMonth = new Date(pickerYear, pickerMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    return cells;
  }, [pickerYear, pickerMonth]);

  const handleUploadFromSource = async (
    mode: 'document' | 'camera' | 'gallery',
  ) => {
    try {
      const picked =
        mode === 'document'
          ? await pickDocumentFile()
          : await pickImageFile(mode);

      if (!picked) {
        return;
      }

      setUploading(true);
      onUploadingChange?.(field.id, true);

      const uploaded = await uploadLetterAttachment(picked);
      onChangeAttachment(field.id, {
        fieldId: field.id,
        label: field.label,
        name: uploaded.name,
        url: uploaded.url,
        publicId: uploaded.publicId,
        fileType: uploaded.fileType,
        size: uploaded.size,
      });
    } catch (err: any) {
      Alert.alert(
        t.letters.uploadFailedTitle,
        err?.message || t.common.error,
      );
    } finally {
      setUploading(false);
      onUploadingChange?.(field.id, false);
    }
  };

  const promptFilePicker = () => {
    if (disabled || uploading) return;
    setShowFileSourceModal(true);
  };

  const handleSelectFileSource = (mode: 'document' | 'camera' | 'gallery') => {
    setShowFileSourceModal(false);
    setTimeout(() => {
      handleUploadFromSource(mode);
    }, 150);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {field.label}
        {field.required ? <Text style={styles.required}> *</Text> : null}
      </Text>

      {/* 1. TEXT & 3. NUMBER */}
      {(field.type === 'text' || field.type === 'number') && (
        <TextInput
          style={[styles.input, error ? styles.inputError : null]}
          value={value}
          onChangeText={text => onChangeText(field.id, text)}
          placeholder={field.placeholder || ''}
          placeholderTextColor={Colors.textMuted}
          keyboardType={field.type === 'number' ? 'numeric' : 'default'}
          editable={!disabled}
        />
      )}

      {/* 2. TEXTAREA */}
      {field.type === 'textarea' && (
        <TextInput
          style={[
            styles.input,
            styles.textarea,
            error ? styles.inputError : null,
          ]}
          value={value}
          onChangeText={text => onChangeText(field.id, text)}
          placeholder={field.placeholder || ''}
          placeholderTextColor={Colors.textMuted}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          editable={!disabled}
        />
      )}

      {/* 4. DATE (Custom Calendar Modal + Year Selector) */}
      {field.type === 'date' && (
        <>
          <TouchableOpacity
            style={[
              styles.input,
              styles.pickerTrigger,
              error ? styles.inputError : null,
            ]}
            onPress={openDateModal}
            activeOpacity={0.75}
            disabled={disabled}
          >
            <Text style={value ? styles.valueText : styles.placeholderText}>
              {value || field.placeholder || t.letters.datePlaceholder}
            </Text>
            <Text style={styles.pickerIcon}>📅</Text>
          </TouchableOpacity>

          <Modal
            visible={showDateModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowDateModal(false)}
          >
            <Pressable
              style={styles.centerModalBackdrop}
              onPress={() => setShowDateModal(false)}
            >
              <Pressable style={styles.calendarCard} onPress={() => {}}>
                <Text style={styles.calendarTitle}>
                  {t.letters.selectDateTitle}
                </Text>

                {/* Month & Year Navigation */}
                <View style={styles.calendarNavRow}>
                  <TouchableOpacity
                    style={styles.calendarNavBtn}
                    onPress={handlePrevMonth}
                  >
                    <Text style={styles.calendarNavBtnText}>‹</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.monthYearBtn}
                    onPress={() => setShowYearList(prev => !prev)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.monthYearText}>
                      {MONTH_NAMES[langKey][pickerMonth]} {pickerYear} ▾
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.calendarNavBtn}
                    onPress={handleNextMonth}
                  >
                    <Text style={styles.calendarNavBtnText}>›</Text>
                  </TouchableOpacity>
                </View>

                {showYearList ? (
                  <ScrollView style={styles.yearScroll}>
                    <View style={styles.yearGrid}>
                      {yearOptions.map(yr => {
                        const isSelected = yr === pickerYear;
                        return (
                          <TouchableOpacity
                            key={yr}
                            style={[
                              styles.yearChip,
                              isSelected && styles.yearChipSelected,
                            ]}
                            onPress={() => {
                              setPickerYear(yr);
                              setShowYearList(false);
                            }}
                          >
                            <Text
                              style={[
                                styles.yearChipText,
                                isSelected && styles.yearChipTextSelected,
                              ]}
                            >
                              {yr}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                ) : (
                  <>
                    {/* Weekday headers */}
                    <View style={styles.weekdayRow}>
                      {WEEKDAYS[langKey].map(wd => (
                        <Text key={wd} style={styles.weekdayText}>
                          {wd}
                        </Text>
                      ))}
                    </View>

                    {/* Calendar day grid */}
                    <View style={styles.daysGrid}>
                      {calendarDays.map((day, idx) => {
                        if (!day) {
                          return <View key={`empty-${idx}`} style={styles.dayCell} />;
                        }
                        const isSelected =
                          pickerDay === day &&
                          value === formatDateYMD(pickerYear, pickerMonth, day);
                        return (
                          <TouchableOpacity
                            key={`day-${day}`}
                            style={[
                              styles.dayCell,
                              isSelected && styles.dayCellSelected,
                            ]}
                            onPress={() => {
                              setPickerDay(day);
                              onChangeText(
                                field.id,
                                formatDateYMD(pickerYear, pickerMonth, day),
                              );
                              setShowDateModal(false);
                            }}
                          >
                            <Text
                              style={[
                                styles.dayText,
                                isSelected && styles.dayTextSelected,
                              ]}
                            >
                              {day}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                )}

                <TouchableOpacity
                  style={styles.calendarCloseBtn}
                  onPress={() => setShowDateModal(false)}
                >
                  <Text style={styles.calendarCloseBtnText}>
                    {t.common.close}
                  </Text>
                </TouchableOpacity>
              </Pressable>
            </Pressable>
          </Modal>
        </>
      )}

      {/* 5. SELECT (Bottom Sheet Modal) */}
      {field.type === 'select' && (
        <>
          <TouchableOpacity
            style={[
              styles.input,
              styles.pickerTrigger,
              error ? styles.inputError : null,
            ]}
            onPress={() => !disabled && setShowSelectModal(true)}
            activeOpacity={0.75}
            disabled={disabled}
          >
            <Text
              style={value ? styles.valueText : styles.placeholderText}
              numberOfLines={1}
            >
              {value || field.placeholder || t.letters.selectPlaceholder}
            </Text>
            <Text style={styles.chevronText}>▾</Text>
          </TouchableOpacity>

          <Modal
            visible={showSelectModal}
            transparent
            animationType="slide"
            onRequestClose={() => setShowSelectModal(false)}
          >
            <Pressable
              style={styles.sheetBackdrop}
              onPress={() => setShowSelectModal(false)}
            >
              <Pressable style={styles.sheetCard} onPress={() => {}}>
                <View style={styles.sheetHandle} />
                <Text style={styles.sheetTitle}>{field.label}</Text>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {(field.options ?? []).map(opt => {
                    const selected = opt === value;
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[
                          styles.optionRow,
                          selected && styles.optionRowSelected,
                        ]}
                        onPress={() => {
                          onChangeText(field.id, opt);
                          setShowSelectModal(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            selected && styles.optionTextSelected,
                          ]}
                        >
                          {opt}
                        </Text>
                        {selected ? (
                          <Text style={styles.optionCheck}>✓</Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>
        </>
      )}

      {/* 6. FILE UPLOAD */}
      {field.type === 'file' && (
        <>
          <View style={[styles.fileBox, error ? styles.inputError : null]}>
            {uploading ? (
              <View style={styles.uploadingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.uploadingText}>
                  {t.letters.uploadingFile}
                </Text>
              </View>
            ) : attachment ? (
              <View style={styles.uploadedRow}>
                <View style={styles.fileBadge}>
                  <Text style={styles.fileBadgeText}>📄</Text>
                </View>
                <View style={styles.fileInfo}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {attachment.name}
                  </Text>
                  <Text style={styles.fileMeta}>
                    {attachment.size
                      ? formatFileSize(attachment.size)
                      : attachment.fileType}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.replaceBtn}
                  onPress={promptFilePicker}
                  disabled={disabled}
                >
                  <Text style={styles.replaceBtnText}>
                    {t.letters.replaceFile}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => onChangeAttachment(field.id, null)}
                  disabled={disabled}
                >
                  <Text style={styles.removeBtnText}>{t.letters.removeFile}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.uploadBtn}
                onPress={promptFilePicker}
                activeOpacity={0.75}
                disabled={disabled}
              >
                <Text style={styles.uploadBtnText}>{t.letters.uploadFileBtn}</Text>
                <Text style={styles.uploadHint}>{t.letters.uploadFileHint}</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Bottom Sheet Pilih Sumber Berkas (menghindari batas 3 tombol AlertDialog Android) */}
          <Modal
            visible={showFileSourceModal}
            transparent
            animationType="slide"
            onRequestClose={() => setShowFileSourceModal(false)}
          >
            <Pressable
              style={styles.sheetBackdrop}
              onPress={() => setShowFileSourceModal(false)}
            >
              <Pressable style={styles.sheetCard} onPress={() => {}}>
                <View style={styles.sheetHandle} />
                <Text style={styles.sheetTitle}>{field.label}</Text>
                <Text style={styles.sheetSubtitle}>
                  {t.letters.pickSourceTitle}
                </Text>

                <TouchableOpacity
                  style={styles.sourceOptionRow}
                  onPress={() => handleSelectFileSource('document')}
                  activeOpacity={0.75}
                >
                  <View style={styles.sourceIconBox}>
                    <Text style={styles.sourceIconText}>📄</Text>
                  </View>
                  <Text style={styles.sourceOptionText}>
                    {t.letters.pickDocument}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sourceOptionRow}
                  onPress={() => handleSelectFileSource('camera')}
                  activeOpacity={0.75}
                >
                  <View style={styles.sourceIconBox}>
                    <Text style={styles.sourceIconText}>📷</Text>
                  </View>
                  <Text style={styles.sourceOptionText}>
                    {t.letters.pickCamera}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sourceOptionRow}
                  onPress={() => handleSelectFileSource('gallery')}
                  activeOpacity={0.75}
                >
                  <View style={styles.sourceIconBox}>
                    <Text style={styles.sourceIconText}>🖼️</Text>
                  </View>
                  <Text style={styles.sourceOptionText}>
                    {t.letters.pickGallery}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sourceCancelBtn}
                  onPress={() => setShowFileSourceModal(false)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.sourceCancelBtnText}>
                    {t.common.cancel}
                  </Text>
                </TouchableOpacity>
              </Pressable>
            </Pressable>
          </Modal>
        </>
      )}

      {field.helperText ? (
        <Text style={styles.helperText}>{field.helperText}</Text>
      ) : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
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
    minHeight: 96,
  },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  valueText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
  },
  placeholderText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.textMuted,
    flex: 1,
  },
  pickerIcon: {
    fontSize: 16,
    marginLeft: 8,
  },
  chevronText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textSecondary,
    marginLeft: 8,
  },
  inputError: {
    borderColor: Colors.danger,
    backgroundColor: '#FEF2F2',
  },
  helperText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 5,
    lineHeight: 16,
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.danger,
    marginTop: 5,
  },
  fileBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primaryBorder,
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#F0FDF4',
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  uploadingText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.primaryDark,
  },
  uploadedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  fileBadgeText: {
    fontSize: 16,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  fileMeta: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  replaceBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  replaceBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textPrimary,
  },
  removeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.dangerLight,
  },
  removeBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: '#B91C1C',
  },
  uploadBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  uploadBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.primaryDark,
  },
  uploadHint: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
    textAlign: 'center',
  },
  // Select bottom sheet
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    maxHeight: '65%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  sheetSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: -8,
    marginBottom: 14,
  },
  sourceOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    gap: 12,
  },
  sourceIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceIconText: {
    fontSize: 18,
  },
  sourceOptionText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
  },
  sourceCancelBtn: {
    marginTop: 4,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  sourceCancelBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 4,
  },
  optionRowSelected: {
    backgroundColor: Colors.primaryLight,
  },
  optionText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
  },
  optionTextSelected: {
    fontFamily: Fonts.bold,
    color: Colors.primaryDark,
  },
  optionCheck: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.primaryDark,
    marginLeft: 8,
  },
  // Calendar modal
  centerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  calendarCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 18,
    elevation: 8,
  },
  calendarTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 14,
  },
  calendarNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  calendarNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarNavBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  monthYearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
  },
  monthYearText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.primaryDark,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  dayCellSelected: {
    backgroundColor: Colors.primary,
  },
  dayText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  dayTextSelected: {
    fontFamily: Fonts.bold,
    color: Colors.white,
  },
  yearScroll: {
    maxHeight: 240,
    marginBottom: 8,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  yearChip: {
    width: '30%',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  yearChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  yearChipText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  yearChipTextSelected: {
    fontFamily: Fonts.bold,
    color: Colors.white,
  },
  calendarCloseBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  calendarCloseBtnText: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
});

export default DynamicLetterField;

