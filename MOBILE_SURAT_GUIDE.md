# Panduan Integrasi Mobile: Layanan & Pengajuan Surat Desa Dlemer

Dokumen ini adalah spesifikasi teknis lengkap bagi **Mobile Developer** (utama: **React Native + TypeScript**, disertai catatan adaptasi untuk **Flutter / Dart**) untuk mengimplementasikan fitur **Layanan & Pengajuan Surat Desa** pada aplikasi mobile **Desa Dlemer**.

---

## Informasi Umum & Konfigurasi

| Parameter | Nilai / Ketentuan |
| --- | --- |
| **Base URL (Production)** | `https://risetbemgtd2026.vercel.app` (wajib configurable via environment variable, mis. `API_BASE_URL` / `EXPO_PUBLIC_API_BASE_URL` / `--dart-define=API_BASE_URL`) |
| **Autentikasi** | Firebase Auth — **Google Sign-In** (proyek Firebase yang **sama** dengan Portal Web Desa Dlemer) |
| **Header Auth** | `Authorization: Bearer <firebase_id_token>` |
| **Format Timestamp** | Unix epoch dalam **milidetik** (`number`, contoh: `1766820000000`) |
| **Tema Visual Desa Dlemer** | Primary Emerald `#1B4332`, Accent Gold `#C9A84C`, Background Canvas `#FAFAF8` |

> **Penting — Sinkronisasi Web Portal ↔ Aplikasi Mobile:**
> Warga yang mengajukan surat melalui **Portal Web** (`https://risetbemgtd2026.vercel.app/surat`) secara eksplisit diarahkan untuk membuka **Aplikasi Mobile Desa Dlemer** dan login menggunakan **akun Google yang sama** agar dapat memantau status pengajuan secara real-time (`Menunggu` → `Diproses` → `Selesai`) serta mengunduh surat digital bertanda tangan (PDF). Karena Web dan Mobile terhubung ke proyek Firebase Auth yang sama, `user.uid` dan `user.email` otomatis cocok pada endpoint `GET /api/letter-requests/my`.

---

## Daftar Isi

