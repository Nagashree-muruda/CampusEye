# CampusEye — AI-Powered Smart Campus Problem Detection & Management System

CampusEye is a centralized, ₹0-budget campus maintenance complaint reporting, AI-assisted categorization, duplicate detection, staff assignment, and verification tracking platform built with React, TypeScript, Vite, Tailwind CSS, Express, Firebase Authentication, Cloud Firestore (free Spark tier), Recharts, and the Gemini API.

## Architecture & Key Modules
- `server.ts` — Express server mounting Vite in development, serving `dist/` in production, and handling server-side `POST /api/analyze-image` calls via `@google/genai` (`gemini-4-hydrogen`).
- `src/services/firebase.ts` — Firebase Web SDK initialization (`firebase-applet-config.json`) with startup connectivity check and structured error handler.
- `src/services/authService.ts` — Email/password student registration (strictly assigning `role: "student"`), sign-in with deactivation checks, and isolated secondary-app provisioning for admin-created maintenance staff and additional administrators.
- `src/services/complaintService.ts` — Transactional complaint creation (`CE-YYYY-NNNN`), sanitized non-PII summary sync (`complaintSummaries`), immutable `statusHistory` audit logging, staff assignment/reassignment, audited priority overrides, info requests, and admin-only marked demo data seeding.
- `src/services/staffService.ts` — Maintenance staff directory queries, profile updates, account activation/deactivation, and live workload metrics.
- `src/services/resolutionService.ts` — Maintenance completion report submission (`resolutionReports` with compressed JPEG proof) and admin Approve/Reject verification workflow.
- `src/services/notificationService.ts` — Free Firestore-backed in-app notifications and overdue pending detection (>48 hours).
- `src/services/duplicateDetection.ts` — Browser-side tokenization, stop-word removal, TF-IDF vectorization, and cosine similarity matching (default 70% threshold).
- `src/services/priorityService.ts` — Transparent 0–100 rule-based scoring (`Low=10`, `Medium=30`, `High=60`, `Critical=80`, plus `+5` per similar report up to `+20`).
- `src/services/analyticsService.ts` — Real-time aggregations for Recharts visualizations.
- `src/utils/imageCompressor.ts` — Browser-side Canvas JPEG compression targeting 150–250 KB (enforcing 300 KB max) with zero Cloud Storage usage.

## Setup & Local Run
1. Install dependencies: `npm install`
2. Configure `GEMINI_API_KEY` in AI Studio **Settings > Secrets** (or `.env` locally). Never expose it in frontend `VITE_*` variables.
3. In Firebase Console (`Authentication > Sign-in method`), ensure **Email/Password** provider is enabled for student, staff, and admin authentication.
4. Start the full-stack dev server on port 3000: `npm run dev`
5. Build for production: `npm run build` and run `npm start`.

## Roles & Routes
- **Public**: `/`, `/login`, `/admin/login`, `/register`, `/track`
- **Student**: `/student/dashboard`, `/student/report`, `/student/my-complaints`, `/student/complaint/:id`
- **Administrator**: `/admin/dashboard`, `/admin/complaints`, `/admin/complaint/:id`, `/admin/staff`, `/admin/staff/add`, `/admin/analytics`
- **Maintenance Staff**: `/maintenance/dashboard`, `/maintenance/my-assignments`, `/maintenance/complaint/:id`

## Creating the First Administrator Account Securely
1. Register an account normally via `/register` using the administrator's email.
2. Open **Firebase Console > Firestore Database > `users`** and find that user's document by UID.
3. Edit the `role` field from `"student"` to `"admin"` and save.
4. Sign in at `/admin/login` — the user will route to `/admin/dashboard`.

## Resolution Verification Workflow
1. Student submits complaint → `Pending` (unassigned; admins notified).
2. Admin assigns active maintenance staff (with advisory department suggestions).
3. Staff accepts assignment → `In Progress` and posts work remarks.
4. Staff uploads compressed completion photo + report → `Awaiting Verification` (`resolutionReports` doc created).
5. Admin verifies report: **Approve** marks `Resolved`; **Reject** returns to `In Progress` with remarks.
6. Students track full status history, assigned staff details, completion photo, and admin verification remarks.

## Security & Privacy Notes
- `firestore.rules` enforces strict role-based access: students can only read/create their own `complaints` and cannot modify `status`, `adminRemarks`, `priorityScore`, or `role`.
- Public admin and maintenance staff registration is blocked; only verified administrators can provision or deactivate staff accounts.
- Maintenance staff can access only complaints where `assignedStaffId == request.auth.uid` and can never set `status == "Resolved"` directly.
- `complaintSummaries` holds only non-PII metadata so signed-in students can detect campus-wide duplicates without exposing personal data or photographs.
- Please review `firestore.rules` and `firestore.indexes.json` in the Firebase Console before sharing broadly.

## Free-Tier AI Behavior
- When `GEMINI_API_KEY` has free-tier access, `/api/analyze-image` inspects compressed photos with `gemini-4-hydrogen` and returns an advisory suggestion (`predictedCategory`, `confidence`, `visualDescription`, `isRelevantCampusIssue`, `reasoning`).
- If free-tier quota is unavailable, rate-limited, or unconfigured, CampusEye falls back gracefully to manual category selection without interrupting complaint submission, duplicate detection, or priority scoring.
