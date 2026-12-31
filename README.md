# Moonlay Simple Task Management App

Aplikasi manajemen task **Full-Stack** (Next.js + FastAPI + PostgreSQL 16 + Google Gemini AI) untuk kebutuhan Technical Test Magang **Front-End & Back-End Developer Intern** di **Moonlay Technologies**.

---

## Fitur Unggulan

- **Autentikasi JWT (`PyJWT` + `bcrypt`)**: Login aman tanpa dependensi `passlib`, dilengkapi route protection & centralized API interceptor di frontend.
- **Tampilan Ganda (`List / Table` ↔ `Kanban Board`)**:
  - Mode **Table**: Tabel responsif dengan ringkasan task, status, assignee, dan deadline.
  - Mode **Kanban Board**: 3 kolom (`Todo`, `In Progress`, `Done`) mendukung **drag-and-drop** serta tombol geser status cepat yang langsung tersinkronisasi ke API.
- **SQL-Level Filter & Summary Aggregation**:
  - Pencarian *case-insensitive* (`ILIKE`), filter `status`, `assignee_id`, dan `overdue=true` dieksekusi langsung di PostgreSQL lewat SQLAlchemy.
  - Endpoint `GET /tasks/summary` menghitung statistik memakai agregasi SQL (`COUNT`, `GROUP BY`, `CASE`) berbasis zona waktu **WIB (`Asia/Jakarta`)**.
- **Smart Deadline Badge (WIB)**:
  - `Overdue` (merah lembut) jika melewati deadline dan status belum `Done`.
  - `Hari Ini` (kuning/oranye lembut) jika deadline tepat hari ini (WIB) dan belum `Done`.
  - `Selesai` (hijau lembut) jika status sudah `Done`.
- **Activity Log / Timeline (`task_activities`)**:
  - Setiap pembuatan task (`created`), perubahan status (`status_changed`), pergantian assignee (`assignee_changed`), maupun pembaruan detail (`updated`) otomatis tercatat bersama aktor & timestamp WIB, dan terhapus bersih lewat `ON DELETE CASCADE` saat task dihapus.
- **Bonus AI Assistant Chatbot (Gemini Function Calling)**:
  - Terintegrasi dengan SDK resmi terbaru `google-genai` (`POST /chat`) untuk membaca data PostgreSQL secara *real-time* lewat 7 tool functions, lengkap dengan tombol *quick prompt* dan rendering Markdown + status chip.
- **Automated Testing (`pytest`)**: 9 test case terisolasi (SQLite in-memory + `PRAGMA foreign_keys=ON`) mencakup auth (login & register), proteksi JWT, CRUD, filter/agregasi, 404 handling, privasi `password_hash`, activity cascade, dan chatbot tools.

---

## Tautan Cepat Lokal

Setelah seluruh layanan berjalan:

| Layanan | URL | Keterangan |
| :--- | :--- | :--- |
| **Frontend (Next.js)** | http://localhost:3000 | Halaman Login & Dashboard Task |
| **Backend API** | http://localhost:8000 | Base URL REST API |
| **Swagger UI (API Docs)** | http://localhost:8000/docs | Dokumentasi interaktif OpenAPI FastAPI |
| **Adminer (DB Browser)** | http://localhost:8080 | Server: `postgres`, User: `moonlay_user`, Pass: `moonlay_password`, DB: `moonlay_tasks` |

---

## Akun Demo (Auto-Seeded & Idempotent)

Saat backend dijalankan pertama kali, seeder otomatis mengisi 3 user dummy, 7 task variatif (termasuk task jatuh tempo hari ini WIB & task overdue), serta riwayat aktivitas awalnya:

| Nama | Email | Password |
| :--- | :--- | :--- |
| Agil Pratama | `agil@moonlay.com` | `password123` |
| Siti Rahma | `siti@moonlay.com` | `password123` |
| Budi Santoso | `budi@moonlay.com` | `password123` |

---

## Cara Menjalankan dari Nol (Zero-Friction Setup)

### Prasyarat
- **Docker & Docker Compose**
  Jika tidak menggunakan Docker, Anda dapat memakai PostgreSQL lokal yang sudah terpasang. Cukup buat database moonlay_tasks, lalu sesuaikan nilai DATABASE_URL di backend/.env.
- **Python 3.11+**
- **Node.js 20+** dan **npm**

---

### 1. Jalankan PostgreSQL 16 & Adminer (Docker Compose)

Dari root folder proyek:

```bash
docker compose up -d
```

Pastikan container `moonlay_task_db` berstatus `healthy` (`docker compose ps`).

> **Alternatif Tanpa Docker (PostgreSQL Lokal atau SQLite):**
> - **PostgreSQL Lokal:** Buat database kosong bernama `moonlay_tasks`, lalu ubah `DATABASE_URL` di `backend/.env`:
>   ```env
>   DATABASE_URL=postgresql+psycopg://postgres:password_lokal@localhost:5432/moonlay_tasks
>   ```
> - **SQLite Lokal (tanpa install database apa pun):** Ubah `DATABASE_URL` di `backend/.env` menjadi:
>   ```env
>   DATABASE_URL=sqlite:///./moonlay_tasks.db
>   ```
> Tabel dan data demo tetap akan dibuat serta di-seed otomatis saat backend dijalankan.

