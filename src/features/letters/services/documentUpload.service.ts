import { Platform } from 'react-native';
import {
  pick,
  types,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import {
  apiRequest,
  type UploadedDocumentResponse,
} from './letterApi.service';

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'jpg',
  'jpeg',
  'png',
  'webp',
]);

export interface LocalPickedFile {
  uri: string;
  name: string;
  type: string;
  size?: number | null;
}

function getFileExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function inferMimeFromExtension(ext: string): string {
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'doc':
      return 'application/msword';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    default:
      return 'application/octet-stream';
  }
}

export function validateLocalFile(file: LocalPickedFile): string | null {
  if (typeof file.size === 'number' && file.size > MAX_DOCUMENT_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return `Ukuran file (${sizeMb} MB) melebihi batas maksimal 10 MB.`;
  }

  const normalizedType = (file.type || '').toLowerCase();
  const ext = getFileExtension(file.name || '');

  if (normalizedType && normalizedType !== 'application/octet-stream') {
    if (!ALLOWED_MIME_TYPES.has(normalizedType)) {
      return 'Format file tidak didukung. Gunakan PDF, DOC, DOCX, JPG, PNG, atau WEBP.';
    }
  } else if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    return 'Format file tidak didukung. Gunakan PDF, DOC, DOCX, JPG, PNG, atau WEBP.';
  }

  return null;
}

/**
 * Memilih dokumen (PDF/DOC/DOCX/Gambar) via @react-native-documents/picker.
 * Mengembalikan null jika user membatalkan.
 */
export async function pickDocumentFile(): Promise<LocalPickedFile | null> {
  try {
    const [result] = await pick({
      type: [types.pdf, types.doc, types.docx, types.images],
      allowMultiSelection: false,
    });

    if (!result?.uri) {
      return null;
    }

    const name = result.name || `dokumen_${Date.now()}.pdf`;
    const ext = getFileExtension(name);
    const mimeType =
      result.type && result.type !== 'application/octet-stream'
        ? result.type
        : inferMimeFromExtension(ext);

    return {
      uri: result.uri,
      name,
      type: mimeType,
      size: result.size,
    };
  } catch (err) {
    if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
      return null;
    }
    throw err;
  }
}

/**
 * Ambil foto berkas (KTP/KK) dari kamera atau galeri via react-native-image-picker.
 */
export async function pickImageFile(
  source: 'camera' | 'gallery',
): Promise<LocalPickedFile | null> {
  const launcher = source === 'camera' ? launchCamera : launchImageLibrary;
  const response = await launcher({
    mediaType: 'photo',
    quality: 0.8,
    maxWidth: 2048,
    maxHeight: 2048,
  });

  if (response.didCancel || !response.assets?.[0]?.uri) {
    return null;
  }
  if (response.errorMessage) {
    throw new Error(response.errorMessage);
  }

  const asset = response.assets[0];
  return {
    uri: asset.uri!,
    name: asset.fileName || `berkas_${Date.now()}.jpg`,
    type: asset.type || 'image/jpeg',
    size: asset.fileSize ?? null,
  };
}

/**
 * Upload file lokal ke POST /api/upload/document dengan purpose='attachment'.
 */
export async function uploadLetterAttachment(
  file: LocalPickedFile,
): Promise<UploadedDocumentResponse> {
  const validationError = validateLocalFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const formData = new FormData();

  const normalizedUri =
    Platform.OS === 'ios' && !file.uri.startsWith('file://')
      ? `file://${file.uri}`
      : file.uri;

  formData.append('file', {
    uri: normalizedUri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);

  formData.append('purpose', 'attachment');

  return apiRequest<UploadedDocumentResponse>('/api/upload/document', {
    method: 'POST',
    authRequired: true,
    body: formData,
  });
}

