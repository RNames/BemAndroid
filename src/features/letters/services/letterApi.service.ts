import { Alert, Linking } from 'react-native';
import auth from '@react-native-firebase/auth';
import { API_BASE_URL } from '../../../shared/constants/api';
import { getTranslations } from '../../../shared/localization';
import type {
  LetterAttachment,
  LetterRequest,
  LetterRequestAttachment,
  LetterService,
} from '../models/Letter.model';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions extends Omit<RequestInit, 'headers'> {
  authRequired?: boolean;
  headers?: Record<string, string>;
}

/**
 * Helper HTTP client dengan injeksi Firebase ID Token otomatis
 * dan auto-retry 1x dengan getIdToken(true) saat menerima HTTP 401.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { authRequired = false, headers = {}, body, ...rest } = options;

  const execute = async (forceRefreshToken: boolean): Promise<Response> => {
    const reqHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...headers,
    };

    const isFormData =
      typeof FormData !== 'undefined' && body instanceof FormData;
    if (!isFormData && body && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }

    if (authRequired) {
      const currentUser = auth().currentUser;
      if (!currentUser) {
        throw new ApiError(getTranslations().letters.loginRequiredError, 401);
      }
      const idToken = await currentUser.getIdToken(forceRefreshToken);
      reqHeaders.Authorization = `Bearer ${idToken}`;
    }

    return fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: reqHeaders,
      body,
    });
  };

  let response = await execute(false);

  // Jika token kadaluarsa/ditolak (401), paksa refresh token sekali lalu ulangi request
  if (response.status === 401 && authRequired && auth().currentUser) {
    response = await execute(true);
  }

  const text = await response.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    throw new ApiError(
      json?.error || `Terjadi kesalahan pada server (HTTP ${response.status})`,
      response.status,
    );
  }

  return json as T;
}

// ─── Endpoint Wrappers ───────────────────────────────────────

export async function getLetterServices(): Promise<LetterService[]> {
  const data = await apiRequest<{ services: LetterService[] }>(
    '/api/letter-services',
  );
  return Array.isArray(data?.services) ? data.services : [];
}

export async function getLetterServiceById(id: string): Promise<LetterService> {
  return apiRequest<LetterService>(
    `/api/letter-services/${encodeURIComponent(id)}`,
  );
}

export interface SubmitLetterRequestPayload {
  serviceId: string;
  applicantName: string;
  applicantNik: string;
  applicantPhone: string;
  applicantAddress: string;
  formData: Record<string, string>;
  attachments: LetterRequestAttachment[];
}

export interface SubmitLetterRequestResponse {
  message: string;
  id: string;
  trackingCode: string;
  request: LetterRequest;
}

export async function submitLetterRequest(
  payload: SubmitLetterRequestPayload,
): Promise<SubmitLetterRequestResponse> {
  return apiRequest<SubmitLetterRequestResponse>('/api/letter-requests', {
    method: 'POST',
    authRequired: true,
    body: JSON.stringify(payload),
  });
}

export async function getMyLetterRequests(): Promise<LetterRequest[]> {
  const data = await apiRequest<{ requests: LetterRequest[] }>(
    '/api/letter-requests/my',
    {
      authRequired: true,
    },
  );
  return Array.isArray(data?.requests) ? data.requests : [];
}

export async function getLetterRequestById(id: string): Promise<LetterRequest> {
  return apiRequest<LetterRequest>(
    `/api/letter-requests/${encodeURIComponent(id)}`,
    {
      authRequired: true,
    },
  );
}

export type UploadedDocumentResponse = Required<
  Pick<LetterAttachment, 'url' | 'publicId' | 'name' | 'fileType' | 'size'>
>;

/**
 * Membuka / mengunduh URL template surat maupun surat jadi PDF lewat browser/viewer HP.
 * Langsung memanggil Linking.openURL agar tidak terhambat false-negative canOpenURL di Android 11+.
 */
export async function openExternalFileUrl(
  url?: string | null,
  fallbackTitle?: string,
): Promise<void> {
  const t = getTranslations();
  if (!url) {
    Alert.alert(
      t.letters.fileUnavailableTitle,
      fallbackTitle
        ? `${fallbackTitle} ${t.letters.fileUnavailableSuffix}`
        : t.letters.fileUnavailableMessage,
    );
    return;
  }

  try {
    await Linking.openURL(url);
  } catch (err: any) {
    Alert.alert(
      t.letters.fileOpenErrorTitle,
      err?.message || t.letters.fileOpenErrorMessage,
    );
  }
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) {
    return '';
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

