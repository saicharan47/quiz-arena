import { useState } from 'react';
import { useQuizManager, type QuizQuestion } from '@/hooks/usePhase23';
import { usePhase2PosterMap, useTeamsForRoom } from '@/hooks/usePhase23';

interface Props {
  roomId: string | undefined;
}

const BLANK = (id: number): QuizQuestion => ({
  id,
  question: '',
  options: ['', '', '', ''],
  correctAnswer: '',
});

export default function QuizManager({ roomId }: Props) {
  const { questions, loading, saveQuestion, deleteQuestion } = useQuizManager(roomId);
  const posterMap = usePhase2PosterMap(roomId);
  const teams = useTeamsForRoom(roomId);
  const [draft, setDraft] = useState<QuizQuestion | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  function startNew() {
    const nextId = questions.length > 0 ? Math.max(...questions.map(q => q.id)) + 1 : 1;
    setDraft(BLANK(nextId));
  }

  function startEdit(q: QuizQuestion) {
    setDraft({ ...q, options: [...q.options] });
  }

  async function save() {
    if (!draft) return;
    if (!draft.question.trim()) return alert('Question text required');
    if (draft.options.some(o => !o.trim())) return alert('All 4 options required');
    if (!draft.correctAnswer || !draft.options.includes(draft.correctAnswer)) {
      return alert('Pick which option is the correct answer');
    }
    setSavingId(draft.id);
    try {
      await saveQuestion(draft);
      setDraft(null);
    } finally {
      setSavingId(null);
    }
  }

  if (!roomId) {
    return (
      <div style={{ padding: 24, color: 'hsl(var(--fg3))' }}>
        Generate a room first to manage quiz questions.
      </div>
    );
  }

  return (
    <>
      <div className="org-page-header">
        <div className="org-page-title">Quiz Manager</div>
        <span className="t-label">{questions.length} question{questions.length === 1 ? '' : 's'}</span>
      </div>

      {/* Phase 2 poster mapping (read-only) */}
      <div className="phase-panel" style={{ marginBottom: 24 }}>
        <div className="phase-panel-header">
          <span className="phase-panel-title">Phase 2 — Per-Team Poster Assignments</span>
          <span className="t-label">{Object.keys(posterMap).length} / {teams.length} assigned</span>
        </div>
        <div className="phase-panel-body">
          <p style={{ fontSize: 12, color: 'hsl(var(--fg3))', marginBottom: 16, lineHeight: 1.6 }}>
            Posters are auto-assigned from the global pool{' '}
            <code>phase2_posters_pool</code> when you advance to Phase 2.
            Add posters to that collection (each doc with field <code>posterUrl</code>).
            Assignments are stored at <code>game_rooms/{roomId}/phase2_assignments/{'{teamId}'}</code>.
          </p>
          {teams.length === 0 ? (
            <div style={{ color: 'hsl(var(--fg3))', fontSize: 13 }}>No teams joined yet.</div>
          ) : (
            <div className="org-table">
              <div className="org-table-head" style={{ gridTemplateColumns: '40px 1fr 100px 1fr' }}>
                <div className="oth-cell">#</div>
                <div className="oth-cell">Team</div>
                <div className="oth-cell">Status</div>
                <div className="oth-cell">Poster URL</div>
              </div>
              {teams.map((t, i) => {
                const url = posterMap[t.id];
                return (
                  <div key={t.id} className="org-table-row" style={{ gridTemplateColumns: '40px 1fr 100px 1fr' }}>
                    <div className="otr-rank">{i + 1}</div>
                    <div className="otr-name">{t.name}</div>
                    <div>
                      <span className={`badge ${url ? 'badge-advance' : 'badge-waiting'}`}>
                        {url ? '✓ Set' : '— Missing'}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'hsl(var(--fg3))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {url ?? <span style={{ fontFamily: 'var(--font-mono)' }}>{t.id}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quiz questions */}
      <div className="phase-panel">
        <div className="phase-panel-header">
          <span className="phase-panel-title">Quiz Questions</span>
          <button className="btn-primary" style={{ width: 'auto' }} onClick={startNew} disabled={!!draft}>
            + Add Question
          </button>
        </div>
        <div className="phase-panel-body">
          {loading && <div style={{ color: 'hsl(var(--fg3))', fontSize: 13 }}>Loading…</div>}

          {draft && (
            <div className="qe-block" style={{ border: '1px solid hsl(var(--fg))', padding: 16, marginBottom: 16 }}>
              <div className="qe-num">Question {draft.id} {questions.find(q => q.id === draft.id) ? '(editing)' : '(new)'}</div>
              <textarea
                placeholder="Question text…"
                value={draft.question}
                onChange={e => setDraft({ ...draft, question: e.target.value })}
                style={{
                  width: '100%', marginTop: 8, padding: 12, fontSize: 14,
                  background: 'hsl(var(--surface2))', border: '1px solid hsl(var(--line))',
                  color: 'hsl(var(--fg1))', borderRadius: 4, minHeight: 60, fontFamily: 'inherit',
                }}
              />
              <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {draft.options.map((opt, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="radio"
                      name="correct"
                      checked={draft.correctAnswer === opt && !!opt}
                      onChange={() => setDraft({ ...draft, correctAnswer: opt })}
                      disabled={!opt}
                    />
                    <input
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                      value={opt}
                      onChange={e => {
                        const newOpts = [...draft.options];
                        const oldVal = newOpts[i];
                        newOpts[i] = e.target.value;
                        const newCorrect = draft.correctAnswer === oldVal ? e.target.value : draft.correctAnswer;
                        setDraft({ ...draft, options: newOpts, correctAnswer: newCorrect });
                      }}
                      style={{
                        flex: 1, padding: 8, fontSize: 13,
                        background: 'hsl(var(--surface2))', border: '1px solid hsl(var(--line))',
                        color: 'hsl(var(--fg1))', borderRadius: 4,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <button className="btn-primary" style={{ width: 'auto' }} onClick={save} disabled={savingId === draft.id}>
                  {savingId === draft.id ? 'Saving…' : 'Save'}
                </button>
                <button className="btn-ghost" onClick={() => setDraft(null)}>Cancel</button>
              </div>
            </div>
          )}

          {questions.length === 0 && !draft && !loading && (
            <div style={{ textAlign: 'center', padding: '32px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>
              No questions yet. Click "Add Question" to start.
            </div>
          )}

          {questions.map((q, i) => (
            <div key={q.id} className="qe-block">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div className="qe-num">Question {i + 1}</div>
                  <div className="qe-text">{q.question}</div>
                  <div className="qe-opts">
                    {q.options.map((o, j) => (
                      <div key={j} className={`qe-opt${o === q.correctAnswer ? ' correct' : ''}`}>
                        <div className={`qe-dot${o === q.correctAnswer ? ' correct' : ''}`} />
                        {o}
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button className="btn-ghost" onClick={() => startEdit(q)} disabled={!!draft}>Edit</button>
                  <button
                    className="btn-ghost"
                    style={{ color: 'hsl(0 70% 55%)' }}
                    onClick={() => { if (confirm(`Delete question ${i + 1}?`)) deleteQuestion(q.id); }}
                    disabled={!!draft}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
