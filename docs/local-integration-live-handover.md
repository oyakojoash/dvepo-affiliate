# Affiliate Portal API Handover

## Local integration

- The frontend API helper defaults to `http://localhost:5000`.
- The backend is expected at `http://localhost:5000`; its `/` health route returned HTTP 200 during local verification.
- The backend `.env` is configured for the local `devpo` database. Its port setting is not `5000`; the currently reachable service may have been launched with a process-level port override. Start local development with `PORT=5000` (PowerShell: `$env:PORT='5000'`) without changing or replacing the existing `.env`.
- The process currently answering on port 5000 returned 401 for unauthenticated affiliate session and promotion-catalog requests, but 404 for both referral-creation paths. This checkout mounts those referral routes in `server.js`; the live process therefore does not match the inspected route configuration or has not loaded it. Restart/reconcile the intended backend process before verifying referral creation. No process was started or stopped for this integration.
- The backend allows the local affiliate frontend origin `http://localhost:3000` and enables credentialed CORS.
- In development, the affiliate cookie is HttpOnly, `SameSite=Lax`, and not Secure. The frontend request helper sends `credentials: "include"`.

## Production settings

| Setting | Status | Handover |
| --- | --- | --- |
| Production frontend URL | Needs verification | The backend currently allowlists `https://dvepo.com`, but this repository does not prove that it is the deployed Affiliate Portal URL. Confirm the exact origin. |
| Production backend URL | Unknown | No production backend URL or hosting-platform configuration is present in this repository. |
| Frontend API variable | Required at frontend build time | Set `NEXT_PUBLIC_API_BASE_URL` to the approved HTTPS backend origin. It is a public URL, not a credential. Do not put secrets in `NEXT_PUBLIC_*` variables. |
| Backend CORS origins | Requires verification | Allow the exact production frontend origin in the backend CORS configuration. The current list includes `https://dvepo.com`, several other frontend origins, and localhost. Do not add a wildcard when credentials are enabled. |
| Affiliate cookie | Confirmed backend behavior | In production the backend sets the HttpOnly affiliate cookie with `SameSite=None; Secure`, path `/`, and no explicit Domain attribute. It is host-only to the backend host. |
| HTTPS | Required in production | Both the portal and API must use HTTPS for the production Secure cookie. Confirm browser acceptance for the actual frontend/API site relationship; cross-site cookie restrictions can still apply. |
| Credentialed requests | Confirmed frontend/backend behavior | Frontend fetch uses `credentials: "include"`; backend CORS enables credentials and restricts origins. Preserve both settings. |
| Hosting platform | Unknown | This repository does not identify the production frontend or backend hosting platform. Configure the URL and secrets in the approved platform after it is confirmed. |

## Manual deployment steps

1. Confirm the production frontend origin and backend HTTPS origin with the deployment owner.
2. Set `NEXT_PUBLIC_API_BASE_URL` in the frontend build environment to the confirmed backend origin, then build and deploy the frontend.
3. Ensure the backend CORS allowlist contains the exact deployed affiliate frontend origin.
4. Verify the backend's production cookie settings and browser behavior over HTTPS; do not add a broad cookie Domain without confirming both hostnames and their security boundary.
5. Test affiliate login, session restoration, authenticated promotion reads, referral creation, logout, and 401 handling against the deployed environment using an approved test account.

The production URLs and hosting platform remain unverified. No production configuration was changed as part of this local integration.
