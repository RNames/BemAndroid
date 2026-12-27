/**
 * Letter Model
 * Tipe data identik dengan kontrak REST API Layanan & Pengajuan Surat Desa Dlemer
 */

export type LetterCategory =
  | 'Kependudukan'
  | 'Sosial'
  | 'Usaha'
  | 'Pertanahan'
  | 'Nikah & Keluarga'
  | 'Umum'
  | 'Lainnya';

export type LetterCategoryFilter = 'Semua' | LetterCategory;

export const LETTER_CATEGORIES: LetterCategoryFilter[] = [
  'Semua',
  'Kependudukan',
  'Sosial',
  'Usaha',
  'Pertanahan',
  'Nikah & Keluarga',
  'Umum',
  'Lainnya',
];

export type LetterFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'file';

export interface LetterFormField {
  id: string;
  label: string;
  type: LetterFieldType;
  required: boolean;
  placeholder?: string;
  helperText?: string;
  options?: string[]; // Digunakan saat type === 'select'
}

export interface LetterAttachment {
  name: string;
  url: string;
  publicId?: string;
  fileType: string;
  size?: number; // Ukuran dalam bytes
}

export interface LetterStep {
  title: string;
  description: string;
}

export interface LetterService {
  id: string;
  title: string;
  slug: string;
  category: LetterCategory;
  description: string;
  estimatedTime: string;
  fee: string;
  requirements: string[];
  steps: LetterStep[];
  templates: LetterAttachment[];
  formFields: LetterFormField[];
  allowOnlineRequest: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export type LetterRequestStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'rejected';

export type LetterCompletionType = 'pickup' | 'digital' | 'both';

export interface LetterRequestAttachment {
  fieldId: string;
  label: string;
  name: string;
  url: string;
  publicId?: string;
  fileType: string;
  size?: number;
}

export interface LetterRequest {
  id: string;
  trackingCode: string;
  serviceId: string;
  serviceTitle: string;
  serviceCategory: LetterCategory;
  userId: string;
  userEmail: string;
  userName: string;
  userPhotoURL?: string;
  applicantName: string;
  applicantNik: string;
  applicantPhone: string;
  applicantAddress: string;
  formData: Record<string, string>;
  attachments: LetterRequestAttachment[];
  status: LetterRequestStatus;
  adminNote?: string;
  completionType?: LetterCompletionType;
  resultFile?: LetterAttachment | null;
  processedBy?: string;
  processedAt?: number;
  createdAt: number;
  updatedAt: number;
}

