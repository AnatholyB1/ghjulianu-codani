import { createClient } from '@supabase/supabase-js';
import { connection } from 'next/server';
import HomeClient from './HomeClient';
import { fetchHomeData, resolveHomeData } from '@/lib/siteSettings';

// The images and the cube composition are edited in the admin (anon, public data, no cookies): ISR, one read per hour
// at most. The admin save also calls revalidatePath('/'), so a cached copy never outlives a change. A read that fails
// at build or at revalidation yields the static defaults (fetchHomeData never throws) and the next window retries.
export const revalidate = 3600;

/** Server Component (D-10): the hero URL is in the first HTML (LCP). Any read failure falls back to the static files. */
export default async function HomePage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const data =
    url && key
      ? await fetchHomeData(createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }))
      : resolveHomeData(null, null, false);
  // A degraded read must not be frozen into the cache for an hour: opt this render out of the static cache so the
  // next request retries (at revalidation the previous good page keeps being served).
  if (!data.ok) await connection();
  return <HomeClient images={data.images} layout={data.settings.collage_layout} />;
}
