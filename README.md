# HireSphere

HireSphere ek full-stack job portal hai jahan candidates jobs search/apply kar sakte hain aur recruiters apni job postings aur applications manage kar sakte hain.

## Features

- Candidate aur recruiter registration/login with bcrypt password hashing and JWT.
- Role-protected candidate/recruiter workspaces.
- MongoDB-backed job search, location/job-type filters, job details, aur pagination.
- Recruiter-owned job create, edit, delete; applied jobs delete karne par application history protect hoti hai.
- Candidate job applications, duplicate-application prevention, status tracking.
- Candidate-only PDF resume upload, replacement and download in private filesystem storage; recruiter downloads are limited to candidates who applied to their own jobs.
- Recruiter candidate details dekh sakta hai aur application `Pending`, `Accepted`, `Rejected` update kar sakta hai.
- Candidate/recruiter dashboard stats aur profile editing.
- Contact form messages MongoDB mein save hote hain.
- Responsive layouts, loading/error/empty states.

## Technologies

- Frontend: React 18, Vite, React Router DOM 7, Axios, CSS.
- Backend: Node.js, Express, Mongoose, MongoDB.
- Authentication: JWT, bcryptjs.
- Security: Helmet, rate limiting, HttpOnly authentication cookies, CSRF and Origin checks.
- Validation/configuration: express-validator, dotenv, CORS.

Node.js 20 ya uske baad ka version aur npm install hona chahiye. MongoDB local install/service ya reachable MongoDB URI bhi chahiye.

## Folder structure

```text
HireSphere/
├── index.html
├── package.json
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   ├── styles.css
│   ├── lib/
│   │   ├── api.js
│   │   └── session.js
│   └── pages/
│       ├── CandidateDashboard.jsx
│       └── RecruiterDashboard.jsx
└── server/
    ├── .env.example
    ├── package.json
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── config/
    │   ├── controllers/
    │   ├── middleware/
    │   ├── models/
    │   └── routes/
    └── tests/
```

## Installation

Project root (`HireSphere`) se PowerShell mein:

```powershell
npm install
npm install --prefix server
Copy-Item server\.env.example server\.env
```

`server\.env` ko edit karke `JWT_SECRET` ko apne unique secret se replace karein. 32 characters se chhota, missing, ya example placeholder secret ho to API start nahi hogi. Secret generate karne ke liye:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Generated value sirf `server\.env` mein rakhein; source control ya chat mein share na karein.

## MongoDB configuration

Default example URI:

```text
mongodb://127.0.0.1:27017/HireSphereApp
```

App `HireSphereApp` naam ka alag database use karta hai. Existing `HireSphere` database ko reset ya delete nahi karta. Local MongoDB ki jagah MongoDB Atlas use kar rahe hain to `MONGODB_URI` mein apna connection string set karein aur credential private rakhein.

### Environment variables (`server\.env`)

| Variable | Required | Description |
|---|---:|---|
| `PORT` | No | API port; default `5000` |
| `NODE_ENV` | No | Runtime environment; set `production` for secure cookies and HTTPS checks |
| `CLIENT_URL` | No | Allowed frontend origin; default `http://localhost:5173` |
| `TRUST_PROXY_HOPS` | No | Trusted reverse-proxy hop count for client IP detection; default `0` |
| `AUTH_COOKIE_SAME_SITE` | No | `strict` by default; `none` only for cross-site HTTPS deployment |
| `RESUME_STORAGE_DIR` | No | Private resume directory; defaults to `server/private-resumes` and must not be web-served |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Unique secret, minimum 32 characters |
| `JWT_EXPIRES_IN` | No | JWT duration; default `7d` |

Optional frontend override root `.env.local` mein:

```text
VITE_API_URL=http://localhost:5000/api
```

Is setting ke bina frontend `http://localhost:5000/api` use karta hai.

## Run locally

1. MongoDB service start/available rakhein.
2. Pehle terminal mein project root se backend start karein:

   ```powershell
   npm run dev --prefix server
   ```

3. Doosre terminal mein project root se frontend start karein:

   ```powershell
   npm run dev
   ```

