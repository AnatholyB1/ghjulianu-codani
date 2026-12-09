'use client';

import { useState } from 'react';
import { AlertCircle, Download } from 'lucide-react';

/**
 * Native GET download (href works without JS). With JS the file is fetched so a failure can be shown
 * instead of a blank error page. Disabled (aria-disabled) when there is nothing to export.
 */
export default function ExportButton({ href, disabled }: { href: string; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    if (disabled || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(href, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'contacts-pros.csv';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <a
        className="pc-btn"
        href={href}
        download
        aria-disabled={disabled ? 'true' : undefined}
        aria-busy={busy ? 'true' : undefined}
        onClick={onClick}
      >
        <Download aria-hidden="true" strokeWidth={1.5} />
        {busy ? 'Préparation du fichier…' : 'Exporter en CSV'}
      </a>
      <p className="pc-hint pc-right">{disabled ? 'Aucun contact à exporter.' : 'Respecte la recherche en cours.'}</p>
      {failed ? (
        <div className="pc-callout bad" role="alert">
          <AlertCircle aria-hidden="true" strokeWidth={1.5} />
          <p>L’export CSV a échoué. Réessayez ; si le problème continue, réduisez la recherche.</p>
        </div>
      ) : null}
    </>
  );
}
