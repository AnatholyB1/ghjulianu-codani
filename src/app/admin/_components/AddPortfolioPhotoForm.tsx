'use client';

import { useRouter } from 'next/navigation';
import MultiImageUpload from './MultiImageUpload';
import { savePortfolioPhoto } from '@/app/admin/actions';

interface Props {
  /** Category the new photos go into (first position). EVENTS when omitted. */
  categoryId?: string | null;
  /** Called after the whole batch is processed (in addition to the router refresh). */
  onComplete?: () => void;
}

export default function AddPortfolioPhotoForm({ categoryId, onComplete }: Props = {}) {
  const router = useRouter();

  async function handleUpload(url: string, width: number, height: number) {
    await savePortfolioPhoto(url, width, height, categoryId ?? null);
  }

  function handleComplete() {
    router.refresh();
    onComplete?.();
  }

  return (
    <MultiImageUpload
      bucket="portfolio-photos"
      onUpload={handleUpload}
      onComplete={handleComplete}
    />
  );
}
