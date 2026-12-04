# VIVAH Studio — Next.js + Express (MERN-style)

The VIVAH website and media manager, rebuilt as:

| Folder    | What it is |
|-----------|------------|
| `client/` | **Next.js (React)**: the website at `/` and the media manager at `/admin`. It uses three.js for the hero ribbon and grid, and GSAP for the calendar and gallery. |
| `server/` | **Express API** with **MongoDB (Mongoose)**. If there's no MongoDB, it saves everything in `server/data/db.json` instead. Uploaded files go in `server/uploads/`. |
| `shared/` | Code used by both apps: sample media, media types and the booking-calendar rules. |

The original `index.html` and `admin.html` are still in the project folder, unchanged.

## Run it

```powershell
npm install
npm run dev
```

- Website: http://localhost:3000
- Media manager: http://localhost:3000/admin
- API: http://localhost:4000/api/health

For production, run `npm run build` and then `npm start`.

## Going live on Vercel

The repo deploys as **two Vercel projects**, both from this GitHub repo:

| Project | Root Directory | What it runs |
|---------|----------------|--------------|
| API     | `server`       | The Express API as a serverless function |
| Website | `client`       | The Next.js site; `/api` is passed through to the API project |

A serverless function has no lasting disk, so on Vercel the data lives in **MongoDB Atlas** and uploads go straight from the media manager to **Vercel Blob**. Live updates between open tabs are switched off there.

API project environment variables:
- `MONGODB_URI`: added automatically when MongoDB Atlas is connected from the project's Storage tab.
- `BLOB_READ_WRITE_TOKEN`: added automatically when a Blob store is connected.
- `ADMIN_KEY`: **required** on a public site. It protects the media manager.
- `GOOGLE_CLIENT_ID`: Google sign-in for reviews.

Website project environment variables:
- `API_URL`: the API project's address, e.g. `https://vivah-studio-api.vercel.app`.

## Settings (`server/.env`, see `server/.env.example`)

- `MONGODB_URI`: set this to use MongoDB. Leave it empty to use the JSON file.
- `ADMIN_KEY`: when set, the media manager asks for this key before it will save anything.
- `GOOGLE_CLIENT_ID`: Google sign-in for the review form. Only people signed in with a Google account can send a review (one per account); the rest of the site needs no sign-in. Without it, the form says reviews open soon. To get one: Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID → *Web application*, and add your site's address (e.g. `http://localhost:3000` and your real domain) under **Authorized JavaScript origins**.
- `PORT` (default 4000) and `MAX_UPLOAD_MB` (default 500).
- On the client side, `API_URL` tells Next where the API is (default `http://localhost:4000`).

## API

**Public (used by the website)**

- `GET /api/site`: hero items, gallery items and the reviews shown on the website.
- `GET /api/calendar`: the calendar, plus which dates have a request waiting.
- `POST /api/reviews`: a customer's review. Needs `accessToken` from the Google sign-in window; the server asks Google whose it is and that it was made for this site and keeps the email private.
- `POST /api/requests`: a visitor's booking request (name, phone, celebration, note).
- `GET /api/events`: live updates (Server-Sent Events).

**Media manager, under `/api/admin`**

- `GET /state`: library, featured slots and storage use.
- Library: `POST /media` (upload), `PATCH /media/:id`, `DELETE /media/:id`, `PUT /media-order`.
- Featured slots: `PUT /featured`.
- Bookings: `GET /bookings`, `PUT /calendar`, `PATCH /requests/:id`, `DELETE /requests/:id`.
- Reviews: `GET /reviews`, `PUT /reviews` (the whole list, in order).
- `POST /reset`: back to the samples.
