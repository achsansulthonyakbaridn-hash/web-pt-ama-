# AMA Web - PT Armilda Mulia Abadi

ERP web (React + TypeScript + Vite + Tailwind v4 + Firebase Firestore).

## Menjalankan
1. `npm install`
2. Salin `.env.example` menjadi `.env`, isi `VITE_FIREBASE_CONFIG` (config web app dari Firebase Console).
3. Firebase Console: aktifkan **Authentication > Anonymous**, buat **Firestore Database**.
4. `npm run dev` (development) atau `npm run build` lalu deploy folder `dist/` (Firebase Hosting, Netlify, Vercel, dll).

Login staff awal: `owner_ama` / `AMA@Owner2026`, `admin_ama` / `AMA@Admin2026`
(ubah di konstanta `STAFF_ACCOUNTS` sebelum dipakai produksi).
Setelah login sebagai Owner: Pengaturan > Muat Data Demo untuk uji coba.

## Catatan keamanan sebelum produksi
- Password staff masih tertanam di kode frontend, jadi bisa dibaca siapa pun. Pindahkan ke Firebase Auth (email/password) + custom claims untuk role.
- Pakai Firestore Security Rules yang membatasi akses, jangan rules terbuka.
