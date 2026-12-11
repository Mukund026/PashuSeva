# PashuMitra — Multilingual AI-Powered Sheep & Goat Herd Management System

A full-stack MERN + PWA livestock management platform designed for sheep and goat herders and veterinarians in rural India, supporting **Kannada (`kn`)**, **Marathi (`mr`)**, **Hindi (`hi`)**, and **English (`en`)**.

---

## Core Capabilities

- **Strict Role Separation (JWT + Backend RBAC + Ownership Middleware):**
  - **Herder:** Registers animals, manages herd & parent lineage, downloads/prints QR tags, listens to spoken herd health alerts, searches verified local veterinarians, and queues offline registrations.
  - **Veterinarian:** Scans animal QR codes, views full medical history, logs vaccinations, diagnoses, treatments, follow-ups, and pregnancy records, and reviews filtered clinical analytics. Cannot edit herder-owned registration fields.
  - **Administrator:** Verifies veterinarian credentials (`pending` -> `verified`) and manages verified government/private directory listings.
- **Animal Identification, Lineage & QR Codes:**
  - Auto-generated unique `animalCode` (`SHP-...` / `GOT-...`) and opaque `qrToken` (`/animal/<qrToken>` with zero PII in QR payloads).
  - Automatic age calculation (exact DOB or approximate month/year).
  - Mother & Father identification via **QR code camera scan**, **manual herd autocomplete search**, or **Unknown**, with gender, species, self-parent, and circular-lineage validation.
  - Visual Family Tree (grandparents, parents, siblings, offspring) with close-kinship warning.
- **Spoken Herd Health Alert System:**
  - Interactive clickable Sheep icon + **"Read Today's Herd Report"** button computing live counts from MongoDB and categorizing animals into **Red** (urgent), **Orange** (under treatment/recurring), **Yellow** (monitoring/vaccines/follow-ups), and **Green** (healthy), spoken aloud in Kannada, Marathi, Hindi, or English with overlap prevention and a Stop button.
- **Multilingual AI Voice Assistant:**
  - Web Speech API + manual text fallback supporting Kannada, Marathi, Hindi, and English for animal registration (with mandatory confirmation before DB save), search, vaccination reminders, health alerts, dashboard guidance, and voice-based veterinarian lookup.
- **Verified Local Veterinarian Directory & Map:**
  - Search by village, taluka, district, state, PIN code, name, or clinic; filter by Government/Private, Hospital/Clinic, and Emergency services; OpenStreetMap + Leaflet map view; Call Now, WhatsApp (opt-in), and Directions.
- **Offline-First PWA & Conflict-Safe Sync:**
  - Service Worker shell caching (`public/sw.js`), IndexedDB (`cachedProfiles`, `drafts`, `syncQueue`), automatic reconnect sync, and optimistic version conflict detection.

---

## Project Structure

```text
Livestock-management/
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/          # env.js, db.js
│   │   ├── models/          # 13 Mongoose schemas + legacy Sheep compatibility
│   │   ├── middleware/      # authMiddleware.js, ownership.js, errorHandler.js
│   │   ├── controllers/     # auth, animal, veterinary, vetDirectory, admin, voice, sync, analytics, notifications
│   │   ├── routes/
│   │   ├── services/        # auditService, healthSummaryService, lineageService, spokenReportService, voiceParserService
│   │   ├── scripts/         # seedAdmin.js
│   │   └── utils/           # ageCalculator.js, qrPayload.js
│   └── tests/               # Phase 1–10 integration & security tests (node --test)
└── frontend-new/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── public/              # manifest.webmanifest, sw.js
    └── src/
        ├── i18n/locales/    # en.json, hi.json, mr.json, kn.json
        ├── context/         # AuthContext.jsx
        ├── services/        # dbOffline.js, syncEngine.js, ttsService.js
        ├── components/      # AnimalRegistrationModal, ParentSelector, FamilyTreeView, SpokenSheepAlertCard, VoiceAssistantModal, VetMapView, SyncStatusBadge, etc.
        └── pages/           # LoginPage, RegisterPage, HerderDashboard, VetDashboard, SheepDetailsPage, VetDirectoryPage, AdminDashboard
```

---

## Setup & Running Locally

### 1. Prerequisites
- Node.js `v20+` (verified on `v24.14.0`)
- MongoDB Server `v7+` / `v8+` (or MongoDB Atlas URI)

### 2. Configure Environment Variables

In `backend/.env` (copy from `backend/.env.example`):

```env
PORT=5000
CORS_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/livestock_herd
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
```

Optional frontend env in `frontend-new/.env`:

```env
VITE_API_URL=http://localhost:5000
```

### 3. Start MongoDB
```powershell
mongod --dbpath .\mongo_data --bind_ip 127.0.0.1 --port 27017
```

### 4. Install Dependencies & Start Backend
```powershell
cd backend
npm install
npm run dev
```

*(Optional)* Seed an Administrator account for verifying veterinarians:
```powershell
$env:ADMIN_PHONE="9000000001"; $env:ADMIN_PASSWORD="YourStrongAdminPassword"; node src/scripts/seedAdmin.js
```

### 5. Install Dependencies & Start Frontend
```powershell
cd frontend-new
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Testing & Verification

Run all automated backend API, database, lineage, sync, and RBAC security tests:
```powershell
cd backend
npm test
```

Run frontend linting and production build:
```powershell
cd frontend-new
npm run lint
npm run build
```

---

## Production Deployment Notes
1. Set `NODE_ENV=production`, a strong random `JWT_SECRET`, and a managed `MONGODB_URI` (e.g. MongoDB Atlas).
2. Set `CORS_ORIGIN` to your deployed HTTPS frontend origin (HTTPS is required in production for browser camera QR scanning, Web Speech API, Geolocation, and Service Workers).
3. Build `frontend-new` (`npm run build`) and serve `frontend-new/dist` via CDN/Nginx/Vercel/Netlify while running `backend` (`npm start`) behind HTTPS reverse proxy.
