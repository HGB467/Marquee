# Marquee

Marquee is a self-hosted watch party application for synchronized video playback. Users create rooms and upload videos. They invite others and watch together with shared playback controls chat presence and reactions.

Marquee is built for low latency playback and accepts a wide range of video formats through ffmpeg and GStreamer.

The project uses a Next.js frontend with an Express and Socket.IO backend. Mediasoup handles WebRTC distribution. TUS handles resumable uploads. GStreamer runs the playback media pipeline.

## Features

- Create and manage watch rooms.
- Upload video files with resumable uploads.
- Start pause seek loop and stop playback as the host.
- Show the currently playing video in the room media list.
- Stream video and audio to participants over WebRTC.
- Display live participant presence.
- Send room chat messages and reactions.
- Support local and network watch parties.

## Requirements

- Node.js 18 or newer with npm.
- A local or hosted MongoDB database.
- Python 3.
- GStreamer 1.0 with Python bindings and the standard plugin sets.
- ffmpeg is required when `LIVE_TRANSCODE=0` is used.

Example Debian or Ubuntu media packages:

```bash
sudo apt install python3-gi python3-gst-1.0 \
  gstreamer1.0-tools gstreamer1.0-plugins-base \
  gstreamer1.0-plugins-good gstreamer1.0-plugins-bad \
  gstreamer1.0-plugins-ugly ffmpeg
```

## Backend Environment

Create `backend/.env` from `backend/.env.example`.

```env
PORT=4000
FRONTEND_URL=http://localhost:3000
LISTEN_IP=0.0.0.0
ANNOUNCED_IP=192.168.1.5
LIVE_TRANSCODE=0
MAX_UPLOAD_BYTES=2147483648
MONGO_URI=mongodb://localhost:27017/watchparty
JWT_SECRET=change-me-to-a-long-random-string
NODE_ENV=development
```

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Backend port. Defaults to `4000`. |
| `FRONTEND_URL` | No | Frontend origin allowed to call the backend. Use the address shown in the browser such as `http://localhost:3000`. It does not control the WebRTC media IP. |
| `LISTEN_IP` | Recommended | IP address Mediasoup binds to. Use `0.0.0.0` so the backend can accept local and network connections. |
| `ANNOUNCED_IP` | Recommended | IPv4 address of the machine running the backend. WebRTC clients use this address to receive media. |
| `LIVE_TRANSCODE` | No | Selects the transcode mode. See below. |
| `MAX_UPLOAD_BYTES` | No | Upload limit in bytes. Defaults to 2 GiB. |
| `MONGO_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Secret used for signed sessions. Use a long random value. |
| `NODE_ENV` | No | Use `development` locally and `production` for deployment. |
| `DEBUG_MEDIA` | No | Set to `1` only when debugging GStreamer output. |

## Frontend Environment

Create `frontend/.env.local` only if you need to override the backend URL.

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_API_PORT=4000
```

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | No | Fixed backend origin. When unset the frontend uses the current browser hostname with the backend port. |
| `NEXT_PUBLIC_API_PORT` | No | Backend port used by auto-detection. Defaults to `4000`. |

## Transcode Modes

`LIVE_TRANSCODE` controls when video conversion happens.

### `LIVE_TRANSCODE=0`

Uploads are converted after upload with ffmpeg into VP8 video and Opus audio in a WebM container. Playback then uses `backend/scripts/gst-producer.py`.

Use this mode when you want more predictable playback and lower CPU usage during viewing. The tradeoff is that uploaded videos are not ready until processing finishes.

### `LIVE_TRANSCODE=1`

Uploads are stored as-is and marked ready immediately. Playback uses `backend/scripts/gst-live-producer.py`. This script decodes and transcodes during playback.

Use this mode for faster testing or quicker upload readiness. The tradeoff is higher CPU usage during playback and stronger dependence on installed GStreamer decoder plugins.

## Installation

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd frontend
npm install
```

## Running Locally

Start MongoDB first if you are using a local database.

Start the backend:

```bash
cd backend
npm run dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

Open:

```text
http://localhost:3000
```

## Media IP Setup

Set `ANNOUNCED_IP` to the IPv4 address of the machine running the backend. Keep `LISTEN_IP=0.0.0.0`.

```env
FRONTEND_URL=http://localhost:3000
LISTEN_IP=0.0.0.0
ANNOUNCED_IP=192.168.1.5
```

## Usage

1. Open the frontend.
2. Sign in with a display name and password.
3. Create a room.
4. Share the room URL with participants.
5. Open the Media tab.
6. Upload a video.
7. Wait for the video to become ready.
8. Press Play as the host.
9. Use the player controls to pause seek loop or stop playback.

Only the room host can control playback.
