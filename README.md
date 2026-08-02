# Rent Master Frontend

Angular + TypeScript frontend for the supplied **RentMasterBackend Phase 1** ASP.NET Core API.

## Technology

- Angular 21 standalone components (zoneless)
- TypeScript 5.9
- Angular Router
- Reactive Forms
- Angular HttpClient with a functional JWT interceptor
- Signals for page and authentication state
- Responsive CSS without a third-party UI framework

## Included workflows

### Authentication

- Owner or Tenant registration
- Login
- Access-token attachment
- Automatic refresh-token rotation on HTTP 401
- Logout and local session cleanup
- Authentication and role route guards

### Identity verification

- Aadhaar or Passport verification status
- PDF/JPEG/PNG upload
- 5 MB client-side size validation
- Consent submission
- Rejected-document resubmission
- Admin/Moderator protected PDF/image preview, approval, and reasoned rejection
- Duplicate required-document values are removed defensively in the UI
- Clear Not submitted, Pending review, Rejected, and Verified states

### Owner

- Dashboard
- Create, publish, edit, and soft-delete properties
- Full owner address view
- View property applicants
- Open applicant reputation using the public profile code
- Shortlist, reject, or accept an application
- Manage pending, active, move-out requested, scheduled, and ended tenancies
- Message applicants and tenants in property-linked conversations
- Review a Tenant after the tenancy ends

### Tenant

- Search published properties
- View privacy-safe property details
- View Owner reputation
- Submit and withdraw rental applications
- Confirm an accepted tenancy
- Request, withdraw, approve, schedule, and complete tenancy closure
- Message owners in property-linked conversations
- Review an Owner after the tenancy ends

### Reputation and moderation

- Public-profile-code reputation search
- Published rating and category display
- Review disputes by the reviewed user
- Admin/Moderator pending-review queue
- Publish or reject reviews

## Run locally

### 1. Start the backend

Run the supplied RentMaster backend and note its HTTPS URL.

The included Angular proxy expects the supplied API on:

```text
http://localhost:5085
```

The browser will still show requests such as `http://localhost:4200/api/v1/...`; Angular forwards those requests internally to port `5085`. Restart `npm start` after changing `proxy.conf.json`.

### 2. Install and start the frontend

Use a Node.js version supported by Angular 21, then run:

```bash
npm install
npm start
```

Open:

```text
http://localhost:4200
```

The backend already allows `http://localhost:4200` and `https://localhost:4200` in `appsettings.Development.json`.

## Local Admin/Moderator review

The supplied Development backend seeds this local-only Admin account:

```text
Admin: admin@rentmaster.local / RentMasterAdmin@2026!
Owner: owner@rentmaster.local / RentMasterDemo@2026!
Tenant: tenant@rentmaster.local / RentMasterDemo@2026!
```

Sign in with it to access:

```text
/admin/verification
/admin/reviews
```

The KYC screen includes an in-app PDF/image preview, applicant name/email, a review checklist, Approve, and Reject with a mandatory reason. Remove or replace the development password before deployment.

## Production configuration

The frontend sends requests to `/api/v1`. In production, route `/api` from the web server or Azure Front Door to the Rent Master API. This keeps the frontend configuration environment-neutral and avoids hard-coding the production API hostname.

Before production release:

1. Serve the frontend over HTTPS.
2. Add the exact frontend origin to backend `AllowedOrigins`.
3. Do not enable wildcard CORS.
4. Place the API behind the intended WAF/reverse proxy.
5. Keep access tokens short-lived and refresh tokens protected.
6. Replace development document storage with private production storage.
7. Add a human-approved privacy policy and consent version.

## Important backend-aligned rules

- KYC is required for an Owner to create a property and for a Tenant to apply.
- Aadhaar and Passport are accepted; any one approved document completes verification.
- Exact street addresses are not returned by public property endpoints.
- Accepting an application creates a pending tenancy and reserves the property; the Tenant must confirm it before the property becomes occupied.
- Planned lease end is optional and never closes a tenancy automatically. Closure uses a separately requested and mutually approved move-out date.
- Chat is available only to the property owner and the linked tenant; application and tenancy screens open the exact linked conversation, and workflow changes appear as system messages.
- Reviews are accepted only after a tenancy reaches `Ended`.
- Owner-to-Tenant review categories differ from Tenant-to-Owner categories.
- Property updates send the backend `rowVersion` value for optimistic concurrency.

## Folder structure

```text
src/app/core       Authentication, interceptors, guards and API services
src/app/layout     Responsive authenticated shell and navigation
src/app/models     Typed mirrors of backend contracts and enums
src/app/pages      Authentication, Owner, Tenant, reputation and admin screens
src/app/shared     Status labels and display helpers
```

## Branding

The new Rent Master logo is included under:

```text
public/assets/brand
```

It is used in the sidebar, authentication pages, favicon, and moderator dashboard.

## Build

```bash
npm run build:production
```

The output is generated under `dist/`.

## Aadhaar or Passport policy

The KYC screen displays Aadhaar and Passport as alternatives. The backend returns `minimumVerifiedDocuments: 1`, so the user needs approval for any one document, not both.
