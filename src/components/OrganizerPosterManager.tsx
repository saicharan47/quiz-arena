import { useState, useRef } from 'react';
import { useOrganizerPosters, type DbPoster } from '@/hooks/usePosterChallenge';

interface Props {
  roomId: string | undefined;
}

export default function OrganizerPosterManager({ roomId }: Props) {
  const { posters, loading, addPoster, updatePoster, deletePoster, uploadImage } = useOrganizerPosters(roomId);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [keywords, setKeywords] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const url = await uploadImage(file);
    if (url) setImageUrl(url);
    setUploading(false);
  }

  async function handleSubmit() {
    if (!name.trim()) return;
    const kws = keywords.split(',').map(k => k.trim()).filter(Boolean);
    if (kws.length === 0) return;

    if (editingId) {
      await updatePoster(editingId, { name: name.trim(), image_url: imageUrl, correct_keywords: kws });
      setEditingId(null);
    } else {
      await addPoster(name.trim(), imageUrl, kws);
    }
    resetForm();
  }

  function resetForm() {
    setName('');
    setKeywords('');
    setImageUrl(null);
    setShowForm(false);
    setEditingId(null);
  }

  function startEdit(p: DbPoster) {
    setEditingId(p.id);
    setName(p.name);
    setKeywords(p.correct_keywords.join(', '));
    setImageUrl(p.image_url);
    setShowForm(true);
  }

  if (!roomId) {
    return <div style={{ textAlign: 'center', padding: '40px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>Create a room first to manage posters</div>;
  }

  return (
    <>
      <div className="org-page-header">
        <div className="org-page-title">Poster Manager</div>
        <span className="t-label">{posters.length} poster{posters.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Add/Edit Form */}
      {showForm ? (
        <div className="phase-panel" style={{ marginBottom: 24 }}>
          <div className="phase-panel-header">
            <span className="phase-panel-title">{editingId ? 'Edit Poster' : 'Add New Poster'}</span>
          </div>
          <div className="phase-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ fontSize: 11, letterSpacing: '0.1em', color: 'hsl(var(--fg3))', display: 'block', marginBottom: 6 }}>POSTER NAME</label>
              <input
                className="login-input"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Poster A"
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, letterSpacing: '0.1em', color: 'hsl(var(--fg3))', display: 'block', marginBottom: 6 }}>POSTER IMAGE</label>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                {imageUrl && (
                  <img src={imageUrl} alt="Poster preview" style={{ width: 80, height: 60, objectFit: 'cover', border: '1px solid hsl(var(--line))' }} />
                )}
                <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
                <button className="btn-ghost" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {uploading ? 'Uploading...' : imageUrl ? 'Change Image' : '+ Upload Image'}
                </button>
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, letterSpacing: '0.1em', color: 'hsl(var(--fg3))', display: 'block', marginBottom: 6 }}>CORRECT KEYWORDS (comma-separated)</label>
              <textarea
                className="login-input"
                value={keywords}
                onChange={e => setKeywords(e.target.value)}
                placeholder="e.g. abstract, futuristic, geometric, neon, minimal, gradient"
                rows={3}
                style={{ width: '100%', resize: 'vertical', fontFamily: 'var(--font-mono)', fontSize: 12 }}
              />
              <div style={{ fontSize: 11, color: 'hsl(var(--fg3))', marginTop: 4 }}>
                {keywords.split(',').filter(k => k.trim()).length} keywords defined
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn-primary" style={{ width: 'auto' }} onClick={handleSubmit} disabled={loading}>
                {editingId ? '✓ Save Changes' : '+ Add Poster'}
              </button>
              <button className="btn-ghost" onClick={resetForm}>Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <button className="btn-primary" style={{ width: 'auto', marginBottom: 24 }} onClick={() => setShowForm(true)}>
          + Add Poster
        </button>
      )}

      {/* Poster List */}
      {posters.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>
          No posters yet. Add posters with their correct keywords.
        </div>
      ) : (
        <div className="org-table">
          <div className="org-table-head" style={{ gridTemplateColumns: '40px 80px 1fr 1fr 80px' }}>
            {['#', 'Image', 'Name', 'Keywords', 'Actions'].map(h => <div key={h} className="oth-cell">{h}</div>)}
          </div>
          {posters.map((p, i) => (
            <div key={p.id} className="org-table-row" style={{ gridTemplateColumns: '40px 80px 1fr 1fr 80px', alignItems: 'center' }}>
              <div className="otr-rank">{i + 1}</div>
              <div>
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} style={{ width: 60, height: 40, objectFit: 'cover', border: '1px solid hsl(var(--line))' }} />
                ) : (
                  <div style={{ width: 60, height: 40, background: 'hsl(var(--line))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: 'hsl(var(--fg3))' }}>No img</div>
                )}
              </div>
              <div className="otr-name">{p.name}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {p.correct_keywords.slice(0, 5).map((k, j) => <span key={j} className="kw-pill-sm">{k}</span>)}
                {p.correct_keywords.length > 5 && <span style={{ fontSize: 11, color: 'hsl(var(--fg3))' }}>+{p.correct_keywords.length - 5}</span>}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => startEdit(p)} style={{ fontSize: 12, color: 'hsl(var(--fg2))', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>Edit</button>
                <button onClick={() => deletePoster(p.id)} style={{ fontSize: 12, color: 'hsl(0 70% 55%)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Info */}
      <div style={{ marginTop: 24, padding: 16, border: '1px solid hsl(var(--line))', fontSize: 12, color: 'hsl(var(--fg3))', lineHeight: 1.7 }}>
        <strong style={{ color: 'hsl(var(--fg2))' }}>Phase 1 Rules:</strong><br />
        • Each team sees posters in a <strong style={{ color: 'hsl(var(--fg2))' }}>randomized order</strong><br />
        • <strong style={{ color: 'hsl(var(--fg2))' }}>60 seconds</strong> per poster, <strong style={{ color: 'hsl(var(--fg2))' }}>6 keywords</strong> max per poster<br />
        • Total duration: {posters.length} posters × 60s = <strong style={{ color: 'hsl(var(--fg2))' }}>{posters.length} minutes</strong><br />
        • Scoring: (Matched / Total Keywords) × 200 = max <strong style={{ color: 'hsl(var(--fg2))' }}>200 points</strong>
      </div>
    </>
  );
}
