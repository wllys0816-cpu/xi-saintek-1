# 🎬 Website Kelas XI SAINTEK 1

Website kelas bergaya **Netflix** — dark theme, aksen merah, baris konten horizontal, photo gallery, dan panel admin. Bisa diakses dari HP **Android & iOS**.

## Fitur
- 🎬 UI ala Netflix (hero cinematic, rows horizontal scroll, hover zoom)
- 📅 Jadwal pelajaran per hari (tab interaktif)
- 🧹 Jadwal piket
- 👥 Anggota kelas (poster-card ala Netflix)
- 🏛️ Struktur kelas
- 📸 Galeri foto (lightbox + tombol ▶)
- 🔐 Panel admin (hanya admin yang bisa upload/hapus foto & ubah data)
- 🛡️ Keamanan: helmet/CSP, rate-limit anti brute-force, bcrypt hash, session 12 jam, validasi magic-bytes, sanitasi XSS
- ☁️ Penyimpanan cloud Supabase (opsional) — foto & data **tetap aman walau server restart**

## Cara Menjalankan Lokal (Windows/PowerShell)
```powershell
cd kelas-web
npm install
node server.js
```
Buka **http://localhost:3000** — login admin: `admin123`

## Cara Akses dari HP (Android/iOS)
### Opsi A — WiFi yang sama (lokal, gratis)
```powershell
taskkill /F /IM node.exe   # matikan server dulu
node server.js
```
Di HP, buka: `http://IP-komputer:3000` (IP LAN lihat di `ipconfig` → IPv4 Address).

### Opsi B — Publik 24/7 (hosting cloud, gratis)
Deploy ke **Render** + simpan data di **Supabase** supaya foto tidak hilang saat restart.

**Langkah 1 — Buat akun Supabase (untuk foto/data permanen)**
1. Daftar di https://supabase.com (gratis)
2. Create project → pilih region
3. Di dashboard supabase, buka **SQL Editor**, paste & run:
```sql
create table if not exists site_data (
  id int primary key,
  data jsonb not null
);
insert into site_data (id, data) values (1, '{"photos":[]}')
  on conflict (id) do nothing;

insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
  on conflict (id) do nothing;
```
4. Buka **Project Settings → API** → salin:
   - `Project URL` → jadi `SUPABASE_URL`
   - `service_role` key → jadi `SUPABASE_KEY`

**Langkah 2 — Push kode ke GitHub**
```bash
git init
git add .
git commit -m "Website kelas XI SAINTEK 1"
# buat repo di github.com lalu:
git remote add origin https://github.com/USERNAMA/xi-saintek-1.git
git push -u origin main
```

**Langkah 3 — Deploy ke Render**
1. Daftar di https://render.com → **New** → **Web Service** → pilih repo tadi
2. Pilih plan **Free**
3. Isi env variables:
   - `ADMIN_PASSWORD` = password admin kamu
   - `SUPABASE_URL` = Project URL dari langkah 1
   - `SUPABASE_KEY` = service_role key
4. Klik **Create Web Service** — tunggu ~5 menit
5. URL website jadi `https://NAMA-APP.onrender.com` — bisa dibuka dari HP mana saja!

> ⚠️ Render free tier **tidur** setelah 15 menit tanpa akses (bangun ~1 menit saat dibuka lagi). Itu normal & gratis. Untuk selalu aktif 24/7 penuh, upgrade ke Starter ($7/bln).

## Environment Variables
| Variabel | Fungsi | Wajib? |
|----------|--------|--------|
| `PORT` | Port server | default 3000 |
| `ADMIN_PASSWORD` | Password admin | wajib di deploy |
| `SUPABASE_URL` | URL project Supabase | untuk cloud storage |
| `SUPABASE_KEY` | service_role key | untuk cloud storage |

## Struktur
```
kelas-web/
├── server.js          # Backend (Express + keamanan + Supabase)
├── package.json
├── Procfile           # untuk Render
├── render.yaml        # konfigurasi Render (optional)
├── data/kelas.json    # data lokal (lokal saja)
├── uploads/           # foto lokal (lokal saja)
└── public/            # frontend
```

## API
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/data` | Ambil semua data kelas | - |
| GET | `/api/photos` | Daftar foto | - |
| POST | `/api/login` | Login admin, dapat token | - |
| POST | `/api/logout` | Logout | Token |
| POST | `/api/upload` | Upload foto | Admin |
| DELETE | `/api/photos/:id` | Hapus foto | Admin |
| PUT | `/api/data` | Update data kelas | Admin |