---

### 2. Jalankan Backend (FastAPI)

#### Windows (PowerShell)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

#### Linux / macOS (Bash)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

> Saat server menyala, tabel database akan dibuat otomatis dan data demo di-seed secara idempotent (aman bila backend di-restart).

---

### 3. Jalankan Automated Test (`pytest`)

Pengujian backend terisolasi menggunakan SQLite in-memory sehingga **tidak mengganggu data PostgreSQL**.

#### Windows (PowerShell)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

#### Linux / macOS (Bash)
```bash
cd backend
pytest -v
```

---

### 4. Jalankan Frontend (Next.js)

Buka terminal baru dari root folder proyek:

#### Windows (PowerShell)
```powershell
cd frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

#### Linux / macOS (Bash)
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Buka http://localhost:3000 di browser, lalu masuk menggunakan salah satu akun demo di atas.

---

## Daftar Endpoint API

Semua endpoint selain `/auth/login`, `/auth/register`, dan `/health` wajib menyertakan header `Authorization: Bearer <token>`.

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `POST` | `/auth/login` | Validasi email & password, mengembalikan JWT token & profil user |
| `POST` | `/auth/register` | Mendaftarkan akun user baru, mengembalikan JWT token & profil user |
| `GET` | `/users` | Daftar seluruh user untuk dropdown assignee (tanpa `password_hash`) |
| `GET` | `/tasks/summary` | Agregasi SQL jumlah task (`total`, `todo`, `in_progress`, `done`, `due_today`, `overdue`) |
| `GET` | `/tasks` | Daftar task dengan query filter `?status=`, `?assignee_id=`, `?search=`, `?overdue=true` |
| `GET` | `/tasks/{id}` | Detail satu task |
| `POST` | `/tasks` | Membuat task baru & mencatat log `created` di `task_activities` |
| `PUT` | `/tasks/{id}` | Memperbarui task & mencatat perubahan nyata (`status_changed`, `assignee_changed`, `updated`) |
| `DELETE` | `/tasks/{id}` | Menghapus task beserta riwayat aktivitas (`ON DELETE CASCADE`) |
| `GET` | `/tasks/{id}/activities` | Riwayat aktivitas task diurutkan dari terbaru |
| `POST` | `/chat` | Asisten AI berbasis Google Gemini Function Calling |

Koleksi Postman siap pakai tersedia di [`docs/moonlay_task_api.postman_collection.json`](docs/moonlay_task_api.postman_collection.json), dan skema ERD tersedia di [`docs/erd.dbml`](docs/erd.dbml).

---

## AI Chatbot (Google Gemini Function Calling)

### Cara Kerja
Alih-alih memasukkan seluruh isi tabel database ke dalam prompt (yang boros token dan rentan halusinasi), endpoint `POST /chat` memanfaatkan teknik **Function Calling (Tool Use)** menggunakan SDK resmi **`google-genai`** dan model **`gemini-3.5-flash-lite`** (dapat dikonfigurasi via `GEMINI_MODEL` di `.env`):

1. User mengirim pertanyaan (misal: *"Task mana saja yang sudah overdue?"*).
2. Backend meneruskan pertanyaan beserta 7 definisi Python tool functions ke Gemini:
   - `get_tasks_by_status(status)`
   - `get_tasks_summary()`
   - `get_tasks_due_today()`
   - `get_overdue_tasks()`
   - `search_task_by_title(keyword)`
   - `get_assignee_workload()`
   - `get_task_activities(keyword)`
3. Gemini menentukan tool mana yang relevan, SDK mengeksekusi fungsi tersebut langsung ke PostgreSQL (berpatokan pada zona waktu `Asia/Jakarta` / WIB), lalu mengembalikan hasil real-time ke Gemini.
4. Gemini merangkum jawaban dalam bahasa Indonesia dengan format Markdown rapi tanpa mengarang data.

### Mengaktifkan API Key Gemini
1. Dapatkan API key gratis di [Google AI Studio](https://aistudio.google.com/apikey).
2. Buka `backend/.env` dan isi variabel berikut:
   ```env
   GEMINI_API_KEY=AIzaSy...your_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
3. Restart server FastAPI (`uvicorn`). Jika `GEMINI_API_KEY` belum diisi, endpoint `POST /chat` akan mengembalikan pesan ramah (`503`) tanpa menyebabkan crash.

---

## Screenshot Aplikasi

Simpan hasil tangkapan layar UI ke folder [`docs/screenshots/`](docs/screenshots/) untuk melengkapi dokumentasi visual:

- `docs/screenshots/01-login.png` — Halaman Login & Akun Demo
- `docs/screenshots/02-kanban-dashboard.png` — Dashboard Ringkasan & Kanban Board
- `docs/screenshots/03-table-view.png` — Tampilan List/Table & Smart Deadline Badge
- `docs/screenshots/04-task-modal-timeline.png` — Modal Edit Task & Riwayat Aktivitas
- `docs/screenshots/05-ai-chatbot.png` — Floating Widget AI Assistant Chatbot
