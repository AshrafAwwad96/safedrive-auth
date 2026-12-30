# SafeDrive Auth

The sign-in part of **SafeDrive**, a fleet driving-safety platform: a driver can create an account, log in,
reset a forgotten password by email, see their own trips on a protected page, and log out.

Built as the final Angular assignment (Login and Register) at Dalil Academy.

## Features

| Page | What it does |
| --- | --- |
| **Register** | Full name, email, optional phone, password + confirmation. Checked in the browser and again by the API. A duplicate email is refused with a clear message next to the email field. Passwords are stored as bcrypt hashes. On success the user goes to Login with a success message. |
| **Log in** | Email + password. A wrong email and a wrong password both get the same message: *Invalid email or password.* On success the API returns a JWT and the user goes to My Trips. The session survives a page refresh. |
| **Forgot password** | The same message is shown whether or not the email has an account. If it does, an email with a reset link is sent. |
| **Reset password** | The link works **once** and expires after **15 minutes**. An old, used or made-up link gets a clear message and a way to request a new one. The new password follows the same rules, is hashed, and the user goes to Login with a success message. |
| **My Trips** *(protected)* | The signed-in driver's name, their own trips and scores, and a **Log out** button. |

Security details:

- Every API endpoint requires a valid JWT unless it is marked public; without one it answers **401**.
- Visiting a protected page without signing in redirects to Login (and back again after signing in).
- **Log out** ends the session on the server too: the token stops working immediately, not only in this browser.
  Resetting the password also signs out every device.
- Only a SHA-256 hash of each reset token is stored, so a copy of the database cannot be used to reset passwords.
- Login and password endpoints are rate-limited per IP (20 requests per minute).

## Technologies

- **Frontend:** Angular 22 (standalone components, signals, reactive forms), Bootstrap 5, Inter font, Vitest
- **Backend:** ASP.NET Core (.NET 10) Web API, Entity Framework Core, PostgreSQL
- **Auth:** BCrypt.Net-Next (password hashing), JWT bearer tokens
- **Email:** MailKit over SMTP; [smtp4dev](https://github.com/rnwood/smtp4dev) as a local inbox for development
- **Tests:** xUnit (backend, SQLite in memory), Vitest (frontend)

## Project structure

```
backend/
  SafeDriveAuth.Api/       Web API: controllers, services, EF Core data, migrations
  SafeDriveAuth.Tests/     xUnit tests for registration, login and password reset
frontend/                  Angular app (pages: login, register, forgot-password, reset-password, my-trips)
```

## Run it locally

### Requirements

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/) and npm
- [PostgreSQL 16+](https://www.postgresql.org/download/)
- smtp4dev (local email inbox): `dotnet tool install -g Rnwood.Smtp4dev`

### 1. Configure the backend

Copy `backend/.env.example` to `backend/.env` and fill in your own values. The `.env` file is ignored by git.

| Variable | Required | Meaning |
| --- | --- | --- |
| `ConnectionStrings__Default` | yes | PostgreSQL connection string |
| `Jwt__Key` | yes | Secret used to sign tokens, at least 32 characters |
| `Smtp__Host` | no | SMTP server (default `localhost`) |
| `Smtp__Port` | no | SMTP port (default `2525`, smtp4dev) |
| `Smtp__UserName` | no | SMTP user, if the server needs one |
| `Smtp__Password` | no | SMTP password, if the server needs one |
| `Smtp__UseStartTls` | no | `true` for a real mail server (default `false`) |
| `App__FrontendUrl` | no | Base address used in reset links (default `http://localhost:4300`) |

### 2. Start the local email inbox

```bash
smtp4dev --urls=http://localhost:5050 --smtpport=2525
```

Reset emails appear at <http://localhost:5050>.

### 3. Start the API

```bash
cd backend
dotnet run --project SafeDriveAuth.Api --launch-profile https
```

The database is created and migrated on start-up. The API runs at <https://localhost:7101>
(Swagger UI at <https://localhost:7101/swagger>).

### 4. Start the frontend

```bash
cd frontend
npm install
npm start
```

Open <http://localhost:4300>. Calls to `/api` are proxied to the API.

A demo account with sample trips is created in development:
`demo.driver@safedrive.local` / `Demo@12345`.

## Tests

```bash
cd backend && dotnet test
cd frontend && npm run test:ci
```

## API

| Method | Endpoint | Auth | Result |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | 201 created · 400 invalid · 409 email already registered |
| POST | `/api/auth/login` | public | 200 token + user · 401 invalid email or password |
| GET | `/api/auth/me` | JWT | 200 current user · 401 |
| POST | `/api/auth/logout` | JWT | 204 · the token stops working |
| POST | `/api/auth/forgot-password` | public | 200 always the same message |
| GET | `/api/auth/reset-password/validate?token=` | public | 204 valid · 400 invalid or expired |
| POST | `/api/auth/reset-password` | public | 200 password changed · 400 invalid or expired link |
| GET | `/api/trips/mine` | JWT | 200 the signed-in user's trips · 401 |
