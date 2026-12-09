'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { uploadFile } from '@/app/admin/actions';
import { compressImage, getBucketPreset } from '@/lib/compressImage';
import { useShell } from '../portfolio/_components/PortfolioShell';
import { saveHomeSettings } from './actions';
import {
  SITE_SLOTS,
  SLOT_FALLBACK,
  SLOT_LABEL,
  type CollageLayout,
  type SiteImage,
  type SiteSettings,
  type SiteSlot,
  type TransitionPreviewRow,
} from '@/lib/siteSettings';
import '@/app/home.css';
import './accueil.css';

const BUCKET = 'site-assets';
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface Draft { src: string; width: number | null; height: number | null; alt: string }
type Drafts = Record<SiteSlot, Draft>;

const COMPOSITIONS: { id: CollageLayout; name: string; desc: string }[] = [
  { id: 'a', name: 'A · Éclat',  desc: 'Rectangles inégaux qui se chevauchent, décalés en hauteur.' },
  { id: 'b', name: 'B · Faille', desc: 'Quatre parallélogrammes sur une même diagonale.' },
  { id: 'c', name: 'C · Arche',  desc: 'Formes mêlées : arche, ellipse, cercle, grand coin arrondi.' },
];

const toDrafts = (images: Record<SiteSlot, SiteImage>): Drafts => {
  const d = {} as Drafts;
  for (const s of SITE_SLOTS) d[s] = { src: images[s].src, width: images[s].width, height: images[s].height, alt: images[s].alt ?? '' };
  return d;
};

