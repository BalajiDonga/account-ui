# Payments Service UI

A lightweight Next.js application that calls the Spring Boot payments endpoints behind OAuth 2.0. It proxies requests through Next.js API routes so the browser doesn't need to deal with CORS and you can keep the backend URL configurable.

## Getting started

1. **Install dependencies** (already done by the scaffolder, run again if needed):
   ```bash
   npm install
   ```
2. **Configure the backend URL and OAuth client.** Copy the sample environment file and edit it so the values match your Spring services:
   ```bash
   cp .env.local.example .env.local
   # edit PAYMENTS_API_BASE_URL and the OAUTH_* values if needed
   ```
   The default OAuth settings assume both the Spring Authorization Server and the payments API are hosted at `http://localhost:8082`, and the registered redirect URI points back to the app at `http://localhost:3000/login/oauth2/code/payments-client`. Override any of the `OAUTH_*` env vars if your backend uses different ports or if you prefer to send callbacks elsewhere (for example, set `OAUTH_REDIRECT_URI=https://oauthdebugger.com/debug` when you need to capture codes manually).
3. **Run the Spring Boot payments service.** It must expose the `/api/payments` endpoints (default port `8082`).
4. **Start the Next.js dev server:**
   ```bash
   npm run dev
   ```
   Visit [http://localhost:3000](http://localhost:3000) to load the UI, capture payments, and update their status via the backend API.

## Available scripts

- `npm run dev` – starts the development server with hot reloading.
- `npm run build` – produces an optimized production build.
- `npm run start` – runs the production build.
- `npm run lint` – runs Next.js/ESLint rules to help catch issues.

## Architecture notes

- Next.js [route handlers](src/app/api/payments/route.ts) proxy every call to the backend configured through `PAYMENTS_API_BASE_URL`. This keeps credentials server-side and avoids CORS headaches.
- The main page (`src/app/page.tsx`) is a client component that fetches payments through the local proxy, exposes a form to create new payments, and lets privileged users update payment statuses inline.
- Styling lives in `src/app/globals.css` for simplicity; feel free to replace it with Tailwind or your preferred system.

## OAuth2 client flow

- `src/lib/oauth.ts` centralizes the Authorization Code + refresh token exchange, builds the authorization URL, and stores access/refresh tokens inside HTTP-only cookies.
- `/auth/login` generates the `state` value, stores it in a cookie, and redirects the browser to the authorization server.
- `/login/oauth2/code/payments-client` is the default redirect handler; it validates `state`, exchanges the authorization code for tokens, and sends the user back to `/` with a status indicator. Override `OAUTH_REDIRECT_URI` (e.g., to `https://oauthdebugger.com/debug`) only when you intentionally want to inspect the authorization response outside the UI.
- `/auth/logout` clears the cookies and `/api/auth/session` exposes a lightweight session endpoint the UI can poll.
- Payments proxy routes automatically attach the bearer token when present and return a `401` with a friendly message if the user is not authenticated.

## Sample users and scopes

The Spring configuration shown in the README registers three demo accounts. The resource server should map their roles to OAuth scopes along these lines:

| Username | Password      | Role              | Typical scopes                | UI capabilities                                   |
|----------|---------------|-------------------|-------------------------------|---------------------------------------------------|
| `payments-admin`   | `Admin!123`   | `PAYMENTS_ADMIN`   | `openid payments.read payments.write` | Full control: create payments and change status. |
| `payments-manager` | `Manager!123` | `PAYMENTS_MANAGER` | `openid payments.read payments.write` | Same as admin – can create/update/capture.       |
| `payments-analyst` | `Analyst!123` | `PAYMENTS_VIEWER`  | `openid payments.read`                   | Read-only: can list payments but not modify.     |

If you change how roles map to scopes on the Spring side, update the scopes listed in `.env.local` (or override `OAUTH_SCOPES`) so the UI requests only what each role needs.

## Manual OAuth + API testing

If you want to validate the Spring Authorization Server and the payments API outside of the UI, you can walk through the complete Authorization Code grant with these sample commands (adjust host/ports if your setup differs). For this walkthrough, temporarily set the client's redirect to `https://oauthdebugger.com/debug` so you can see the `code` value in the browser before switching it back to the UI callback.

1. **Get an authorization code.** Visit the following URL in a browser, sign in as one of the demo users, and approve the scopes. The authorization server will redirect to `https://oauthdebugger.com/debug` (or your configured redirect) and show the `code` query parameter you need for the next step.
   ```
   http://localhost:8082/oauth2/authorize?response_type=code&client_id=payments-client&redirect_uri=https%3A%2F%2Foauthdebugger.com%2Fdebug&scope=openid+payments.read+payments.write&state=6c736d468f15dd0e58fb2042a1825ffcd06ab90923c47dd8
   ```
2. **Exchange the code for tokens.** Replace `CODE_FROM_STEP_1` with the authorization code you received.
   ```bash
   curl -u payments-client:payments-secret \
     -d "grant_type=authorization_code" \
     -d "code=CODE_FROM_STEP_1" \
     -d "redirect_uri=https://oauthdebugger.com/debug" \
     http://localhost:8082/oauth2/token
   ```
   The response includes `access_token`, `refresh_token`, and `id_token` fields. Tokens in the sample environment are valid for ~5 minutes (`expires_in` ≈ 299 seconds).
3. **Refresh tokens later (optional).**
   ```bash
   curl -u payments-client:payments-secret \
     -d "grant_type=refresh_token" \
     -d "refresh_token=PASTE_REFRESH_TOKEN" \
     http://localhost:8082/oauth2/token
   ```
4. **Call the payments API.** Supply the bearer token obtained in step 2 or 3. Replace the endpoint with the desired resource and include payloads for POST/PUT operations.
   ```bash
   ACCESS_TOKEN=eyJraWQiOiI1MzlkN...   # shortened for readability

   # List payments
   curl -H "Authorization: Bearer $ACCESS_TOKEN" \
     http://localhost:8082/api/payments

   # Fetch a single payment
   curl -H "Authorization: Bearer $ACCESS_TOKEN" \
     http://localhost:8082/api/payments/1

   # Create a payment (admin/manager scopes required)
   curl -H "Authorization: Bearer $ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"description":"Payout INV-9999","amount":512.75,"currency":"USD"}' \
     http://localhost:8082/api/payments

   # Update the status of a payment (manager scope required)
   curl -X PUT \
     -H "Authorization: Bearer $ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"status":"CAPTURED"}' \
     http://localhost:8082/api/payments/2/status
   ```

Because the UI proxies through the Next.js server, these manual steps are only necessary when debugging OAuth flows or exercising the backend without the React app.
