# CampusEye Security Specification

## 1. Data Invariants
1. A newly registered user in `users/{uid}` MUST always have `role == "student"`, `uid == request.auth.uid`, and `createdAt == request.time`.
2. Users MUST NEVER escalate their own role or alter `uid`, `email`, or `createdAt` on `users/{uid}`.
3. Students MUST ONLY read (`get` and `list`) their own `complaints` documents (`resource.data.userId == request.auth.uid`).
4. Students MUST ONLY create `complaints` with `userId == request.auth.uid`, `status == "Pending"`, `adminRemarks == ""`, `isDemo == false`, `createdAt == request.time`, `updatedAt == request.time`, and valid priority scores matching their selected severity.
5. Students MUST NEVER update or delete `complaints`, `statusHistory`, or `complaintSummaries`.
6. `complaintSummaries` MUST contain zero PII (`userId`, `studentName`, `studentId`, `email`, `imageDataUrl`, `adminRemarks` are forbidden) and can only be read by authenticated users.
7. `statusHistory` MUST be immutable after creation (`allow update, delete: if false`) and can only be created by verified admins.
8. All `imageDataUrl` strings MUST be empty or a valid JPEG data URL (`^data:image/jpeg;base64,`) under 450,000 characters (~300 KB binary) to keep documents safely under 1 MiB.
9. Unauthenticated visitors MUST receive `PERMISSION_DENIED` on every collection.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Admin Escalation on Registration**: `POST /users/u1` with `{ uid: "u1", role: "admin", ... }` -> `PERMISSION_DENIED`.
2. **Role Update Escalation**: `PATCH /users/u1` by student `u1` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
3. **Ghost Shadow Field Injection**: `POST /users/u1` with `{ ..., isVerifiedAdmin: true }` -> `PERMISSION_DENIED`.
4. **Email Spoofing Without Verification**: Auth token with `email: "murudanagashree@gmail.com"`, `email_verified: false` attempting admin list on `/complaints` -> `PERMISSION_DENIED`.
5. **Cross-Student Complaint Read (`get`)**: Student `u2` reading `/complaints/c_owned_by_u1` -> `PERMISSION_DENIED`.
6. **Cross-Student Complaint Scrape (`list`)**: Student `u2` querying `/complaints` without `where('userId', '==', 'u2')` -> `PERMISSION_DENIED`.
7. **Complaint Identity Spoofing**: Student `u2` creating `/complaints/c2` with `userId: "u1"` -> `PERMISSION_DENIED`.
8. **Status Shortcutting on Create**: Student `u1` creating `/complaints/c1` with `status: "Resolved"` or `adminRemarks: "Approved"` -> `PERMISSION_DENIED`.
9. **Priority Score Tampering**: Student `u1` creating a `Low` severity complaint with `priorityScore: 100` -> `PERMISSION_DENIED`.
10. **Student Modifying Complaint Status**: Student `u1` updating `/complaints/c1` with `{ status: "Resolved" }` -> `PERMISSION_DENIED`.
11. **Oversized Image / Resource Poisoning**: Student `u1` submitting `imageDataUrl` of 1,000,000 characters or oversized `complaintDocId` -> `PERMISSION_DENIED`.
12. **PII Leak in `complaintSummaries`**: Attempting to create `/complaintSummaries/c1` containing `email` or `userId` -> `PERMISSION_DENIED`.
