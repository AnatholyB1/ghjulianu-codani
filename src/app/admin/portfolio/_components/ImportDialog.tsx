'use client';

import AddPortfolioPhotoForm from '../../_components/AddPortfolioPhotoForm';
import Dialog from './Dialog';

interface Props {
  /** Category receiving the photos; undefined = EVENTS (server default). */
  categoryId?:   string;
  categoryName:  string;
  onClose:       () => void;
  onComplete:    () => void;
}

/** "Importer" panel: the existing multi-upload, photos land first in `categoryId` (D-10). */
export default function ImportDialog({ categoryId, categoryName, onClose, onComplete }: Props) {
  return (
    <Dialog
      open onClose={onClose} titleId="imp-t" maxWidth={640}
      title={`Importer dans ${categoryName}`}
      hint="Les nouvelles photos sont placées en tête de la catégorie. Les photos trop lourdes sont réduites avant l’envoi."
    >
      <div className="import-box">
        <AddPortfolioPhotoForm categoryId={categoryId} onComplete={onComplete} />
      </div>
      <div className="btns">
        <button className="btn ghost" type="button" onClick={onClose}>Fermer</button>
      </div>
    </Dialog>
  );
}
