# Umamusume Club Fan Tracker

Aplikasi web modern dan responsif untuk melacak progress *fans* anggota club Umamusume (3 bulan terakhir), lengkap dengan backend proxy + cache lokal serta mode fallback import CSV/JSON.

## Fitur Utama

- **UI Tracker Minimalis**: Card abu-abu terang (`#ececec`) di atas latar belakang gelap (`#0a0a0a`), tabel `border-collapse` dengan kolom `IGN (Account)` (biru muda `#cfe2ff`), `target fans`, `avg fans`, `% target`, dan status utama.
- **Autocomplete IGN Real-Time**: Ketik nama/IGN di kolom `Nama Akun` untuk mencari anggota dari cache club (`/api/members?q=...`) dan otomatis mengisi data 3 bulan terakhir (`/api/members/[id]`).
- **Mode Simulasi Manual**: Klik langsung kolom putih/biru (`target fans` atau `gain/fans` bulan `3`, `2`, `1`) untuk mengedit angka secara manual.
- **Panel Club & Fallback Import**: Panel *collapsible* di bawah card utama untuk melihat **Bottom 3 Accounts**, mengubah `Circle ID` & `Target Fans`, melakukan **Sync Data** dari `uma.moe`, atau mengimpor file **CSV / JSON** jika akses API `uma.moe` diblokir.

## Cara Menjalankan Secara Lokal

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Konfigurasi Environment (Opsional):**
   Salin `.env.example` menjadi `.env.local` dan isi `UMA_CIRCLE_ID` (serta `UMA_API_KEY` jika Anda memiliki API key dari `https://uma.moe` -> Account Settings -> API Keys):
   ```env
   UMA_CIRCLE_ID=12345
   UMA_API_KEY=your_api_key_here
   NEXT_PUBLIC_DEFAULT_TARGET_FANS=90
   ```
   *(Jika tidak diisi, aplikasi akan otomatis berjalan menggunakan data demo lokal yang realistis dan siap diuji.)*

3. **Jalankan server development:**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` di browser.

## Format Import Fallback (CSV / JSON)

- **CSV:**
  ```csv
  ign,month3,month2,month1
  KitasanBlack99,118.4,124.2,131.0
  GoldShipEnjoyer,68.4,61.0,58.2
  ```
- **JSON:**
  ```json
  [
    { "ign": "KitasanBlack99", "monthlyGains": [118.4, 124.2, 131.0] },
    { "ign": "GoldShipEnjoyer", "monthlyGains": [68.4, 61.0, 58.2] }
  ]
  ```
  *(Angka di atas `10000` akan otomatis dikonversi ke satuan juta, misal `90000000` -> `90.0`.)*
