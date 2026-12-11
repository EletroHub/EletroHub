# WEBVAULT

Katalog web për projekte, template dhe burime zhvillimi. Frontend: React + TypeScript + Vite. Backend: Supabase. Hosting target: Netlify.

## Nisja lokale
1. Instalo Node.js LTS.
2. Kopjo `.env.example` në `.env.local` dhe plotëso vlerat e Supabase.
3. Ekzekuto `npm install` dhe `npm run dev`.

## Build
`npm run build` — publikohet dosja `dist`.

## Netlify
Build command: `npm run build`; Publish directory: `dist`. Shto `VITE_SUPABASE_URL` dhe `VITE_SUPABASE_PUBLISHABLE_KEY` si environment variables.

## Siguria
Mos vendos kurrë `service_role` ose secret key në frontend. `.env.local` nuk duhet të publikohet në Git.

## Gjendja
Version fillestar. Katalogu lexon projektet e aprovuara nga Supabase. Sinkronizimi i burimeve dhe konfigurimi i rolit admin kërkojnë funksione server-side shtesë.
