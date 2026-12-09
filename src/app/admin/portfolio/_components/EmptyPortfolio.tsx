'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';
import ImportDialog from './ImportDialog';
import { useShell } from './PortfolioShell';

/** 01-hub-empty: EVENTS exists but nothing is imported yet. */
export default function EmptyPortfolio({ defaultName }: { defaultName: string }) {
  const [open, setOpen] = useState(false);
  const { toast } = useShell();
  return (
    <div className="empty" style={{ marginTop: 'var(--s4)' }}>
      <h2 className="h2">Le portfolio est vide</h2>
      <p>{defaultName} existe déjà. Importez vos premières photos dans la bibliothèque, elles seront rangées dans {defaultName}, puis créez d’autres catégories si besoin.</p>
      <button className="btn" type="button" onClick={() => setOpen(true)}><Upload className="i" aria-hidden="true" /> Importer des photos</button>
      {open && (
        <ImportDialog categoryName={defaultName} onClose={() => setOpen(false)} onComplete={() => toast({ text: 'Import terminé.' })} />
      )}
    </div>
  );
}
