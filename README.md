# PLANNER — Social Media Management SaaS

A warm, minimalist, editorial social media management SaaS platform for digital marketing agencies, freelancers, and brand teams.

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React, jsPDF
- **Backend**: Supabase (Authentication, PostgreSQL with Row Level Security, Storage, Edge Functions)

## Quick Start

1. **Install dependencies** (requires Node.js 20+ LTS):
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project settings.
   *(If `.env` is not configured yet, PLANNER launches in Local Preview Mode with browser-persisted demonstration data and clear labels for demo analytics & unconfigured APIs.)*

3. **Apply Database Schema & Storage RLS**:
   Run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) in the Supabase SQL Editor (or via `supabase db push`).

4. **Deploy Edge Functions & Set Secrets** (for AI Content Studio & Social OAuth):
   ```bash
   supabase secrets set GEMINI_API_KEY=your_gemini_api_key
   supabase functions deploy ai-studio
   supabase functions deploy social-oauth
   ```

5. **Run Development Server**:
   ```bash
   npm run dev
   ```

6. **Production Build**:
   ```bash
   npm run build
   ```