4. Vite terminal mein diya gaya local URL browser mein kholein (default `http://localhost:5173`).

Production frontend build:

```powershell
npm run build
```

Production API:

```powershell
npm start --prefix server
```

Production deployment HTTPS par hona chahiye. `NODE_ENV=production` mein `CLIENT_URL` HTTPS hona required hai aur auth cookie `Secure` set hoti hai. Reverse proxy ke peeche deploy karte waqt `TRUST_PROXY_HOPS` ko sirf apne known proxy hop count par set karein; bina proxy ke `0` rakhein.

Frontend aur API same-site domains par hon to default `AUTH_COOKIE_SAME_SITE=strict` rakhein. Agar woh alag sites par deploy hon, `AUTH_COOKIE_SAME_SITE=none` sirf production HTTPS par set karein; Origin validation aur CSRF token checks phir bhi required rehte hain.

API Helmet security headers, API/auth/contact rate limits aur same-origin checks apply karti hai. Login/register ke baad auth cookie HttpOnly hoti hai; frontend token body mein nahi aata. State-changing browser API requests session ke CSRF token ko `X-CSRF-Token` header mein bhejti hain. Local preview CSP Vite preview headers se set hoti hai; production static hosting/CDN par equivalent CSP/security headers configure karna deployment owner ki responsibility hai. Production frontend ke liye `VITE_API_URL` ko HTTPS API origin par set karein.

## Tests and dependency audit

```powershell
npm run lint
npm test
npm run test:e2e:safety
npx playwright install chromium
npm run test:e2e
npm run build
npm run check --prefix server
npm test --prefix server
npm audit
npm audit --prefix server
```

Frontend lint ESLint se chalta hai; `npm test` Vitest, jsdom aur React Testing Library se UI/session tests chalata hai. Frontend component tests mocked API responses use karte hain aur MongoDB se connect nahi karte.

Playwright E2E tests real local frontend/API servers aur MongoDB use karte hain. Default Mongo endpoint `mongodb://127.0.0.1:27017` hai; optional `E2E_MONGODB_ENDPOINT` mein database path nahi hona chahiye. Har run ek unique `hiresphere_e2e_*` database select karta hai, existing `MONGODB_URI`/`.env` ko use nahi karta, aur existing database-name/path milne par fail hota hai. Test data intentionally database mein rehta hai; suite database drop ya cleanup nahi karti. Remote Mongo use karte waqt endpoint ko apne local environment mein configure karein—URI/credentials ko logs ya chat mein na bhejein.

Manual end-to-end verification ke liye candidate register karke job apply karein; recruiter account se job post karein, application review/accept/reject karein, phir candidate dashboard mein status confirm karein.

## API endpoints

Sab endpoints ka prefix `/api` hai. Browser login/register ke baad server HttpOnly auth cookie set karta hai; frontend requests mein cookie automatically bheji jaati hai. State-changing requests ke liye auth response ka `csrfToken` `X-CSRF-Token` header mein bhejein. Purane integrations ke liye Bearer authentication abhi accepted hai, lekin naye login response mein JWT body mein return nahi hota.

### Health and authentication

| Method | Path | Access |
|---|---|---|
| `GET` | `/health` | Public |
| `POST` | `/auth/register` | Public; `name`, `email`, `password`, `role` |
| `POST` | `/auth/login` | Public; `email`, `password` |
| `GET` | `/auth/me` | Authenticated |
| `POST` | `/auth/logout` | Authenticated; CSRF-checked for cookie sessions |

### Jobs

| Method | Path | Access |
|---|---|---|
| `GET` | `/jobs` | Public; optional `search`, `location`, `jobType`, `sort`, `page`, `limit` |
| `GET` | `/jobs/:id` | Public |
| `GET` | `/jobs/mine` | Recruiter |
| `POST` | `/jobs` | Recruiter |
| `PUT` | `/jobs/:id` | Owning recruiter |
| `DELETE` | `/jobs/:id` | Owning recruiter |

Job create/update body mein `title`, `company`, `location`, `jobType`, `description` required hain; `salary`, `requirements` aur `skills` optional hain. `requirements` aur `skills` string arrays hain. Applications wali job delete request `409` return karti hai, taaki application records orphan na hon.

