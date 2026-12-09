import './contacts.css';

/** Skeleton shown by Next while the server page loads (animated only while loading; frozen with reduced motion). */
export default function Loading() {
  return (
    <div className="pc-admin">
      <div className="pc-state" role="status" aria-label="Chargement des contacts">
        <div className="pc-skel" style={{ width: '60%' }} />
        <div className="pc-skel" style={{ width: '90%' }} />
        <div className="pc-skel" style={{ width: '75%' }} />
      </div>
    </div>
  );
}
