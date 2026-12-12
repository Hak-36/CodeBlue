<div align="center">

# 🚨 CodeBlue — 2 AM Emergency Medicine Radar

**Find verified, open 24×7 pharmacies with live physical stock in seconds—not hours.**

[![Award](https://img.shields.io/badge/🏆_Competition-3rd_Prize_Winner-gold?style=for-the-badge)](#)
[![Live App](https://img.shields.io/badge/🚀_Live_PWA-Vercel-000000?style=for-the-badge&logo=vercel)](https://github.com/Hak-36/CodeBlue)
[![Backend](https://img.shields.io/badge/⚡_Realtime-Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#)
[![AI](https://img.shields.io/badge/🧠_Prescription_AI-Gemini-4285F4?style=for-the-badge&logo=google&logoColor=white)](#)

</div>

---

## 🩺 The Problem

It’s **2:00 AM outside an ICU**. A doctor hands over a critical prescription needed immediately. Panicked family members rush from street to street in the dark—hitting closed shutters, out-of-stock counters, or brand-name confusion while every wasted minute risks a life.

* **Quick-commerce sleeps at night** and lacks critical-care hospital inventory.
* **Static stock databases lie**—calling or walking to a store listed as "in stock" often ends in an empty shelf at midnight.

---

## 💡 The Solution

**CodeBlue** is a zero-install Progressive Web App (PWA) built for medical emergencies. Instead of relying on outdated inventory spreadsheets, CodeBlue connects hospital attendants directly to nearby open pharmacies in real time—letting a human pharmacist verify physical shelf stock and **lock a 15-minute counter reservation** with one tap.

---

## ✨ Key Features

### 🏥 For Patients & Attendants (Zero-Friction Emergency Flow)
* **Instant QR / Browser Launch:** Opens immediately on weak hospital Wi-Fi with zero 50 MB app store downloads.
* **Smart Generic Salt Matching & Prescription Scan:** Search by brand name (e.g., *Dolo 650*) or upload a prescription photo—CodeBlue automatically attaches the active generic salt (*Paracetamol 650mg*) so pharmacists never reject equivalent life-saving brands.
* **Expanding GPS Radar (3 km → 20 km):** Pings open pharmacies within **3 km** first and automatically widens the search radius every 15 seconds until a counter accepts.
* **15-Minute Stock Hold & Drug License Trust:** Locks the medicine at the counter for 15 minutes, displays the pharmacy's verified **Retail Drug License**, and launches one-tap **Google Maps** navigation.

### 💊 For Pharmacists (One-Tap Counter Console)
* **Real-Time Audio Dispatch Alerts:** Instant chime when an emergency request enters the store's radius.
* **Accept & Hold / Stock Sold Controls:** Confirm shelf stock in one tap, or hit **Stock Sold** if a walk-in customer buys the last box—automatically re-queuing the patient to the next closest pharmacy.

### 🛡️ Built-In 2 AM Fail-Safes
* **Automatic Re-Queue Engine:** Seamless failover to the next nearest store if stock runs out mid-transit.
* **108 / 112 Emergency Escalation:** One-tap national emergency fallback if zero pharmacies respond in remote zones.

---

## ⚙️ How It Works

```text
[1. Hospital QR Scan] ──▶ [2. Expanding GPS Radar] ──▶ [3. Pharmacist Accepts] ──▶ [4. 15-Min Lock & Maps]
  Enter drug / scan Rx      Pings open stores (3–20km)     Human verifies shelf stock     Navigate & pick up fast
```

---

## 🛠️ Tech Stack

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Progressive Web App (Web Manifest + Service Worker)
* **Backend & Realtime Sync:** Supabase (PostgreSQL, Realtime Channels, Row-Level Security)
* **AI & Location:** Google Gemini API (Prescription & Salt Extraction), Browser Geolocation & Google Maps Deep Links
* **Hosting & CI/CD:** Vercel

---

## 🚀 Run Locally

### Prerequisites
* **Node.js** (v18 or higher)
* A **Supabase** project & **Google Gemini API** key

### Installation

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/Hak-36/CodeBlue.git](https://github.com/Hak-36/CodeBlue.git)
   cd CodeBlue
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env.local` file in the root directory and add your keys:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

---

## 🗺️ Future Roadmap

* **Hyperlocal Rider Handoff:** Optional one-tap courier dispatch for solo attendants who cannot leave an ICU patient unattended.
* **Vernacular Voice Search:** Regional voice input (Telugu, Hindi, Tamil) for elderly and non-English-speaking family members.
* **Critical-Care & Cold-Chain Locator:** Expanding live radar pings to rare antivenoms, ICU biologics, oxygen cylinders, and verified blood banks.
* **Predictive Night-Stock Intelligence:** Anonymized 2 AM shortage heatmaps around hospital clusters for pharma distributors.
