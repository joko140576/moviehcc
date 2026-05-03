# 🎬 HCC Best Movie — Panduan Setup

## File yang Dihasilkan
```
hcc-movies/
├── index.html    → Website publik (tampilkan film ke pengunjung)
├── admin.html    → Panel admin (CRUD film)
├── Code.gs       → Google Apps Script (backend + database)
└── README.md     → Panduan ini
```

---

## LANGKAH 1: Setup Google Spreadsheet

1. Buka [Google Sheets](https://sheets.google.com) → **New Spreadsheet**
2. Beri nama: `HCC Movies Database`
3. Salin **Spreadsheet ID** dari URL:
   ```
   https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID_DISINI]/edit
   ```

---

## LANGKAH 2: Setup Google Drive Folder (opsional, untuk log)

1. Buka [Google Drive](https://drive.google.com) → Buat folder baru: `HCC Movies`
2. Klik kanan folder → **Get Link**
3. Salin **Folder ID** dari URL:
   ```
   https://drive.google.com/drive/folders/[FOLDER_ID_DISINI]
   ```

---

## LANGKAH 3: Deploy Google Apps Script

1. Buka [script.google.com](https://script.google.com) → **New Project**
2. Ganti nama project menjadi `HCC Movie Backend`
3. Hapus kode default, copy-paste seluruh isi `Code.gs`
4. **Ganti konfigurasi** di bagian atas file:
   ```javascript
   const SPREADSHEET_ID = 'paste_spreadsheet_id_disini';
   const DRIVE_FOLDER_ID = 'paste_folder_id_disini'; // atau biarkan jika tidak perlu log
   ```
5. Jalankan fungsi `setupSheet()` (klik Run) → izinkan permission
6. Klik **Deploy** → **New Deployment**:
   - Type: **Web App**
   - Execute as: **Me (your email)**
   - Who has access: **Anyone**
7. Klik **Deploy** → Salin **Web App URL**

---

## LANGKAH 4: Pasang URL ke Website

Di file `index.html` dan `admin.html`, ganti baris ini:
```javascript
const GAS_URL = 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL';
```
Menjadi URL yang disalin dari step 3.

---

## LANGKAH 5: Tambah Data Awal (opsional)

Di Google Apps Script editor, jalankan fungsi:
```
testAddSampleData()
```
Ini akan menambahkan 9 film sample ke spreadsheet.

---

## LANGKAH 6: Upload ke Hosting

Upload file `index.html` dan `admin.html` ke:
- **GitHub Pages** (gratis)
- **Netlify** (gratis, drag & drop)
- **Vercel** (gratis)
- Atau server hosting manapun

---

## Fitur Admin Panel

| Fitur | Keterangan |
|-------|------------|
| **Add** | Tambah film baru dengan poster, resensi, dan link trailer |
| **Edit** | Update informasi film yang sudah ada |
| **Delete** | Hapus film dengan konfirmasi |
| **Ranking** | Atur urutan film (rank) |
| **Preview** | Preview poster langsung saat input URL |

**Password default admin:** `hcc2024`  
(Ganti di `admin.html` → `const ADMIN_PASSWORD = 'hcc2024'`)

---

## Struktur Spreadsheet

| Kolom | Isi |
|-------|-----|
| id | ID unik otomatis |
| title | Judul film |
| genre | Genre film |
| imageUrl | URL gambar poster |
| review | Teks resensi lengkap |
| videoUrl | Link trailer YouTube |
| rank | Urutan tampil (1-9, dst) |
| createdAt | Waktu dibuat |

---

## Tips

- **Poster film**: Gunakan URL gambar dari Google Images, IMDb, atau upload ke Google Drive lalu ambil direct link
- **9 film per halaman**: Halaman 2 otomatis muncul jika ada lebih dari 9 film
- **Resensi panjang**: Tombol "Baca selengkapnya" otomatis muncul jika resensi > 150 karakter
- **CORS**: Google Apps Script mendukung CORS untuk domain manapun secara otomatis
