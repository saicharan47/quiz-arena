import { useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, updateDoc, getDoc, setDoc, limit } from 'firebase/firestore';

interface ParticipantLoginProps {
  onBack: () => void;
  onLogin: (info: { roomId: string; teamId: string; teamName: string; email: string }) => void;
}

export default function ParticipantLogin({ onBack, onLogin }: ParticipantLoginProps) {
  const [email, setEmail] = useState('');
  const [teamName, setTeamName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function login() {
    setErr('');
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedTeamName = teamName.trim();
    const trimmedCode = roomCode.trim().toUpperCase();

    if (!trimmedEmail || !trimmedTeamName || !trimmedCode) {
      setErr('Please fill in all fields'); return;
    }
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(trimmedEmail)) { setErr('Invalid email format'); return; }

    setLoading(true);
    try {
      // 1. Fetch all allowed_users and find exact match on email AND teamName
      const allowedSnap = await getDocs(collection(db, 'allowed_users'));
      const matchDoc = allowedSnap.docs.find(d => {
        const data = d.data() as { teamName?: string; email?: string };
        return (
          (data.teamName || '').trim() === trimmedTeamName &&
          (data.email || '').trim().toLowerCase() === trimmedEmail
        );
      });

      if (!matchDoc) {
        setErr('Invalid email or team name'); setLoading(false); return;
      }

      const teamId = matchDoc.id;
      const data = matchDoc.data() as { teamName: string; email: string; joined: boolean };

      // 2. Validate room
      const roomQ = query(
        collection(db, 'game_rooms'),
        where('room_code', '==', trimmedCode),
        where('status', '==', 'active'),
        limit(1)
      );
      const roomSnap = await getDocs(roomQ);
      if (roomSnap.empty) { setErr('Invalid or inactive room'); setLoading(false); return; }
      const roomId = roomSnap.docs[0].id;

      // 3. Ensure a game_teams doc exists (idempotent)
      const teamDocRef = doc(db, 'game_teams', teamId);
      const teamDocSnap = await getDoc(teamDocRef);
      if (!teamDocSnap.exists()) {
        const posterId = Math.floor(Math.random() * 10) + 1;
        await setDoc(teamDocRef, {
          room_id: roomId,
          team_name: data.teamName,
          poster_id: posterId,
          kw_pts: 0,
          quiz_pts: 0,
          keywords: [],
          quiz_answers: {},
          joined_at: new Date().toISOString(),
        });
      } else if (teamDocSnap.data().room_id !== roomId) {
        await updateDoc(teamDocRef, { room_id: roomId });
      }

      // 4. Mark joined = true
      await updateDoc(doc(db, 'allowed_users', teamId), { joined: true });

      // 5. Save session (write both keys for compatibility; spec uses participantSession)
      const session = { teamId, teamName: data.teamName, email: trimmedEmail, roomId, role: 'participant' };
      const serialized = JSON.stringify(session);
      localStorage.setItem('participantSession', serialized);
      localStorage.setItem('participant_session', serialized);

      setLoading(false);
      onLogin({ roomId, teamId, teamName: data.teamName, email: trimmedEmail });
    } catch (e: any) {
      console.error('Login error:', e);
      setErr('Login failed. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="login-page fade-in">
      <div className="login-left">
        <button className="btn-text" onClick={onBack}>← Back</button>
        <div>
          <div className="login-title">Enter<br /><em>the arena.</em></div>
          <div style={{ height: 24 }} />
          <p className="login-subtitle">Enter your email, team name, and the room code shared by your organizer to join.</p>
        </div>
        <div>
          <p className="t-label" style={{ marginBottom: 12 }}>How to join</p>
          <div style={{ fontSize: 12, color: 'hsl(var(--fg3))', lineHeight: 1.8 }}>
            1. Enter your team name<br />
            2. Enter your registered email<br />
            3. Enter the room code from the organizer
          </div>
        </div>
      </div>
      <div className="login-right">
        <div style={{ maxWidth: 400, width: '100%' }}>
          <p className="t-label" style={{ marginBottom: 40 }}>Participant access</p>
          <div className="form-field">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && login()}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Team Name</label>
            <input
              className="form-input"
              placeholder="e.g. Phoenix"
              value={teamName}
              onChange={e => setTeamName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && login()}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Room Code</label>
            <input
              className="form-input"
              placeholder="e.g. ABC123"
              value={roomCode}
              onChange={e => setRoomCode(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && login()}
              style={{ fontFamily: 'var(--font-mono)', letterSpacing: '0.15em', fontSize: 18, textAlign: 'center' }}
            />
          </div>
          {err && <div className="form-error">{err}</div>}
          <button className="btn-primary" onClick={login} disabled={loading}>
            {loading ? 'Joining...' : 'Enter Room →'}
          </button>
        </div>
      </div>
    </div>
  );
}
