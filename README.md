# Mahi Dental Care

Multi-Speciality Dental Hospital website and 3D dental studio for **Mahi Dental Care** (Pileru, Andhra Pradesh).

## Tech Stack

- **Framework**: Next.js (App Router) + TypeScript
- **3D & UI**: React Three Fiber, Three.js, Lucide Icons
- **Database & Auth**: Firebase Cloud Firestore & Firebase Authentication
- **Image Storage**: Cloudinary
- **Contact & Maps**: WhatsApp Click-to-Chat (`+91 81213 29450`), Click-to-Call, Google Maps
- **Hosting**: Vercel

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Firebase and Cloudinary credentials.
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Type-check and build:
   ```bash
   npm run check
   npm run build
   ```

## Key Routes

- `/` — Public clinic website & 3D dental explorer
- `/admin` — Protected clinic staff dashboard (Firebase Email/Password sign-in)
- `/api/appointments` — Appointment submission (`POST`) and staff management (`GET`, `PATCH`)
- `/api/patients` & `/api/visits` — Authenticated patient, visit, and follow-up workflows
- `/api/admin/staff` — Admin-only receptionist account management
- `/api/admin/upload` — Admin-protected Cloudinary image upload (`POST`)
- `/sitemap.xml` & `/robots.txt` — SEO metadata

## Patient and Visit Management

The admin panel's **Patients** section supports patient registration, duplicate-mobile checks, appointment check-in, walk-in visits, visit history, and follow-up tracking. Patient IDs are generated as `MDC-0001`, `MDC-0002`, and so on. Visit and appointment records also have readable sequence IDs (`V101`, `A101`, and so on); the original Firebase document IDs remain unchanged. Existing records receive readable IDs in creation order during initial migration, and any unnumbered record encountered later is repaired when displayed. Search supports name prefixes, mobile numbers, and Patient IDs; the directory lists 100 records per page.

Admins can open **Patients → Staff access** to create or disable receptionist accounts. New receptionists receive a Firebase password-setup email and can access appointments and patient records, but not website content or staff management. Access is verified server-side using Firebase ID tokens, custom claims, and the active staff record. Patient, visit, staff, phone-index, and ID-counter collections are not accessible directly from browser clients.

Deploy the repository's `firestore.rules` to the Firebase project before production use. Configure Firebase Authentication Email/Password sign-in and authorized email domains so staff can receive password-setup emails. Receptionist creation also requires the existing Firebase Admin environment credentials used by the server API.
