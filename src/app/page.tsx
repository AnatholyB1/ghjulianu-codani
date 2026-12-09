import { createClient } from '@supabase/supabase-js';
import HomeClient from './HomeClient';
import { fetchHomeData, resolveHomeData } from '@/lib/siteSettings';

// The images and the cube composition are edited in the admin: read them on every request (anon, public data).
// The admin save also calls revalidatePath('/'), so a cached copy never outlives a change.
export const dynamic = 'force-dynamic';

/** Server Component (D-10): the hero URL is in the first HTML (LCP). Any read failure falls back to the static files. */
export default async function HomePage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const data =
    url && key
      ? await fetchHomeData(createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }))
      : resolveHomeData(null, null, false);
  return <HomeClient images={data.images} layout={data.settings.collage_layout} />;
}
