# Rent Master Frontend

Angular frontend for the Rent Master local, Development and UAT rental workflow.

## Main workflows

- Owner and Tenant registration and sign-in
- Manual Aadhaar **or** Passport verification
- Admin identity verification and reported-review handling
- Property creation, publishing, search and applications
- Property-linked Owner–Tenant messages with persisted history, unread/read state and automatic polling refresh
- Tenancy invitation, future move-in scheduling, Owner handover, move-out approval and final handover
- Automatically published post-tenancy reviews, concern reporting and public reputation profiles

The login page contains no seeded-account buttons or visible test credentials. Create Owner and Tenant accounts through registration. Configure the Admin account in the backend through .NET user-secrets.

## Requirements

- Node.js version supported by Angular 21
- npm
- Rent Master API running at `http://localhost:5085`

## Run locally

```bash
npm ci
npm start
```

Open:

```text
http://localhost:4200
```

`proxy.conf.json` forwards `/api/v1` requests to the local API.

## Build validation

```bash
npm run build:production
```

The output is written under `dist/rent-master-frontend`.

## Important workflow rules

- An Owner must have one verified identity document before creating or updating a property.
- A Tenant must have one verified identity document before applying.
- Aadhaar and Passport are alternatives; only one approved document is required.
- Accepting an application reserves the property.
- Tenant confirmation for a future date creates a **Scheduled** tenancy and keeps the property reserved.
- The Owner records move-in handover on or after the start date; only then does the property become occupied.
- A tenancy starting today becomes active immediately after Tenant confirmation.
- A planned lease-end date is informational. It never closes a tenancy automatically.
- Either party may request a move-out date, and the other party must approve it.
- Only the Owner records the final handover on or after the approved date.
- Reviews become available only after the tenancy is closed.
- Submitted reviews are published immediately. Reporting a review opens an Admin check but does not remove it; only an Admin decision can keep or remove it.
- Exact street addresses and identity-document contents are never shown in public property or reputation screens.

## UAT path

1. Configure an Admin account in the backend.
2. Register one Owner and one Tenant.
3. Submit one identity document for each account.
4. Approve both documents as Admin.
5. Create and publish a property as Owner.
6. Open a property conversation and submit an application as Tenant.
7. Shortlist and accept as Owner.
8. Confirm the tenancy as Tenant.
9. Test messages, automatic refresh and read status from both accounts.
10. Test both same-day activation and a future scheduled move-in with Owner handover.
11. Request and approve a move-out date.
12. Complete final handover as Owner.
13. Submit reviews from both accounts, report one review, and test the Admin keep/remove decision.

## Source layout

```text
src/app/core       Sign-in, access rules and shared services
src/app/layout     Authenticated shell and navigation
src/app/models     Shared data models and statuses
src/app/pages      Owner, Tenant, Admin, chat and reputation pages
src/app/shared     Dialogs, rating components and display helpers
public/assets      Brand assets
```
