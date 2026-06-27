# Marquee — Mediasoup Watch Party

Create a room, add a video, and watch it in sync with everyone in the room.
Video is relayed server-side via a GStreamer pipeline into Mediasoup and
distributed to all participants over WebRTC.

## Prerequisites

- Node.js (v18+)
- MongoDB (Atlas or local)
- ffmpeg (used to transcode uploads to VP8/Opus WebM when `LIVE_TRANSCODE` is off)
- Python 3 with GStreamer bindings (`python3-gst-1.0` on Debian/Ubuntu)
- GStreamer installed with good/bad/ugly plugins

## Backend Setup

1. `cd backend && npm install`
2. Create `backend/.env` (see variables below).
3. Start the server: `npm run dev`

### Environment variables (`backend/.env`)

| Variable          | Required | Description                                                        |
| ----------------- | -------- | ------------------------------------------------------------------ |
| `PORT`            | no       | API/socket port (default `4000`).                                  |
| `MONGO_URI`       | yes      | MongoDB connection string.                                         |
| `JWT_SECRET`      | yes      | Secret used to sign auth cookies. Use a long random value.         |
| `FRONTEND_URL`    | yes      | Comma-separated allowlist of frontend origins for CORS + cookies.  |
| `LISTEN_IP`       | yes      | IP Mediasoup binds to (e.g. your LAN IP).                          |
| `ANNOUNCED_IP`    | no       | Public/LAN IP announced to WebRTC clients.                         |
| `LIVE_TRANSCODE`  | no       | `1` to transcode live with GStreamer; otherwise ffmpeg pre-encode. |
| `MAX_UPLOAD_BYTES`| no       | Max upload size in bytes (default 2 GiB).                          |
| `NODE_ENV`        | no       | Set to `production` to enable `Secure`/`SameSite=None` cookies.    |

## Frontend Setup

1. `cd frontend && npm install`
2. Set `frontend/.env.local` → `NEXT_PUBLIC_API_URL=http://<backend-host>:4000`
3. `npm run dev` and open `http://localhost:3000` (use the same host as the API
   origin so the auth cookie is sent — e.g. both on `localhost` or both on the LAN IP).

## Features

- **Accounts**: Lightweight username + password auth; JWT stored in an HttpOnly cookie.
- **Rooms**: Create named rooms, see your rooms with live status and who's watching.
- **Live presence**: Real participant list, counts, and avatars via Socket.IO.
- **Host controls**: Only the room host can play/pause/seek/loop and start media.
- **Resumable uploads**: TUS protocol with auth, size, and file-type validation.
- **Efficient streaming**: GStreamer relays media into a Mediasoup PlainTransport
  via RTP; Mediasoup fans out the tracks to all WebRTC consumers.
- **Chat & reactions**: Real-time room chat and floating emoji reactions.
