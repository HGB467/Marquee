# Mediasoup Watch Party

A web application that allows users to create rooms, upload video using tus protocol, and stream the video to all participants in the room via WebRTC using Mediasoup and GStreamer.

## Prerequisites

- Node.js (v18+)
- Python 3 with GStreamer bindings (`python3-gst-1.0` on Debian/Ubuntu)
- GStreamer installed with good/bad/ugly plugins

## Backend Setup

1. Open a terminal and navigate to the `backend` directory.
2. Run `npm install` to ensure all dependencies are installed.
3. Start the server:
   ```bash
   npx ts-node src/server.ts
   ```

## Frontend Setup

1. Open a new terminal and navigate to the `frontend` directory.
2. Run `npm install` to ensure dependencies are installed.
3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
4. Open your browser to `http://localhost:3000`.

## Features
- **Room Creation**: Users can create or join unique rooms.
- **Resumable Uploads**: Uses TUS protocol to ensure video uploads can be paused/resumed and handle network disconnects.
- **Efficient Streaming**: Instead of decoding the video server-side, a GStreamer Python pipeline is spawned to demux the MP4 and relay the H264 packets directly into a Mediasoup PlainTransport via RTP.
- **WebRTC Distribution**: Mediasoup efficiently routes the video track to all connected WebRTC consumers (participants) with minimal latency.
