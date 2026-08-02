# Rent Master Angular fixes

- Fixed duplicate Aadhaar and Passport cards by deduplicating `requiredDocuments` defensively.
- Replaced the misleading universal `Pending` dashboard label with `Not submitted`, `Pending review`, `Action required`, and `Verified` states.
- Added a proper Admin/Moderator KYC queue with applicant details, protected PDF/image preview, verification checklist, and approve/reject decisions.
- Made a rejection reason mandatory and displayed it to the Owner/Tenant for resubmission.
- Added role-specific Admin/Moderator dashboard counts and shortcuts.
- Added separate consent state for each identity document.
- Added the new Rent Master logo to authentication pages, sidebar, favicon, and moderation dashboard.
- Confirmed the Angular development proxy targets `http://localhost:5085`.

The package registry available in the artifact environment did not provide `zone.js`, so a full `npm run build` could not be completed here. All TypeScript files were syntax-checked, JSON files were validated, and CSS braces were validated. Run `npm install` and `npm run build` on the development machine for the authoritative Angular compilation.

- Changed KYC from “Aadhaar AND Passport” to “Aadhaar OR Passport”.
- Added `minimumVerifiedDocuments` support and updated dashboard wording.
- Centered the generated Rent Master logo in the sidebar, top bar, and authentication pages.
