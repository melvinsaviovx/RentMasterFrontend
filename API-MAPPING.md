# Frontend to Backend API Mapping

| Frontend area | Backend endpoint |
|---|---|
| Register | `POST /api/v1/auth/register` |
| Login | `POST /api/v1/auth/login` |
| Token refresh | `POST /api/v1/auth/refresh` |
| Logout | `POST /api/v1/auth/logout` |
| KYC status | `GET /api/v1/verification/status` |
| KYC upload | `POST /api/v1/verification/documents` |
| Property search | `GET /api/v1/properties/search` |
| Property details | `GET /api/v1/properties/{id}` |
| Owner properties | `GET /api/v1/properties/mine` |
| Create property | `POST /api/v1/properties` |
| Update property | `PUT /api/v1/properties/{id}` |
| Delete property | `DELETE /api/v1/properties/{id}` |
| Tenant apply | `POST /api/v1/properties/{id}/applications` |
| Tenant applications | `GET /api/v1/applications/mine` |
| Owner applicants | `GET /api/v1/properties/{id}/applications` |
| Shortlist | `POST /api/v1/applications/{id}/shortlist` |
| Accept | `POST /api/v1/applications/{id}/accept` |
| Reject | `POST /api/v1/applications/{id}/reject` |
| Withdraw | `POST /api/v1/applications/{id}/withdraw` |
| My tenancies | `GET /api/v1/tenancies/mine` |
| Confirm tenancy | `POST /api/v1/tenancies/{id}/confirm` |
| Cancel pending | `POST /api/v1/tenancies/{id}/cancel-pending` |
| Request end | `POST /api/v1/tenancies/{id}/request-end` |
| Confirm end | `POST /api/v1/tenancies/{id}/confirm-end` |
| Submit review | `POST /api/v1/reviews` |
| Dispute review | `POST /api/v1/reviews/{id}/dispute` |
| Reputation | `GET /api/v1/reputation/{profileCode}` |
| Pending KYC | `GET /api/v1/admin/verification/pending` |
| KYC file | `GET /api/v1/admin/verification/{id}/file` |
| KYC decision | `POST /api/v1/admin/verification/{id}/decision` |
| Pending reviews | `GET /api/v1/admin/reviews/pending` |
| Review decision | `POST /api/v1/admin/reviews/{id}/decision` |
