import { createClient } from '@supabase/supabase-js';
import HomeClient from './HomeClient';
import { fetchHomeData, resolveHomeData } from '@/lib/siteSettings';

// The images and the cube composition are edited in the admin (anon, public data, no cookies): ISR, one read per hour
// at most. The admin save also calls revalidatePath('/'), so a cached copy never outlives a change. At build a failed read
// yields the static defaults (fetchHomeData never throws); at revalidation it keeps the previous page (see below).
export const revalidate = 3600;

/** Server Component (D-10): the hero URL is in the first HTML (LCP). Any read failure falls back to the static files. */
export default async function HomePage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const data =
    url && key
      ? await fetchHomeData(createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }))
      : resolveHomeData(null, null, false);
  // A degraded read must not replace the last good page for an hour: at revalidation time, fail so Next keeps serving
  // the previous page and retries on the next request. At build time (no previous page, database possibly not
  // migrated yet) the defaults are rendered instead of failing the build.
  if (url && key && !data.ok && process.env.NEXT_PHASE !== 'phase-production-build') throw new Error('home settings unreadable');
  return <HomeClient images={data.images} layout={data.settings.collage_layout} />;
}
