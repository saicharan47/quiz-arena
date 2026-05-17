import { useState, useRef } from 'react';
import { db, storage } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

interface Props {
  roomId: string | undefined;
}

export default function BlackoutPosterManager({ roomId }: Props) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Load existing blackout poster URL
  useState(() => {
    if (!roomId) return;
    getDoc(doc(db, 'game_rooms', roomId)).then((snap) => {
      if (snap.exists() && snap.data().blackout_poster_url) setImageUrl(snap.data().blackout_poster_url);
    });
  });

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !roomId) return;
    setUploading(true);
    const ext = file.name.split('.').pop();
    const path = `blackout/${roomId}_${Date.now()}.${ext}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file);
    const url = await getDownloadURL(storageRef);
    setImageUrl(url);
    await updateDoc(doc(db, 'game_rooms', roomId), { blackout_poster_url: url });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    setUploading(false);
  }

  async function handleRemove() {
    if (!roomId) return;
    setImageUrl(null);
    await updateDoc(doc(db, 'game_rooms', roomId), { blackout_poster_url: null });
  }

  if (!roomId) {
    return <div style={{ textAlign: 'center', padding: '40px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>Create a room first to manage the blackout poster</div>;
  }

  return (
    <>
      <div className="org-page-header">
        <div className="org-page-title">Blackout Poster</div>
        <span className="t-label">Phase 2</span>
      </div>
      <div className="phase-panel" style={{ marginBottom: 24 }}>
        <div className="phase-panel-header">
          <span className="phase-panel-title">Poster for Phase 2 — Blackout</span>
          <span className="t-label">{imageUrl ? 'UPLOADED' : 'NOT SET'}</span>
        </div>
        <div className="phase-panel-body">
          <p style={{ fontSize: 13, color: 'hsl(var(--fg3))', marginBottom: 16, lineHeight: 1.7 }}>
            Upload a single poster that all teams will see for <strong style={{ color: 'hsl(var(--fg2))' }}>60 seconds</strong> during Phase 2.
            After 60 seconds, the poster is hidden and the quiz begins immediately based on what they observed.
          </p>
          {imageUrl ? (
            <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <img src={imageUrl} alt="Blackout poster" style={{ maxWidth: 400, maxHeight: 300, objectFit: 'contain', border: '1px solid hsl(var(--line))' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
                <button className="btn-ghost" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {uploading ? 'Uploading...' : '↻ Replace Image'}
                </button>
                <button className="btn-ghost" onClick={handleRemove} style={{ color: 'hsl(0 70% 55%)' }}>
                  ✕ Remove
                </button>
                {saved && <span style={{ fontSize: 11, color: 'hsl(140 60% 45%)' }}>✓ Saved</span>}
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
              <button className="btn-primary" style={{ width: 'auto' }} onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? 'Uploading...' : '+ Upload Blackout Poster'}
              </button>
            </div>
          )}
        </div>
      </div>
      <div style={{ padding: 16, border: '1px solid hsl(var(--line))', fontSize: 12, color: 'hsl(var(--fg3))', lineHeight: 1.7 }}>
        <strong style={{ color: 'hsl(var(--fg2))' }}>Phase 2 Rules:</strong><br />
        • All teams see the <strong style={{ color: 'hsl(var(--fg2))' }}>same poster</strong> simultaneously<br />
        • Displayed for exactly <strong style={{ color: 'hsl(var(--fg2))' }}>60 seconds</strong> — no notes, no screenshots<br />
        • After 60 seconds, the poster is hidden and the quiz begins immediately<br />
        • Quiz questions are based on details from this poster
      </div>
    </>
  );
}
