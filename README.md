# Wamdah

Wamdah is an AI-powered video automation platform that generates short-form videos from a topic, a custom script, or a URL, with no manual editing required. It handles script generation, voiceover synthesis, visuals, captions, and final rendering as a single automated pipeline.

---

## Video Types

Wamdah supports two main ways to generate a video:

### 1. AI Avatar Video
A talking avatar delivers the script on screen.

- The script is converted to a video through **HeyGen**, using a selected avatar and voice.
- The avatar clip is generated on a green screen background, then the chroma-key background is removed with **FFmpeg**, isolating the avatar.
- The isolated avatar is composited over the video's background layer and animated captions during rendering.

### 2. Topic Video (No Avatar)
A visual, caption-driven video without a talking avatar.

- The platform pulls relevant images for the script's topic from **Unsplash**.
- These images are used as the background layer, transitioning across the length of the video.
- Voiceover and animated, word-by-word captions play over the images.

Both video types share the same voiceover, transcription, captioning, and rendering pipeline underneath.

---

## Pipeline Overview

1. **Script generation**
   A script is generated from a topic prompt using **Google Gemini**, or provided directly by the user as a custom script.

2. **Voiceover synthesis**
   The script is converted to speech using **Eleven Labs**.

3. **Avatar generation (avatar videos only)**
   The script and voice are sent to **HeyGen** to generate an avatar video on a green screen background, which is then processed with **FFmpeg** to remove the background.

4. **Image sourcing (topic videos only)**
   Relevant images for the script's topic are retrieved from **Unsplash** to use as the visual background.

5. **Transcription for captions**
   The voiceover audio is transcribed with a self-hosted **Whisper Large v3** model, served through a dedicated **FastAPI** service, producing word-level timestamps.

6. **Rendering**
   **Remotion** composites the background (avatar or topic images), voiceover audio, and animated word-by-word captions into the final video.

7. **Delivery**
   The finished video is uploaded to cloud storage and can be published directly to **YouTube**.

Each video generation request is processed through an asynchronous render queue, so multiple jobs can be submitted without blocking, and job status can be polled until the video is ready.

---

## Tech Stack

- **Backend:** Node.js, TypeScript, Express
- **Database:** MongoDB (Mongoose)
- **Rendering:** Remotion
- **Script Generation:** Google Gemini
- **Voiceover:** Eleven Labs
- **Avatar Generation:** HeyGen
- **Background Removal:** FFmpeg
- **Image Sourcing:** Unsplash
- **Transcription:** Self-hosted Whisper Large v3, served via FastAPI
- **Video Delivery:** YouTube upload integration

---

## Data Model

Core entities tracked through the pipeline:

- **Script** — generated or custom script content
- **Voice** — voiceover metadata and generated audio reference
- **AiAvatar** — available avatar options for avatar-based videos
- **Video** — final video record, including source, duration, and thumbnail
- **CreditTransaction** — usage/credit tracking per user

---

## Notes

Earlier iterations of the pipeline used Fish Audio for voiceover and Deepgram for transcription. Both were replaced: Eleven Labs for voiceover quality and language support, and a self-hosted Whisper Large v3 model for transcription to avoid external API dependency and reduce latency.