### Private resume management

| Method | Path | Access |
|---|---|---|
| `GET` | `/profile/resume` | Candidate; safe metadata only |
| `POST` | `/profile/resume` | Candidate; multipart field `resume`, PDF up to 5 MB; replaces the current resume |
| `GET` | `/profile/resume/download` | Candidate; streams the candidate's own PDF |
| `GET` | `/applications/:id/resume` | Recruiter who owns the applied-to job; streams the applicant's current PDF |

Uploads require the existing authenticated session and CSRF protection. The API checks the `.pdf` extension, `application/pdf` MIME type, PDF file signature and EOF marker. Files are stored under opaque generated names in `RESUME_STORAGE_DIR`, outside all public/static directories; API responses expose only the display filename, MIME type, byte size and upload date. Downloads stream through authenticated endpoints with private/no-store headers; no public file URL or filesystem path is returned. Configure persistent private storage and restrictive filesystem permissions for production deployments, and back it up according to your organization's retention policy. The directory must never be mounted as a public web asset.

Existing legacy `User.resume` URL values are left in the database for compatibility but are no longer returned by profile/auth APIs or used for recruiter access. Candidates can upload a PDF to replace the old link with private storage. Profile updates no longer accept external resume URLs.

Job listing `sort` values `recentlyAdded` (default; `createdAt` descending) aur `oldestFirst` (`createdAt` ascending) accept karti hai. Unsupported sort values `400` return karte hain. Search, location, job type aur pagination filters sorting ke saath kaam karte hain.

### Applications

| Method | Path | Access |
|---|---|---|
| `POST` | `/applications` | Candidate; body `{ "jobId": "<id>" }` |
| `GET` | `/applications/my` | Candidate |
| `GET` | `/applications/recruiter` | Recruiter; optional `status`, `jobId`, `page`, `limit` |
| `PATCH` | `/applications/:id/status` | Owning recruiter; body `{ "status": "Accepted" }` |

Supported statuses: `Pending`, `Accepted`, `Rejected`. Same candidate/job pair ke duplicate applications `409` return karte hain.

Recruiter applications pagination default `page=1`, `limit=20` use karti hai; `limit` maximum `50` aur `page` maximum `10000` hai. Response mein `pagination.page`, `pagination.limit`, `pagination.total` aur `pagination.pages` hote hain. Status aur job filters pagination ke saath apply rehte hain.

### Admin contact inbox

| Method | Path | Access |
|---|---|---|
| `GET` | `/admin/contact-messages` | Admin; optional `page`, `limit` |
| `PATCH` | `/admin/contact-messages/:id/read-status` | Admin; body `{ "isRead": true }`; CSRF-checked for cookie sessions |

Inbox response mein contact name, email, subject (public form ka topic), message, submission date, aur read/unread state hoti hai. Pagination default `page=1`, `limit=20` hai; `limit` maximum `50` aur `page` maximum `10000` hai. Public registration sirf candidate/recruiter accounts banati hai; admin account creation trusted operator ke restricted provisioning process se honi chahiye.

### Dashboards, profiles, contact

| Method | Path | Access |
|---|---|---|
| `GET` | `/dashboard/candidate` | Candidate |
| `GET` | `/dashboard/recruiter` | Recruiter |
| `GET` | `/profile` | Authenticated |
| `PUT` | `/profile` | Authenticated; `name`, `phone`, `skills` |
| `POST` | `/contact` | Public; validated contact details/message |

Resume links ke liye HTTPS required hai. Auth JWT HttpOnly cookie mein rehta hai; browser JavaScript ko JWT access nahi hota. CSRF token aur display-user details `sessionStorage` mein rehte hain, aur logout server endpoint se cookie clear karta hai.

### API errors

API errors ka response `{ "success": false, "message": "..." }` format use karta hai. Request validation errors mein `errors` array hota hai (`field` aur safe `message`); unsupported body fields/query parameters `400`, missing routes `404`, duplicate unique records `409`, oversized payloads `413`, aur unexpected server failures generic `500` dete hain. Production responses mein stack traces, raw MongoDB values ya internal error details return nahi hote.