export default function AccueilEditor({
  settings,
  images,
  categories,
  readFailed,
}: {
  settings: SiteSettings;
  images: Record<SiteSlot, SiteImage>;
  categories: TransitionPreviewRow[];
  readFailed: boolean;
}) {
  const router = useRouter();
  const { toast } = useShell();
  const [initial, setInitial] = useState(() => ({ enabled: settings.category_transition_enabled, layout: settings.collage_layout, drafts: toDrafts(images) }));
  const [enabled, setEnabled] = useState(initial.enabled);
  const [layout, setLayout] = useState<CollageLayout>(initial.layout);
  const [drafts, setDrafts] = useState<Drafts>(initial.drafts);
  const [busy, setBusy] = useState<SiteSlot | null>(null);
  const [slotError, setSlotError] = useState<{ slot: SiteSlot; msg: string } | null>(null);
  const [saveError, setSaveError] = useState('');
  const [saving, startSave] = useTransition();
  const files = useRef<Partial<Record<SiteSlot, HTMLInputElement | null>>>({});

  const dirty = useMemo(
    () => enabled !== initial.enabled || layout !== initial.layout || JSON.stringify(drafts) !== JSON.stringify(initial.drafts),
    [enabled, layout, drafts, initial],
  );

  const patch = (slot: SiteSlot, p: Partial<Draft>) => setDrafts((d) => ({ ...d, [slot]: { ...d[slot], ...p } }));

  async function replace(slot: SiteSlot, file: File) {
    setSlotError(null);
    if (!TYPES.includes(file.type)) { setSlotError({ slot, msg: 'Format non pris en charge (JPEG, PNG ou WebP)' }); return; }
    setBusy(slot);
    try {
      const c = await compressImage(file, getBucketPreset(BUCKET));
      const url = await uploadFile(BUCKET, c.file);
      patch(slot, { src: url, width: c.width, height: c.height });
    } catch {
      setSlotError({ slot, msg: "Échec de l'envoi, réessayez" });
    } finally {
      setBusy(null);
    }
  }

  function save() {
    // A failed read shows defaults: saving them would overwrite the real settings.
    if (readFailed || !dirty || saving) return;
    setSaveError('');
    startSave(async () => {
      let r: Awaited<ReturnType<typeof saveHomeSettings>>;
      try {
        r = await saveHomeSettings({
          transitionEnabled: enabled,
          layout,
          images: SITE_SLOTS.map((slot) => ({ slot, ...drafts[slot] })),
        });
      } catch {
        r = { ok: false, error: 'Enregistrement impossible, réessayez' };
      }
      if (!r.ok) { setSaveError(r.error); return; }
      setInitial({ enabled, layout, drafts });
      toast({ text: 'Accueil enregistré' });
      router.refresh();
    });
  }

  const customCount = SITE_SLOTS.filter((s) => drafts[s].src !== SLOT_FALLBACK[s]).length;

  return (
    <div className="acc">
      <header className="head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="h1">Page d’accueil et transitions</h1>
        </div>
      </header>

      {readFailed && (
        <div className="callout warn" role="status">
          <AlertTriangle className="i" aria-hidden="true" />
          <p>Les réglages de l’accueil ne sont pas lisibles pour le moment (la mise à jour de la base n’est peut-être pas encore appliquée). Les valeurs par défaut sont affichées et l’enregistrement est désactivé pour ne rien écraser : rechargez la page. <span lang="en">Settings could not be read: saving is disabled so nothing is overwritten. Reload the page.</span></p>
        </div>
      )}

      {/* 1. Transition */}
      <section className="panel" aria-labelledby="acc-tr">
        <h2 className="h2" id="acc-tr">Transition entre catégories</h2>
        <p className="hint">Quand elle est active, passer d’une catégorie du portfolio à une autre joue l’effet des 3 photos (1,3 s). Les visiteurs qui ont réduit les animations sur leur appareil ne la voient jamais.</p>
        <div className="sw">
          <button
            type="button" role="switch" id="acc-sw" aria-checked={enabled} aria-labelledby="acc-swl"
            onClick={() => setEnabled((v) => !v)}
          ><span className="sr-only">{enabled ? 'Activée' : 'Désactivée'}</span></button>
          <label id="acc-swl" htmlFor="acc-sw">Transition active</label>
          <span className={enabled ? 'st' : 'st off'}>{enabled ? 'Activée' : 'Désactivée : changement instantané'}</span>
        </div>
        {categories.length === 0 ? (
          <p className="hint">Aucune catégorie pour le moment.</p>
        ) : (
          <ul className="catrows">
            {categories.map((c) => (
              <li className="catrow" key={c.id}>
                <span className="cn">
                  {c.name.toLocaleUpperCase('fr')}
                  <small>
                    {c.srcs.length === 0
                      ? 'Aucune photo : pas de transition'
                      : c.chosen === 0 ? 'Automatique' : `${c.chosen} photo${c.chosen > 1 ? 's' : ''} choisie${c.chosen > 1 ? 's' : ''}, ${3 - c.chosen} auto`}
                  </small>
                </span>
                <span className="trio" aria-hidden="true">
                  {c.srcs.map((src, i) => (
                    <span key={i} className={c.auto[i] ? 'auto' : undefined}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" loading="lazy" />
                    </span>
                  ))}
                </span>
                <Link className="btn ghost" href={`/admin/portfolio/${c.id}#transition`}>
                  Modifier<span className="sr-only"> : {c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Images */}
      <section className="panel" aria-labelledby="acc-im">
        <h2 className="h2" id="acc-im">Images de l’accueil</h2>
        <p className="hint">
          {customCount === 0
            ? 'Aucune image personnalisée : l’accueil utilise les 8 images d’origine du site. '
            : `${customCount} image${customCount > 1 ? 's' : ''} personnalisée${customCount > 1 ? 's' : ''}. `}
          Formats JPEG, PNG ou WebP, compressés automatiquement.
        </p>
        <ul className="slots">
          {SITE_SLOTS.map((slot) => {
            const d = drafts[slot];
            const custom = d.src !== SLOT_FALLBACK[slot];
            return (
              <li className="slot" key={slot}>
                <div className="pv">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.src} alt="" />
                  <span className={custom ? 'bd' : 'bd o'}>{custom ? 'Personnalisée' : 'Origine'}</span>
                </div>
                <div className="in">
                  <p className="nm">{SLOT_LABEL[slot]}</p>
                  <div className="fld">
                    <label htmlFor={`alt-${slot}`}>Texte alternatif</label>
                    <input
                      id={`alt-${slot}`} type="text" maxLength={300} value={d.alt} autoComplete="off"
                      onChange={(e) => patch(slot, { alt: e.target.value })}
                    />
                  </div>
                  <div className="acts">
                    <input
                      ref={(el) => { files.current[slot] = el; }}
                      className="sr-only" type="file" accept={TYPES.join(',')} tabIndex={-1} aria-hidden="true"
                      onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void replace(slot, f); }}
                    />
                    <button className="btn" type="button" disabled={busy !== null} aria-busy={busy === slot} onClick={() => files.current[slot]?.click()}>
                      {busy === slot ? 'Envoi…' : 'Remplacer'}<span className="sr-only"> : {SLOT_LABEL[slot]}</span>
                    </button>
                    <button className="btn sec" type="button" disabled={!custom || busy !== null} onClick={() => patch(slot, { src: SLOT_FALLBACK[slot], width: null, height: null })}>
                      Image d’origine<span className="sr-only"> : {SLOT_LABEL[slot]}</span>
                    </button>
                  </div>
                  {slotError?.slot === slot && <p className="err" role="alert">{slotError.msg}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 3. Composition */}
      <section className="panel" aria-labelledby="acc-cu">
        <fieldset className="cuf">
          <legend className="h2" id="acc-cu">Composition du cube</legend>
          <p className="hint">Les 4 photos du cube s’affichent en grand dans la composition choisie. Sur mobile, elles s’empilent en quinconce.</p>
          <div className="pick">
            {COMPOSITIONS.map((c) => (
              <label key={c.id}>
                <input type="radio" name="collage" value={c.id} checked={layout === c.id} onChange={() => setLayout(c.id)} />
                <span className="th" aria-hidden="true">
                  <span className={`cube cube-${c.id}`}>
                    {(['collage_1', 'collage_2', 'collage_3', 'collage_4'] as const).map((s, i) => (
                      <span key={s} className={`cp t${i + 1}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={drafts[s].src} alt="" />
                      </span>
                    ))}
                  </span>
                </span>
                <span className="nm"><i aria-hidden="true" />{c.name}</span>
                <small>{c.desc}</small>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {/* 4. Save bar */}
      <div className="savebar">
        <p role="status">{readFailed ? <span className="err-t">Enregistrement désactivé : réglages illisibles / Saving disabled: settings unreadable</span> : saveError ? <span className="err-t">{saveError}</span> : dirty ? 'Modifications non enregistrées' : 'Aucune modification'}</p>
        <button className="btn go" type="button" disabled={readFailed || !dirty || saving || busy !== null} aria-busy={saving} onClick={save}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </div>
  );
}