1. [Ringkasan Fitur & Alur Pengguna (Screen Flow)](#1-ringkasan-fitur--alur-pengguna-screen-flow)
2. [Skema Data & TypeScript Interfaces](#2-skema-data--typescript-interfaces)
3. [Kontrak REST API Lengkap](#3-kontrak-rest-api-lengkap)
4. [Contoh Implementasi React Native (+ Catatan Flutter)](#4-contoh-implementasi-react-native--catatan-flutter)
5. [Catatan Penting & Edge Cases](#5-catatan-penting--edge-cases)

---

## 1. Ringkasan Fitur & Alur Pengguna (Screen Flow)

Fitur **Layanan & Pengajuan Surat Desa** terdiri dari **4 layar utama** (ditambah layar detail tracking pengajuan):

```mermaid
flowchart TD
    S1["Screen 1: Daftar Layanan Surat\n(Publik — Search & Filter Kategori)"]
    S2["Screen 2: Detail Layanan Surat\n(Publik — Syarat, Panduan, Unduh Template)"]
    DL["Unduh Format / Template Surat\n(Tanpa Login — Linking.openURL)"]
    AUTH{"Sudah Login\nGoogle?"}
    LOGIN["Firebase Google Sign-In"]
    S3["Screen 3: Form Pengajuan Dinamis\n(Data Pemohon + formFields + Upload Berkas)"]
    OK["Sukses Pengajuan\n(Tampil Tracking Code SRT-YYYY-XXXX)"]
    S4["Screen 4: Surat Saya\n(Riwayat & Tracking Pengajuan User)"]
    S4D["Detail Pengajuan & Hasil Surat\n(adminNote + pickup / digital / both)"]

    S1 -->|Pilih layanan| S2
    S1 -->|Tab / Tombol 'Surat Saya'| AUTH
    S2 -->|Klik Unduh Template| DL
    S2 -->|Klik 'Ajukan Surat'\njika allowOnlineRequest === true| AUTH
    AUTH -->|Belum| LOGIN --> S3
    AUTH -->|Sudah| S3
    AUTH -->|Dari 'Surat Saya' sudah login| S4
    S3 -->|Submit POST /api/letter-requests| OK --> S4
    S4 -->|Pilih item pengajuan| S4D
```

### Screen 1: Daftar Layanan Surat (`LetterCatalogScreen`)
- **Akses:** Publik (tidak wajib login).
- **Sumber Data:** `GET /api/letter-services` (hanya mengembalikan layanan dengan `isActive === true`).
- **Komponen UI Utama:**
  - **Search Bar:** Pencarian client-side berdasarkan `title`, `description`, atau `category`.
  - **Filter Kategori (Horizontal Chips):** `Semua`, `Kependudukan`, `Sosial`, `Usaha`, `Pertanahan`, `Nikah & Keluarga`, `Umum`, `Lainnya`.
  - **Kartu Layanan Surat:** Menampilkan:
    - Badge kategori (`service.category`).
    - **Badge Mode Layanan:**
      - Jika `allowOnlineRequest === true` → Badge hijau **"Pengajuan Online"**.
      - Jika `allowOnlineRequest === false` → Badge netral/amber **"Unduh Format Saja"**.
    - Judul (`title`), ringkasan deskripsi (`description`, max 2–3 baris).
    - Metadata ringkas: estimasi waktu (`estimatedTime`), biaya (`fee`), jumlah persyaratan (`requirements.length`), dan jumlah file template (`templates.length`).
  - **Akses Cepat ke "Surat Saya":** Tombol header atau tab navigasi untuk langsung menuju **Screen 4**.

### Screen 2: Detail Layanan Surat (`LetterDetailScreen`)
- **Akses:** Publik (tidak wajib login).
- **Sumber Data:** `GET /api/letter-services/:id` (atau menerima objek awal dari Screen 1 lalu me-refresh dari API).
- **Komponen UI Utama:**
  - Header layanan: kategori, badge mode, judul, deskripsi lengkap, pill **Estimasi Waktu** (`estimatedTime`) dan **Biaya** (`fee`).
  - **Persyaratan Berkas (Checklist):** Daftar item dari `service.requirements` dengan ikon centang agar warga dapat menyiapkan berkas.
  - **Panduan Langkah-Langkah (Step-by-Step):** Daftar bernomor (`1, 2, 3...`) dari `service.steps` menampilkan `step.title` dan `step.description`.
  - **Format / Template Surat (Unduh Tanpa Login):**
    - Jika `service.templates.length > 0`, tampilkan daftar file (`name`, `fileType`, `size`) lengkap dengan tombol **"Unduh Format / Template"** yang langsung membuka/mengunduh `template.url` **tanpa mewajibkan login**.
  - **Tombol Aksi Bawah (Sticky Footer CTA):**
    - Jika `service.allowOnlineRequest === true`: tampilkan tombol utama **"Ajukan Surat Online"**. Jika user belum login, jalankan Google Sign-In terlebih dahulu lalu lanjut ke **Screen 3**.
    - Jika `service.allowOnlineRequest === false`: sembunyikan tombol pengajuan online dan tampilkan kotak informasi: *"Layanan ini tidak menggunakan pengajuan online. Silakan unduh format surat di atas, cetak, isi, dan bawa ke Balai Desa Dlemer bersama berkas persyaratan."*

### Screen 3: Form Pengajuan Dinamis (`LetterRequestFormScreen`)
- **Akses:** Wajib login Firebase Google Sign-In.
- **Komponen UI Utama:**
  - **Banner Akun Aktif:** Tampilkan avatar, nama, dan email Google user yang sedang login (jelaskan bahwa status surat akan tercatat pada akun ini).
  - **Bagian 1 — Data Dasar Pemohon (Wajib untuk semua layanan):**
    1. `applicantName` — Nama Lengkap sesuai KTP (wajib).
    2. `applicantNik` — NIK 16 digit numerik (wajib, validasi tepat 16 digit angka).
    3. `applicantPhone` — Nomor WhatsApp aktif (wajib, mis. `081234567890`).
    4. `applicantAddress` — Alamat lengkap / RT / RW / Dusun (wajib).
  - **Bagian 2 — Form Dinamis (`service.formFields`):**
    Render setiap field secara berurutan sesuai `field.type`:
    - `text` → `TextInput` satu baris (gunakan `placeholder` & `helperText`).
    - `textarea` → `TextInput` multiline (`numberOfLines={4}`).
    - `number` → `TextInput` dengan `keyboardType="numeric"`.
    - `date` → DatePicker native/modal, simpan value dalam format string `YYYY-MM-DD`.
    - `select` → Dropdown / BottomSheet / Modal Picker dengan opsi dari `field.options`.
    - `file` → File/Image Picker (PDF, DOC, DOCX, JPG, PNG, WEBP, maks. 10MB). Begitu dipilih, langsung upload ke `POST /api/upload/document` (`purpose: 'attachment'`), tampilkan indikator progress, lalu simpan metadata hasilnya ke array `attachments` (`fieldId: field.id`, `label: field.label`, `name`, `url`, `publicId`, `fileType`, `size`).
  - **Submit:** Kirim payload JSON ke `POST /api/letter-requests`.
  - **State Sukses:** Tampilkan `trackingCode` (contoh: `SRT-2026-K9M2`) dengan tombol **Salin Kode** dan tombol **"Lihat di Surat Saya"** menuju **Screen 4**.

### Screen 4: Riwayat & Tracking Pengajuan Saya ("Surat Saya")
- **Akses:** Wajib login Firebase Google Sign-In. Jika belum login, tampilkan layar ajakan masuk dengan tombol **"Masuk dengan Google"** (dengan catatan: *gunakan akun Google yang sama jika sebelumnya mengajukan lewat Website Desa Dlemer*).
- **Sumber Data:**
  - Daftar pengajuan: `GET /api/letter-requests/my` (terurut terbaru di atas, dukung *pull-to-refresh*).
  - Detail pengajuan: `GET /api/letter-requests/:id`.
- **Status Badge:**

| Nilai `status` | Label UI | Warna Rekomendasi | Deskripsi Singkat |
| --- | --- | --- | --- |
| `pending` | **Menunggu** | Amber (`#B45309` / bg `#FEF3C7`) | Pengajuan diterima, menunggu verifikasi perangkat desa |
| `processing` | **Diproses** | Biru (`#1D4ED8` / bg `#DBEAFE`) | Pengajuan sedang diverifikasi / dibuat oleh admin desa |
| `completed` | **Selesai** | Emerald (`#1B4332` / bg `#D1FAE5`) | Surat selesai diproses (cek `completionType` & `resultFile`) |
| `rejected` | **Ditolak** | Merah (`#B91C1C` / bg `#FEE2E2`) | Pengajuan ditolak, lihat `adminNote` untuk alasan & perbaikan |

- **Detail Pengajuan & Catatan Admin (`adminNote`):**
  - Tampilkan `trackingCode`, `serviceTitle`, `serviceCategory`, tanggal ajuan (`createdAt`), tanggal diproses (`processedAt`), ringkasan data pemohon, jawaban `formData`, serta daftar lampiran `attachments`.
  - Jika `adminNote` tidak kosong, tampilkan pada kotak khusus **"Catatan Perangkat Desa"** (sangat penting terutama pada status `processing`, `completed`, dan `rejected`).
- **Penanganan Kondisional saat `status === 'completed'`:**
  - **`completionType === 'pickup'`**: Tampilkan kartu info hijau/emerald **"Surat Siap Diambil di Balai Desa"** disertai jam layanan / instruksi dari `adminNote` (jika ada) dan `trackingCode` untuk ditunjukkan ke petugas.
  - **`completionType === 'digital'`**: Tampilkan kartu **"Surat Digital Tersedia"** dengan nama file (`resultFile.name`), ukuran file, dan tombol utama **"Unduh Surat Jadi (PDF)"** yang membuka/mengunduh `resultFile.url`.
  - **`completionType === 'both'`**: Tampilkan **keduanya** secara bersamaan:
    1. Tombol **"Unduh Surat Jadi (PDF)"** dari `resultFile.url` (jika `resultFile?.url` ada).
    2. Kartu info **"Surat Fisik Juga Dapat Diambil di Balai Desa"** + `adminNote`.
  - **Fallback Defensif:** Jika suatu saat `status === 'completed'` namun `completionType` bernilai `undefined`, cek `resultFile?.url`: jika ada tampilkan tombol unduh PDF, jika tidak ada tampilkan info pengambilan di Balai Desa.

---

## 2. Skema Data & TypeScript Interfaces

Seluruh tipe di bawah ini **identik 100%** dengan definisi di `lib/types.ts` pada backend Desa Dlemer. Salin langsung ke file `src/types/letter.ts` pada proyek React Native Anda.

```ts
export type LetterCategory =
  | 'Kependudukan'
  | 'Sosial'
  | 'Usaha'
  | 'Pertanahan'
  | 'Nikah & Keluarga'
  | 'Umum'
  | 'Lainnya';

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
  estimatedTime: string; // Contoh: "1-2 Hari Kerja"
  fee: string;           // Contoh: "Gratis"
  requirements: string[];
  steps: LetterStep[];
  templates: LetterAttachment[];
  formFields: LetterFormField[];
  allowOnlineRequest: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt: number;     // Unix timestamp (ms)
  updatedAt: number;     // Unix timestamp (ms)
}

export type LetterRequestStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'rejected';

export type LetterCompletionType = 'pickup' | 'digital' | 'both';

export interface LetterRequestAttachment {
  fieldId: string;       // Cocok dengan LetterFormField.id (type === 'file')
  label: string;         // Cocok dengan LetterFormField.label
  name: string;          // Nama file asli
  url: string;           // URL hasil POST /api/upload/document
  publicId?: string;     // Cloudinary public_id
  fileType: string;      // MIME type atau ekstensi file
  size?: number;         // Ukuran dalam bytes
}

export interface LetterRequest {
  id: string;
  trackingCode: string;  // Contoh: "SRT-2026-AB12"
  serviceId: string;
  serviceTitle: string;
  serviceCategory: LetterCategory;
  userId: string;        // Firebase Auth UID
  userEmail: string;
  userName: string;
  userPhotoURL?: string;
  applicantName: string;
  applicantNik: string;
  applicantPhone: string;
  applicantAddress: string;
  formData: Record<string, string>; // Key = LetterFormField.id (non-file)
  attachments: LetterRequestAttachment[];
  status: LetterRequestStatus;
  adminNote?: string;
  completionType?: LetterCompletionType;
  resultFile?: LetterAttachment | null;
  processedBy?: string;
  processedAt?: number;  // Unix timestamp (ms)
  createdAt: number;     // Unix timestamp (ms)
  updatedAt: number;     // Unix timestamp (ms)
}
```

### Catatan Adaptasi Model Data untuk Flutter (Dart)
- Konversi `createdAt`, `updatedAt`, dan `processedAt` (`int`) dengan `DateTime.fromMillisecondsSinceEpoch(ms)`.
- Field opsional (`adminNote`, `completionType`, `resultFile`, `processedBy`, `processedAt`, `userPhotoURL`, `publicId`, `size`, `placeholder`, `helperText`, `options`) harus bertipe nullable (`String?`, `int?`, `List<String>?`, `LetterAttachment?`) dan aman terhadap nilai `null` atau key yang tidak ada di JSON.
- `formData` dipetakan sebagai `Map<String, String>` (gunakan `Map<String, dynamic>` lalu `.map((k, v) => MapEntry(k, v?.toString() ?? ''))` agar defensif).

---

## 3. Kontrak REST API Lengkap

Semua endpoint berada di bawah `API_BASE_URL` (default production: `https://risetbemgtd2026.vercel.app`). Seluruh route layanan surat dikonfigurasi `force-dynamic` (tidak di-cache di edge) sehingga data selalu segar.

Format standar respons error pada seluruh endpoint:
```json
{
  "error": "Pesan error yang menjelaskan penyebab kegagalan"
}
```

---

### 3.1 Daftar Layanan Surat Aktif

Mengambil semua jenis layanan surat yang aktif (`isActive === true`), terurut dari yang terbaru (`createdAt` descending).

- **Method & Path:** `GET /api/letter-services`
- **Auth:** Tidak diperlukan (Publik).
- **Headers:**
  ```http
  Accept: application/json
  ```
- **Query Params:** Tidak ada.
- **Response `200 OK`:**
  ```json
  {
    "services": [
      {
        "id": "letter_svc_1766820000000",
        "title": "Surat Keterangan Domisili",
        "slug": "surat-keterangan-domisili",
        "category": "Kependudukan",
        "description": "Surat resmi yang menerangkan alamat tempat tinggal warga di wilayah Desa Dlemer.",
        "estimatedTime": "1-2 Hari Kerja",
        "fee": "Gratis",
        "requirements": [
          "Fotokopi / Foto KTP pemohon",
          "Fotokopi / Foto Kartu Keluarga (KK)",
          "Surat Pengantar RT/RW setempat"
        ],
        "steps": [
          {
            "title": "Siapkan Berkas",
            "description": "Pastikan foto KTP, KK, dan pengantar RT/RW jelas dan terbaca."
          },
          {
            "title": "Ajukan Secara Online",
            "description": "Isi formulir pengajuan dan unggah dokumen persyaratan."
          },
          {
            "title": "Pantau Status & Ambil/Unduh Surat",
            "description": "Pantau progres di menu Surat Saya hingga status Selesai."
          }
        ],
        "templates": [
          {
            "name": "Format_Pengantar_RTRW.pdf",
            "url": "https://res.cloudinary.com/demo/raw/upload/v1766820000/desa-cms/letter-templates/1766820000_Format_Pengantar_RTRW.pdf",
            "publicId": "desa-cms/letter-templates/1766820000_Format_Pengantar_RTRW.pdf",
            "fileType": "application/pdf",
            "size": 148290
          }
        ],
        "formFields": [
          {
            "id": "keperluan",
            "label": "Keperluan Pengajuan",
            "type": "textarea",
            "required": true,
            "placeholder": "Contoh: Persyaratan pendaftaran sekolah / melamar kerja",
            "helperText": "Jelaskan secara singkat tujuan pembuatan surat"
          },
          {
            "id": "status_tinggal",
            "label": "Status Tempat Tinggal",
            "type": "select",
            "required": true,
            "options": ["Rumah Sendiri", "Menumpang Keluarga", "Kontrak / Kos"]
          },
          {
            "id": "foto_ktp",
            "label": "Foto KTP Asli",
            "type": "file",
            "required": true,
            "helperText": "Format JPG/PNG/PDF, maksimal 10MB"
          }
        ],
        "allowOnlineRequest": true,
        "isActive": true,
        "createdBy": "uid_admin_01",
        "createdAt": 1766820000000,
        "updatedAt": 1766820000000
      }
    ]
  }
  ```
- **Error Responses:**
  - `500 Internal Server Error`: `{ "error": "Failed to fetch letter services" }`

---

### 3.2 Detail Layanan Surat

Mengambil detail lengkap satu layanan surat berdasarkan `id`.

- **Method & Path:** `GET /api/letter-services/:id`
- **Auth:** Tidak diperlukan (Publik).
- **Headers:**
  ```http
  Accept: application/json
  ```
- **Path Params:**
  - `id` (`string`, wajib): ID dokumen `LetterService` (contoh: `letter_svc_1766820000000`).
- **Response `200 OK`:**
  Mengembalikan objek `LetterService` secara langsung (**bukan** dibungkus `{ service: ... }`):
  ```json
  {
    "id": "letter_svc_1766820000000",
    "title": "Surat Keterangan Domisili",
    "slug": "surat-keterangan-domisili",
    "category": "Kependudukan",
    "description": "Surat resmi yang menerangkan alamat tempat tinggal warga di wilayah Desa Dlemer.",
    "estimatedTime": "1-2 Hari Kerja",
    "fee": "Gratis",
    "requirements": ["Fotokopi / Foto KTP pemohon"],
    "steps": [
      { "title": "Siapkan Berkas", "description": "Siapkan KTP dan KK asli." }
    ],
    "templates": [],
    "formFields": [],
    "allowOnlineRequest": true,
    "isActive": true,
    "createdBy": "uid_admin_01",
    "createdAt": 1766820000000,
    "updatedAt": 1766820000000
  }
  ```
- **Error Responses:**
  - `404 Not Found` (layanan tidak ditemukan atau `isActive === false` untuk user non-admin):
    ```json
    { "error": "Layanan surat tidak ditemukan" }
    ```
  - `500 Internal Server Error`: `{ "error": "Failed to fetch letter service" }`

---

### 3.3 Upload Dokumen Persyaratan

Mengunggah berkas lampiran untuk field dinamis bertipe `file` ke Cloudinary melalui backend sebelum mengirim `POST /api/letter-requests`.

- **Method & Path:** `POST /api/upload/document`
- **Auth:** Wajib Firebase ID Token (`Authorization: Bearer <firebase_id_token>`).
- **Headers:**
  ```http
  Authorization: Bearer <firebase_id_token>
  ```
  > **Catatan React Native:** Saat menggunakan `fetch` dengan `FormData`, **jangan** set header `Content-Type: multipart/form-data` secara manual agar boundary di-generate otomatis oleh runtime.
- **Request Body (`multipart/form-data`):**

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `file` | File / Binary | Ya | File yang diunggah. Format didukung: **PDF** (`application/pdf`), **DOC** (`application/msword`), **DOCX** (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`), **JPG/JPEG** (`image/jpeg`), **PNG** (`image/png`), **WEBP** (`image/webp`). **Maksimal 10 MB** (`10 * 1024 * 1024` bytes). |
| `purpose` | `string` | Disarankan | Selalu kirim `'attachment'` dari aplikasi mobile warga. (Nilai `'template'` dan `'result'` hanya untuk Admin dan akan ditolak `403` jika dipanggil akun warga). |

- **Response `200 OK`:**
  ```json
  {
    "url": "https://res.cloudinary.com/demo/image/upload/v1766821111/desa-cms/letter-attachments/1766821111_ktp_budi.jpg",
    "publicId": "desa-cms/letter-attachments/1766821111_ktp_budi",
    "name": "ktp_budi.jpg",
    "fileType": "image/jpeg",
    "size": 845120
  }
  ```
- **Error Responses:**
  - `400 Bad Request` (file kosong, format tidak didukung, atau ukuran > 10MB):
    ```json
    { "error": "Ukuran file maksimal 10MB" }
    ```
  - `401 Unauthorized` (header token kosong, kadaluarsa, atau tidak valid):
    ```json
    { "error": "Unauthorized" }
    ```
  - `403 Forbidden` (mencoba upload dengan `purpose: 'template'` atau `'result'` menggunakan akun non-admin):
    ```json
    { "error": "Forbidden" }
    ```
  - `500 Internal Server Error`: `{ "error": "Failed to upload document" }`

---

### 3.4 Buat Pengajuan Surat Baru

Mengirim formulir pengajuan surat baru untuk layanan dengan `allowOnlineRequest === true`. Backend otomatis memvalidasi data dasar, keberadaan & status aktif layanan, seluruh `formFields` wajib (`formData` untuk non-file dan `attachments` untuk `type === 'file'`), serta men-generate `id` dan `trackingCode` (`SRT-YYYY-XXXX`).

- **Method & Path:** `POST /api/letter-requests`
- **Auth:** Wajib Firebase ID Token (`Authorization: Bearer <firebase_id_token>`).
- **Headers:**
  ```http
  Authorization: Bearer <firebase_id_token>
  Content-Type: application/json
  ```
- **Request Body (JSON):**
  ```json
  {
    "serviceId": "letter_svc_1766820000000",
    "applicantName": "Budi Santoso",
    "applicantNik": "3526011205950001",
    "applicantPhone": "081234567890",
    "applicantAddress": "Dusun Krajan RT 02 / RW 01, Desa Dlemer",
    "formData": {
      "keperluan": "Persyaratan administrasi melamar pekerjaan",
      "status_tinggal": "Rumah Sendiri"
    },
    "attachments": [
      {
        "fieldId": "foto_ktp",
        "label": "Foto KTP Asli",
        "name": "ktp_budi.jpg",
        "url": "https://res.cloudinary.com/demo/image/upload/v1766821111/desa-cms/letter-attachments/1766821111_ktp_budi.jpg",
        "publicId": "desa-cms/letter-attachments/1766821111_ktp_budi",
        "fileType": "image/jpeg",
        "size": 845120
      }
    ]
  }
  ```
- **Response `201 Created`:**
  ```json
  {
    "message": "Pengajuan surat berhasil dikirim",
    "id": "letter_req_1766821500000",
    "trackingCode": "SRT-2026-K9M2",
    "request": {
      "id": "letter_req_1766821500000",
      "trackingCode": "SRT-2026-K9M2",
      "serviceId": "letter_svc_1766820000000",
      "serviceTitle": "Surat Keterangan Domisili",
      "serviceCategory": "Kependudukan",
      "userId": "firebase_uid_12345",
      "userEmail": "budi.santoso@gmail.com",
      "userName": "Budi Santoso",
      "userPhotoURL": "https://lh3.googleusercontent.com/...",
      "applicantName": "Budi Santoso",
      "applicantNik": "3526011205950001",
      "applicantPhone": "081234567890",
      "applicantAddress": "Dusun Krajan RT 02 / RW 01, Desa Dlemer",
      "formData": {
        "keperluan": "Persyaratan administrasi melamar pekerjaan",
        "status_tinggal": "Rumah Sendiri"
      },
      "attachments": [
        {
          "fieldId": "foto_ktp",
          "label": "Foto KTP Asli",
          "name": "ktp_budi.jpg",
          "url": "https://res.cloudinary.com/demo/image/upload/v1766821111/desa-cms/letter-attachments/1766821111_ktp_budi.jpg",
          "publicId": "desa-cms/letter-attachments/1766821111_ktp_budi",
          "fileType": "image/jpeg",
          "size": 845120
        }
      ],
      "status": "pending",
      "createdAt": 1766821500000,
      "updatedAt": 1766821500000
    }
  }
  ```
- **Error Responses:**
  - `400 Bad Request` (field wajib kosong, NIK tidak valid, layanan tidak membuka pengajuan online `allowOnlineRequest === false`, atau dynamic `formFields` wajib belum terisi/terunggah):
    ```json
    { "error": "Field wajib 'Foto KTP Asli' harus diunggah" }
    ```
  - `401 Unauthorized`: `{ "error": "Unauthorized" }`
  - `404 Not Found` (`serviceId` tidak ditemukan atau layanan tidak aktif):
    ```json
    { "error": "Layanan surat tidak ditemukan atau tidak aktif" }
    ```
  - `500 Internal Server Error`: `{ "error": "Failed to create letter request" }`

---

### 3.5 Daftar Pengajuan Surat Milik User ("Surat Saya")

Mengambil seluruh riwayat pengajuan surat milik akun Google yang sedang login (`userId === firebaseAuth.uid`), baik yang diajukan melalui **Aplikasi Mobile** maupun melalui **Portal Web**, terurut dari yang terbaru (`createdAt` descending).

- **Method & Path:** `GET /api/letter-requests/my`
- **Auth:** Wajib Firebase ID Token (`Authorization: Bearer <firebase_id_token>`).
- **Headers:**
  ```http
  Authorization: Bearer <firebase_id_token>
  Accept: application/json
  ```
- **Response `200 OK`:**
  ```json
  {
    "requests": [
      {
        "id": "letter_req_1766821500000",
        "trackingCode": "SRT-2026-K9M2",
        "serviceId": "letter_svc_1766820000000",
        "serviceTitle": "Surat Keterangan Domisili",
        "serviceCategory": "Kependudukan",
        "userId": "firebase_uid_12345",
        "userEmail": "budi.santoso@gmail.com",
        "userName": "Budi Santoso",
        "userPhotoURL": "https://lh3.googleusercontent.com/...",
        "applicantName": "Budi Santoso",
        "applicantNik": "3526011205950001",
        "applicantPhone": "081234567890",
        "applicantAddress": "Dusun Krajan RT 02 / RW 01, Desa Dlemer",
        "formData": {
          "keperluan": "Persyaratan administrasi melamar pekerjaan",
          "status_tinggal": "Rumah Sendiri"
        },
        "attachments": [
          {
            "fieldId": "foto_ktp",
            "label": "Foto KTP Asli",
            "name": "ktp_budi.jpg",
            "url": "https://res.cloudinary.com/demo/image/upload/v1766821111/desa-cms/letter-attachments/1766821111_ktp_budi.jpg",
            "publicId": "desa-cms/letter-attachments/1766821111_ktp_budi",
            "fileType": "image/jpeg",
            "size": 845120
          }
        ],
        "status": "completed",
        "adminNote": "Surat sudah ditandatangani Kepala Desa. Anda dapat mengunduh versi PDF atau mengambil versi cetak di Balai Desa pada jam kerja (08.00–14.00 WIB).",
        "completionType": "both",
        "resultFile": {
          "name": "SK_Domisili_Budi_Santoso.pdf",
          "url": "https://res.cloudinary.com/demo/raw/upload/v1766829000/desa-cms/letter-results/1766829000_SK_Domisili_Budi_Santoso.pdf",
          "publicId": "desa-cms/letter-results/1766829000_SK_Domisili_Budi_Santoso.pdf",
          "fileType": "application/pdf",
          "size": 215400
        },
        "processedBy": "uid_admin_01",
        "processedAt": 1766829000000,
        "createdAt": 1766821500000,
        "updatedAt": 1766829000000
      }
    ]
  }
  ```
- **Error Responses:**
  - `401 Unauthorized`: `{ "error": "Unauthorized" }`
  - `500 Internal Server Error`: `{ "error": "Failed to fetch your letter requests" }`

---

### 3.6 Detail Pengajuan Surat

Mengambil detail lengkap satu pengajuan surat. Hanya dapat diakses oleh **pemilik pengajuan** (`request.userId === user.uid`) atau **admin desa**.

- **Method & Path:** `GET /api/letter-requests/:id`
- **Auth:** Wajib Firebase ID Token (`Authorization: Bearer <firebase_id_token>`).
- **Headers:**
  ```http
  Authorization: Bearer <firebase_id_token>
  Accept: application/json
  ```
- **Path Params:**
  - `id` (`string`, wajib): ID dokumen `LetterRequest` (contoh: `letter_req_1766821500000`).
- **Response `200 OK`:**
  Mengembalikan objek `LetterRequest` secara langsung (sama seperti elemen array pada `3.5`).
- **Error Responses:**
  - `401 Unauthorized`: `{ "error": "Unauthorized" }`
  - `403 Forbidden` (user login bukan pemilik pengajuan dan bukan admin):
    ```json
    { "error": "Forbidden" }
    ```
  - `404 Not Found`: `{ "error": "Pengajuan surat tidak ditemukan" }`
  - `500 Internal Server Error`: `{ "error": "Failed to fetch letter request" }`

---

## 4. Contoh Implementasi React Native (+ Catatan Flutter)

Contoh berikut mengasumsikan proyek React Native TypeScript menggunakan:
- `@react-native-firebase/auth` (atau `firebase/auth` jika memakai Expo / Firebase JS SDK)
- `@react-native-documents/picker` (atau `react-native-document-picker` / `expo-document-picker`)
- `react-native-image-picker` (opsional, untuk ambil foto KTP/KK langsung dari kamera atau galeri)
- `@react-native-community/datetimepicker` (untuk field bertipe `date`)

---

### 4.1 Helper `apiClient` dengan Firebase ID Token & Auto-Refresh 401

Simpan di `src/services/letterApi.ts`:

```ts
import auth from '@react-native-firebase/auth';
import type {
  LetterAttachment,
  LetterRequest,
  LetterRequestAttachment,
  LetterService,
} from '../types/letter';

// Ambil dari env (.env via react-native-config / Expo EXPO_PUBLIC_API_BASE_URL)
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://risetbemgtd2026.vercel.app';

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
 * dan retry 1x dengan getIdToken(true) ketika menerima HTTP 401.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { authRequired = false, headers = {}, body, ...rest } = options;

  const execute = async (forceRefreshToken: boolean): Promise<Response> => {
    const reqHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...headers,
    };

    // Jangan set Content-Type untuk FormData agar boundary diisi otomatis oleh runtime RN
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    if (!isFormData && body && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }

    if (authRequired) {
      const currentUser = auth().currentUser;
      if (!currentUser) {
        throw new ApiError('Silakan masuk dengan akun Google terlebih dahulu.', 401);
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
      response.status
    );
  }

  return json as T;
}

// ---------- Endpoint Wrappers ----------

export async function getLetterServices(): Promise<LetterService[]> {
  const data = await apiRequest<{ services: LetterService[] }>('/api/letter-services');
  return data.services ?? [];
}

export async function getLetterServiceById(id: string): Promise<LetterService> {
  return apiRequest<LetterService>(`/api/letter-services/${encodeURIComponent(id)}`);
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
  payload: SubmitLetterRequestPayload
): Promise<SubmitLetterRequestResponse> {
  return apiRequest<SubmitLetterRequestResponse>('/api/letter-requests', {
    method: 'POST',
    authRequired: true,
    body: JSON.stringify(payload),
  });
}

export async function getMyLetterRequests(): Promise<LetterRequest[]> {
  const data = await apiRequest<{ requests: LetterRequest[] }>('/api/letter-requests/my', {
    authRequired: true,
  });
  return data.requests ?? [];
}

export async function getLetterRequestById(id: string): Promise<LetterRequest> {
  return apiRequest<LetterRequest>(`/api/letter-requests/${encodeURIComponent(id)}`, {
    authRequired: true,
  });
}

export type UploadedDocumentResponse = Required<
  Pick<LetterAttachment, 'url' | 'publicId' | 'name' | 'fileType' | 'size'>
>;
```

---

### 4.2 Upload Dokumen Menggunakan `FormData` (Document Picker / Image Picker)

Simpan di `src/services/documentUpload.ts`:

```ts
import { Platform } from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { apiRequest, type UploadedDocumentResponse } from './letterApi';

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

export interface LocalPickedFile {
  uri: string;
  name: string;
  type: string;
  size?: number | null;
}

export function validateLocalFile(file: LocalPickedFile): string | null {
  if (typeof file.size === 'number' && file.size > MAX_DOCUMENT_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return `Ukuran file (${sizeMb} MB) melebihi batas maksimal 10 MB.`;
  }

  const normalizedType = (file.type || '').toLowerCase();
  if (normalizedType && !ALLOWED_MIME_TYPES.has(normalizedType)) {
    return 'Format file tidak didukung. Gunakan PDF, DOC, DOCX, JPG, PNG, atau WEBP.';
  }

  return null;
}

/**
 * Memilih dokumen (PDF/DOC/DOCX/Gambar) via Document Picker.
 * Mengembalikan null jika user membatalkan.
 */
export async function pickDocumentFile(): Promise<LocalPickedFile | null> {
  try {
    const [result] = await pick({
      type: [types.pdf, types.doc, types.docx, types.images],
      allowMultiSelection: false,
    });

    if (!result?.uri) return null;

    return {
      uri: result.uri,
      name: result.name || `dokumen_${Date.now()}.pdf`,
      type: result.type || 'application/octet-stream',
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
 * Alternatif: Ambil foto berkas (KTP/KK) dari kamera atau galeri via Image Picker.
 */
export async function pickImageFile(
  source: 'camera' | 'gallery'
): Promise<LocalPickedFile | null> {
  const launcher = source === 'camera' ? launchCamera : launchImageLibrary;
  const response = await launcher({
    mediaType: 'photo',
    quality: 0.85,      // Jaga teks KTP tetap tajam sambil menekan ukuran < 10MB
    maxWidth: 2048,
    maxHeight: 2048,
  });

  if (response.didCancel || !response.assets?.[0]?.uri) return null;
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
  file: LocalPickedFile
): Promise<UploadedDocumentResponse> {
  const validationError = validateLocalFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const formData = new FormData();

  // Pada iOS kadang perlu menjaga prefix file:// atau menghapusnya sesuai versi RN;
  // RN 0.72+ mendukung file:// dan content:// langsung pada FormData.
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
```

---

### 4.3 Komponen Render Dynamic `formFields`

Komponen berikut menangani seluruh 6 tipe `LetterFieldType` (`text`, `textarea`, `number`, `date`, `select`, `file`). Simpan di `src/components/DynamicLetterField.tsx`:

```tsx
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import type { LetterFormField, LetterRequestAttachment } from '../types/letter';
import {
  pickDocumentFile,
  pickImageFile,
  uploadLetterAttachment,
} from '../services/documentUpload';

interface DynamicLetterFieldProps {
  field: LetterFormField;
  value: string;
  attachment?: LetterRequestAttachment;
  error?: string;
  onChangeText: (fieldId: string, value: string) => void;
  onChangeAttachment: (fieldId: string, attachment: LetterRequestAttachment | null) => void;
}

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DynamicLetterField: React.FC<DynamicLetterFieldProps> = ({
  field,
  value,
  attachment,
  error,
  onChangeText,
  onChangeAttachment,
}) => {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showSelectModal, setShowSelectModal] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleUploadFromSource = async (mode: 'document' | 'camera' | 'gallery') => {
    try {
      const picked =
        mode === 'document'
          ? await pickDocumentFile()
          : await pickImageFile(mode);

      if (!picked) return;

      setUploading(true);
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
      Alert.alert('Gagal Mengunggah Berkas', err?.message || 'Silakan coba lagi.');
    } finally {
      setUploading(false);
    }
  };

  const promptFilePicker = () => {
    Alert.alert(field.label, 'Pilih sumber berkas (maks. 10 MB):', [
      { text: 'Pilih Dokumen (PDF/DOC/Gambar)', onPress: () => handleUploadFromSource('document') },
      { text: 'Ambil Foto Kamera', onPress: () => handleUploadFromSource('camera') },
      { text: 'Pilih dari Galeri', onPress: () => handleUploadFromSource('gallery') },
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {field.label}
        {field.required && <Text style={styles.required}> *</Text>}
      </Text>

      {/* 1. TEXT & 3. NUMBER */}
      {(field.type === 'text' || field.type === 'number') && (
        <TextInput
          style={[styles.input, error && styles.inputError]}
          value={value}
          onChangeText={(text) => onChangeText(field.id, text)}
          placeholder={field.placeholder || `Masukkan ${field.label.toLowerCase()}`}
          placeholderTextColor="#9CA3AF"
          keyboardType={field.type === 'number' ? 'numeric' : 'default'}
        />
      )}

      {/* 2. TEXTAREA */}
      {field.type === 'textarea' && (
        <TextInput
          style={[styles.input, styles.textarea, error && styles.inputError]}
          value={value}
          onChangeText={(text) => onChangeText(field.id, text)}
          placeholder={field.placeholder || `Tuliskan ${field.label.toLowerCase()}`}
          placeholderTextColor="#9CA3AF"
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
      )}

      {/* 4. DATE */}
      {field.type === 'date' && (
        <>
          <TouchableOpacity
            style={[styles.input, styles.pickerTrigger, error && styles.inputError]}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={value ? styles.valueText : styles.placeholderText}>
              {value || field.placeholder || 'Pilih tanggal (YYYY-MM-DD)'}
            </Text>
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={value ? new Date(`${value}T00:00:00`) : new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, selectedDate) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (selectedDate) {
                  onChangeText(field.id, formatDateYMD(selectedDate));
                }
              }}
            />
          )}
        </>
      )}

      {/* 5. SELECT */}
      {field.type === 'select' && (
        <>
          <TouchableOpacity
            style={[styles.input, styles.pickerTrigger, error && styles.inputError]}
            onPress={() => setShowSelectModal(true)}
          >
            <Text style={value ? styles.valueText : styles.placeholderText}>
              {value || field.placeholder || `Pilih ${field.label.toLowerCase()}`}
            </Text>
          </TouchableOpacity>

          <Modal
            visible={showSelectModal}
            transparent
            animationType="slide"
            onRequestClose={() => setShowSelectModal(false)}
          >
            <Pressable style={styles.modalBackdrop} onPress={() => setShowSelectModal(false)}>
              <View style={styles.modalSheet}>
                <Text style={styles.modalTitle}>{field.label}</Text>
                <ScrollView>
                  {(field.options ?? []).map((opt) => {
                    const selected = opt === value;
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[styles.optionRow, selected && styles.optionRowSelected]}
                        onPress={() => {
                          onChangeText(field.id, opt);
                          setShowSelectModal(false);
                        }}
                      >
                        <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </Pressable>
          </Modal>
        </>
      )}

      {/* 6. FILE UPLOAD */}
      {field.type === 'file' && (
        <View style={[styles.fileBox, error && styles.inputError]}>
          {uploading ? (
            <View style={styles.uploadingRow}>
              <ActivityIndicator color="#1B4332" />
              <Text style={styles.uploadingText}>Mengunggah dokumen...</Text>
            </View>
          ) : attachment ? (
            <View style={styles.uploadedRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {attachment.name}
                </Text>
                <Text style={styles.fileMeta}>
                  {attachment.size
                    ? `${(attachment.size / 1024).toFixed(0)} KB`
                    : attachment.fileType}
                </Text>
              </View>
              <TouchableOpacity style={styles.replaceBtn} onPress={promptFilePicker}>
                <Text style={styles.replaceBtnText}>Ganti</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.removeBtn}
                onPress={() => onChangeAttachment(field.id, null)}
              >
                <Text style={styles.removeBtnText}>Hapus</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.uploadBtn} onPress={promptFilePicker}>
              <Text style={styles.uploadBtnText}>+ Unggah Berkas (PDF / DOC / Gambar)</Text>
              <Text style={styles.uploadHint}>Maksimal 10 MB</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {field.helperText ? <Text style={styles.helperText}>{field.helperText}</Text> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#1F2937', marginBottom: 6 },
  required: { color: '#DC2626' },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  textarea: { minHeight: 100 },
  pickerTrigger: { justifyContent: 'center' },
  valueText: { fontSize: 14, color: '#111827' },
  placeholderText: { fontSize: 14, color: '#9CA3AF' },
  inputError: { borderColor: '#DC2626' },
  helperText: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  errorText: { fontSize: 12, color: '#DC2626', marginTop: 4 },
  fileBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#9CA3AF',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#F9FAFB',
  },
  uploadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  uploadingText: { fontSize: 13, color: '#1B4332', fontWeight: '500' },
  uploadedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fileName: { fontSize: 13, fontWeight: '600', color: '#111827' },
  fileMeta: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  replaceBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#E5E7EB' },
  replaceBtnText: { fontSize: 12, fontWeight: '600', color: '#1F2937' },
  removeBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FEE2E2' },
  removeBtnText: { fontSize: 12, fontWeight: '600', color: '#B91C1C' },
  uploadBtn: { alignItems: 'center', paddingVertical: 8 },
  uploadBtnText: { fontSize: 13, fontWeight: '600', color: '#1B4332' },
  uploadHint: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '60%' },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 12 },
  optionRow: { paddingVertical: 14, paddingHorizontal: 12, borderRadius: 10 },
  optionRowSelected: { backgroundColor: '#ECFDF5' },
  optionText: { fontSize: 15, color: '#1F2937' },
  optionTextSelected: { color: '#1B4332', fontWeight: '700' },
});
```

---

### 4.4 Komponen Tracking Status, Kondisional `completionType`, & Download PDF/Template

Simpan di `src/components/LetterRequestDetailView.tsx` (juga menyertakan helper `openExternalFileUrl` yang bisa dipakai ulang di **Screen 2** untuk tombol **Unduh Format/Template**):

```tsx
import React from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { LetterRequest, LetterRequestStatus } from '../types/letter';

export const STATUS_META: Record<
  LetterRequestStatus,
  { label: string; bg: string; text: string; description: string }
> = {
  pending: {
    label: 'Menunggu',
    bg: '#FEF3C7',
    text: '#B45309',
    description: 'Pengajuan Anda telah diterima dan menunggu verifikasi perangkat desa.',
  },
  processing: {
    label: 'Diproses',
    bg: '#DBEAFE',
    text: '#1D4ED8',
    description: 'Berkas sedang diverifikasi dan surat Anda sedang diproses.',
  },
  completed: {
    label: 'Selesai',
    bg: '#D1FAE5',
    text: '#1B4332',
    description: 'Surat Anda telah selesai diproses oleh perangkat desa.',
  },
  rejected: {
    label: 'Ditolak',
    bg: '#FEE2E2',
    text: '#B91C1C',
    description: 'Pengajuan tidak dapat diproses. Periksa catatan admin di bawah.',
  },
};

/**
 * Membuka / mengunduh URL template surat (Screen 2) maupun surat jadi PDF (Screen 4).
 * Catatan: Jika ingin menyimpan langsung ke folder Downloads Android tanpa membuka browser,
 * dapat diganti dengan react-native-blob-util atau expo-file-system + expo-sharing.
 */
export async function openExternalFileUrl(url?: string | null, fallbackTitle = 'Dokumen') {
  if (!url) {
    Alert.alert('File Tidak Tersedia', `${fallbackTitle} belum tersedia untuk diunduh.`);
    return;
  }

  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert('Tidak Dapat Membuka Tautan', 'Perangkat tidak dapat membuka URL dokumen ini.');
      return;
    }
    await Linking.openURL(url);
  } catch (err: any) {
    Alert.alert('Gagal Membuka Dokumen', err?.message || 'Silakan coba beberapa saat lagi.');
  }
}

interface Props {
  request: LetterRequest;
}

export const LetterRequestDetailView: React.FC<Props> = ({ request }) => {
  const statusInfo = STATUS_META[request.status] ?? STATUS_META.pending;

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

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Header Kartu Status */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.trackingCode}>{request.trackingCode}</Text>
          <View style={[styles.badge, { backgroundColor: statusInfo.bg }]}>
            <Text style={[styles.badgeText, { color: statusInfo.text }]}>
              {statusInfo.label}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{request.serviceTitle}</Text>
        <Text style={styles.category}>{request.serviceCategory}</Text>
        <Text style={styles.statusDesc}>{statusInfo.description}</Text>

        <Text style={styles.timestamp}>
          Diajukan: {new Date(request.createdAt).toLocaleString('id-ID')}
        </Text>
        {request.processedAt ? (
          <Text style={styles.timestamp}>
            Terakhir diperbarui: {new Date(request.processedAt).toLocaleString('id-ID')}
          </Text>
        ) : null}
      </View>

      {/* Catatan Admin (tampil jika terisi pada status apa pun) */}
      {request.adminNote ? (
        <View style={[styles.card, styles.noteCard]}>
          <Text style={styles.sectionTitle}>Catatan Perangkat Desa</Text>
          <Text style={styles.noteText}>{request.adminNote}</Text>
        </View>
      ) : null}

      {/* Penanganan Kondisional saat status === 'completed' */}
      {showDigitalDownload && request.resultFile?.url ? (
        <View style={[styles.card, styles.digitalCard]}>
          <Text style={styles.sectionTitle}>Surat Digital Tersedia (PDF)</Text>
          <Text style={styles.bodyText}>
            Surat resmi yang telah disetujui dapat langsung Anda unduh dan cetak:
          </Text>
          <Text style={styles.fileLabel} numberOfLines={2}>
            {request.resultFile.name}
            {request.resultFile.size
              ? ` (${(request.resultFile.size / 1024).toFixed(0)} KB)`
              : ''}
          </Text>
          <TouchableOpacity
            style={styles.downloadBtn}
            onPress={() => openExternalFileUrl(request.resultFile?.url, 'Surat Jadi')}
          >
            <Text style={styles.downloadBtnText}>Unduh Surat Jadi (PDF)</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {showPickupInfo ? (
        <View style={[styles.card, styles.pickupCard]}>
          <Text style={styles.sectionTitle}>
            {request.completionType === 'both'
              ? 'Surat Fisik Juga Dapat Diambil di Balai Desa'
              : 'Surat Siap Diambil di Balai Desa'}
          </Text>
          <Text style={styles.bodyText}>
            Silakan datang ke Kantor Balai Desa Dlemer pada jam operasional dengan membawa
            KTP asli dan menunjukkan kode tracking{' '}
            <Text style={{ fontWeight: '700' }}>{request.trackingCode}</Text>.
          </Text>
        </View>
      ) : null}

      {/* Ringkasan Data Pemohon */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Data Pemohon</Text>
        <InfoRow label="Nama Lengkap" value={request.applicantName} />
        <InfoRow label="NIK" value={request.applicantNik} />
        <InfoRow label="No. WhatsApp" value={request.applicantPhone} />
        <InfoRow label="Alamat" value={request.applicantAddress} />
      </View>

      {/* Jawaban Form Dinamis */}
      {Object.keys(request.formData || {}).length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Detail Isian Formulir</Text>
          {Object.entries(request.formData).map(([key, val]) => (
            <InfoRow key={key} label={key} value={val} />
          ))}
        </View>
      ) : null}

      {/* Lampiran yang Diunggah Pemohon */}
      {request.attachments?.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Berkas Lampiran Anda</Text>
          {request.attachments.map((att) => (
            <TouchableOpacity
              key={`${att.fieldId}-${att.name}`}
              style={styles.attachmentRow}
              onPress={() => openExternalFileUrl(att.url, att.label)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.attLabel}>{att.label}</Text>
                <Text style={styles.attName} numberOfLines={1}>
                  {att.name}
                </Text>
              </View>
              <Text style={styles.attLink}>Lihat</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '-'}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: '#FAFAF8', gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  trackingCode: { fontFamily: 'monospace', fontSize: 14, fontWeight: '700', color: '#1B4332' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '700', color: '#111827' },
  category: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  statusDesc: { fontSize: 13, color: '#374151', marginTop: 10, lineHeight: 19 },
  timestamp: { fontSize: 12, color: '#6B7280', marginTop: 6 },
  noteCard: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  noteText: { fontSize: 14, color: '#78350F', lineHeight: 20 },
  digitalCard: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  pickupCard: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8 },
  bodyText: { fontSize: 13, color: '#374151', lineHeight: 20 },
  fileLabel: { fontSize: 13, fontWeight: '600', color: '#1B4332', marginTop: 8 },
  downloadBtn: {
    marginTop: 12,
    backgroundColor: '#1B4332',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  downloadBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  infoRow: { marginBottom: 10 },
  infoLabel: { fontSize: 12, color: '#6B7280' },
  infoValue: { fontSize: 14, color: '#111827', fontWeight: '500', marginTop: 2 },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  attLabel: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  attName: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  attLink: { fontSize: 13, fontWeight: '700', color: '#1B4332', marginLeft: 12 },
});
```

---

### 4.5 Catatan Singkat Adaptasi untuk Flutter (Dart)

Jika tim menggunakan **Flutter**, seluruh kontrak REST API tetap sama. Paket rekomendasi & padanan implementasinya:

- **Auth Token & Refresh (Dio Interceptor):**
  ```dart
  final token = await FirebaseAuth.instance.currentUser?.getIdToken(false);
  options.headers['Authorization'] = 'Bearer $token';
  // Pada onError ketika statusCode == 401:
  // final freshToken = await FirebaseAuth.instance.currentUser?.getIdToken(true);
  // retry request 1x dengan freshToken.
  ```
- **Upload Dokumen (`dio` + `file_picker`):**
  ```dart
  final formData = FormData.fromMap({
    'purpose': 'attachment',
    'file': await MultipartFile.fromFile(filePath, filename: fileName),
  });
  final res = await dio.post('$apiBaseUrl/api/upload/document', data: formData);
  ```
- **Download Template & Surat Jadi PDF:** gunakan `url_launcher` (`launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication)`).

---

## 5. Catatan Penting & Edge Cases

### 5.1 Token Refresh (`401`) & Konfigurasi Firebase Google Sign-In
- Firebase ID Token berlaku **1 jam**. Selalu tangani respons `401 Unauthorized` dengan memanggil `await auth().currentUser?.getIdToken(true)` lalu ulangi request maksimal **1 kali** (seperti pada `apiRequest` di Bagian 4.1). Jika tetap `401`, tampilkan prompt agar user login ulang dengan Google.
- Pastikan aplikasi mobile memakai **`google-services.json` (Android)** dan **`GoogleService-Info.plist` (iOS)** dari **proyek Firebase yang sama** dengan Portal Web Desa Dlemer, serta mendaftarkan **SHA-1 & SHA-256** (debug & release keystore) di Firebase Console agar Google Sign-In berjalan mulus.

### 5.2 Validasi Data Pemohon & NIK 16 Digit
- **NIK (`applicantNik`):** Validasi di sisi client sebelum submit dengan regex `/^\d{16}$/` (tepat 16 digit angka, tanpa spasi/huruf). Gunakan `keyboardType="number-pad"` dan `maxLength={16}`.
- **No. WhatsApp (`applicantPhone`):** Bersihkan spasi/tanda hubung (`phone.replace(/[^\d+]/g, '')`), pastikan minimal 10–15 digit agar admin desa dapat menghubungi pemohon langsung melalui tombol WhatsApp di panel admin.
- **Validasi Dynamic `formFields`:** Sebelum memanggil `POST /api/letter-requests`, loop seluruh `service.formFields`:
  - Untuk `field.type === 'file'` & `field.required === true`: pastikan ada item di `attachments` dengan `att.fieldId === field.id && att.url`.
  - Untuk tipe lainnya & `field.required === true`: pastikan `(formData[field.id] || '').trim().length > 0`.
  - Tahan tombol submit selama ada berkas yang masih dalam status `uploading === true`.

### 5.3 Penanganan Upload File > 10MB & Masalah Umum Mobile
- **Cek ukuran sebelum upload:** Selalu tolak file dengan `size > 10 * 1024 * 1024` (10 MB) di sisi aplikasi sebelum mengirim ke `/api/upload/document` agar tidak membuang kuota internet warga dan menghindari timeout.
- **Foto kamera beresolusi tinggi:** Saat menggunakan kamera ponsel modern, ukuran foto KTP/KK bisa mencapai 8–15 MB. Gunakan opsi `quality: 0.85` dan `maxWidth: 2048` di `react-native-image-picker` agar teks tetap terbaca jelas dengan ukuran rata-rata 500 KB – 2 MB.
- **Nama file & MIME type:** Pastikan `file.name` memiliki ekstensi (`.pdf`, `.docx`, `.jpg`, `.png`) dan `file.type` valid. Backend menyimpan dokumen `raw` (PDF/DOC/DOCX) di Cloudinary dengan mempertahankan ekstensi pada `public_id` agar file yang diunduh di browser/mobile langsung dikenali oleh pembaca PDF.
- **Upload gagal di tengah pengisian form:** Simpan state `attachments` yang sudah berhasil terunggah sehingga warga cukup mengulang unggahan pada field yang gagal saja tanpa mengisi ulang seluruh form.

### 5.4 Layanan `allowOnlineRequest === false` & Layanan Tidak Aktif
- Jika suatu layanan memiliki `allowOnlineRequest === false`, jangan tampilkan tombol ke Screen 3 (Form Pengajuan). Backend juga akan menolak `POST /api/letter-requests` dengan `400 Bad Request` untuk layanan tersebut.
- Jika admin menonaktifkan layanan (`isActive === false`) saat warga sedang membuka halaman detail, `POST /api/letter-requests` akan mengembalikan `404 Not Found` — tampilkan pesan ramah dan arahkan kembali ke daftar layanan untuk refresh.

### 5.5 Akses Langsung Firestore vs REST API (Rekomendasi Arsitektur)
Data fitur surat tersimpan di dua koleksi Cloud Firestore:
- `letter_services` — katalog jenis layanan surat beserta `requirements`, `steps`, `templates`, dan `formFields`.
- `letter_requests` — seluruh pengajuan surat warga beserta `trackingCode`, `status`, `adminNote`, `completionType`, dan `resultFile`.

> **Rekomendasi Keras — Gunakan REST API, BUKAN Akses Langsung Firestore:**
> Aplikasi mobile **sangat disarankan** mengakses seluruh operasi baca & tulis fitur surat melalui **REST API** (`/api/letter-services`, `/api/letter-requests`, `/api/upload/document`) dengan alasan:
> 1. **Validasi terpusat:** Backend memvalidasi kelengkapan `formFields` wajib, status `isActive`, dan flag `allowOnlineRequest`.
> 2. **Generator ID & Tracking Code konsisten:** Format `id` (`letter_req_<timestamp>`) dan `trackingCode` (`SRT-YYYY-XXXX`) hanya dijamin konsisten oleh `POST /api/letter-requests`.
> 3. **Keamanan Cloudinary Upload:** Kredensial API Cloudinary bersifat rahasia di sisi server dan tidak boleh ditanam di aplikasi mobile. Selain itu, backend menata folder (`desa-cms/letter-attachments`) dan ekstensi file agar aman saat diunduh.
> 4. **Otorisasi & Sinkronisasi User:** Backend memverifikasi token Firebase Admin SDK, membatasi akses hanya milik `userId` terkait, dan menyinkronkan akun warga ke sistem user aplikasi secara konsisten.
>
> *Catatan:* Jika di masa depan tim ingin menambahkan *real-time listener* (opsional) hanya untuk memicu refresh badge notifikasi pada `letter_requests` (`where('userId', '==', uid)`), pastikan Firestore Security Rules mengizinkan **read-only** khusus pemilik (`request.auth.uid == resource.data.userId`), sementara semua operasi **create & upload wajib tetap melalui REST API**.

---

## Checklist QA Mobile Sebelum Rilis

- [ ] **Screen 1:** Daftar layanan tampil tanpa login, search & filter kategori berfungsi, badge *"Pengajuan Online"* vs *"Unduh Format Saja"* sesuai `allowOnlineRequest`.
- [ ] **Screen 2:** Checklist persyaratan & panduan langkah tampil rapi; tombol **Unduh Format/Template** bisa diunduh **tanpa login**.
- [ ] **Screen 3:** Validasi NIK 16 digit, validasi semua 6 tipe `formFields` (`text`, `textarea`, `number`, `date`, `select`, `file`), file > 10MB ditolak sebelum upload, submit sukses menampilkan `trackingCode`.
- [ ] **Screen 4 (Web ↔ Mobile Sync):** Buat pengajuan di Portal Web menggunakan akun Google A → login di Aplikasi Mobile menggunakan akun Google A → pengajuan langsung muncul di **Surat Saya**.
- [ ] **Kondisional `completed`:** Verifikasi ketiga skenario dari panel admin:
  - `completionType === 'pickup'` → muncul info ambil di Balai Desa + `adminNote`.
  - `completionType === 'digital'` → muncul tombol **Unduh Surat Jadi (PDF)** dan file PDF terbuka dengan benar.
  - `completionType === 'both'` → muncul tombol unduh PDF **dan** info ambil fisik di Balai Desa.
- [ ] **Token Expiry:** Simulasi token kadaluarsa (`401`) berhasil auto-refresh via `getIdToken(true)` tanpa crash.
