import { useState, useEffect } from 'react';
import CustomCursor from './components/CustomCursor';
import AmbientBackground from './components/AmbientBackground';
import Landing from './components/Landing';
import ParticipantLogin from './components/ParticipantLogin';
import OrganizerLogin from './components/OrganizerLogin';
import ParticipantApp from './components/ParticipantApp';
import OrganizerDashboard from './components/OrganizerDashboard';
import LeaderboardView from './components/LeaderboardView';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

interface JoinInfo {
  roomId: string;
  teamId: string;
  teamName?: string;
  email?: string;
}

const SESSION_KEY = 'participant_session';
const SESSION_KEY_ALT = 'participantSession';
const ORG_SESSION_KEY = 'organizerSession';

function clearParticipantSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY_ALT);
}

function App() {
  const [view, setView] = useState('landing');
  const [joinInfo, setJoinInfo] = useState<JoinInfo | null>(null);
  const [bootChecked, setBootChecked] = useState(false);

  // Restore session from localStorage on app load (organizer takes precedence)
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const org = localStorage.getItem(ORG_SESSION_KEY);
      if (org) {
        try {
          const s = JSON.parse(org);
          if (s?.isLoggedIn) {
            console.log('[boot] organizer session restored');
            if (!cancelled) { setView('organizer'); setBootChecked(true); }
            return;
          }
        } catch {
          localStorage.removeItem(ORG_SESSION_KEY);
        }
      }

      const raw = localStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY_ALT);
      console.log('[boot] participant raw session:', raw);
      if (!raw) { if (!cancelled) setBootChecked(true); return; }

      let s: JoinInfo | null = null;
      try { s = JSON.parse(raw) as JoinInfo; } catch { clearParticipantSession(); }
      if (!s || !s.teamId || !s.roomId) {
        console.warn('[boot] session missing teamId/roomId, clearing', s);
        clearParticipantSession();
        if (!cancelled) setBootChecked(true);
        return;
      }

      // Validate room — but on ANY error keep the session and restore optimistically
      try {
        const roomSnap = await getDoc(doc(db, 'game_rooms', s.roomId));
        const data = roomSnap.exists() ? (roomSnap.data() as any) : null;
        console.log('[boot] room lookup', { id: s.roomId, exists: roomSnap.exists(), status: data?.status });
        if (roomSnap.exists() && data?.status && data.status !== 'active') {
          console.warn('[boot] room not active, clearing session');
          clearParticipantSession();
          if (!cancelled) setBootChecked(true);
          return;
        }
        // Restore (room exists & active, OR we couldn't determine — be lenient)
        if (!cancelled) {
          console.log('[boot] restoring participant', s);
          setJoinInfo(s);
          setView('participant');
          setBootChecked(true);
        }
      } catch (e) {
        console.warn('[boot] room lookup failed, restoring optimistically', e);
        if (!cancelled) {
          setJoinInfo(s);
          setView('participant');
          setBootChecked(true);
        }
      }
    };

    boot();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user && view === 'organizer') {
        localStorage.removeItem(ORG_SESSION_KEY);
        setView('landing');
      }
    });
    return unsub;
  }, [view]);

  useEffect(() => {
    if (view !== 'participant' || !joinInfo?.teamId || !joinInfo?.roomId) return;
    const serialized = JSON.stringify({
      teamId: joinInfo.teamId,
      teamName: joinInfo.teamName,
      email: joinInfo.email,
      roomId: joinInfo.roomId,
      role: 'participant',
    });
    localStorage.setItem(SESSION_KEY, serialized);
    localStorage.setItem(SESSION_KEY_ALT, serialized);
  }, [view, joinInfo]);

  const handleOrganizerLogout = async () => {
    await signOut(auth);
    localStorage.removeItem(ORG_SESSION_KEY);
    setView('landing');
  };

  const handleParticipantLogout = async () => {
    if (joinInfo?.teamId) {
      try {
        await updateDoc(doc(db, 'allowed_users', joinInfo.teamId), { joined: false });
      } catch (e) {
        console.warn('Could not reset joined flag', e);
      }
    }
    clearParticipantSession();
    setJoinInfo(null);
    setView('landing');
  };

  if (!bootChecked) return null;

  return (
    <>
      <CustomCursor />
      <AmbientBackground />
      <div style={{ position: 'relative', zIndex: 2, minHeight: '100vh' }}>
        {view === 'landing' && (
          <Landing onSelect={v => setView(v === 'participant' ? 'p-login' : v === 'organizer' ? 'o-login' : 'leaderboard')} />
        )}
        {view === 'p-login' && (
          <ParticipantLogin
            onBack={() => setView('landing')}
            onLogin={(info) => {
              setJoinInfo(info);
              setView('participant');
            }}
          />
        )}
        {view === 'o-login' && (
          <OrganizerLogin onBack={() => setView('landing')} onLogin={() => setView('organizer')} />
        )}
        {view === 'participant' && joinInfo && (
          <ParticipantApp roomId={joinInfo.roomId} teamId={joinInfo.teamId} onLogout={handleParticipantLogout} />
        )}
        {view === 'organizer' && (
          <OrganizerDashboard onLogout={handleOrganizerLogout} />
        )}
        {view === 'leaderboard' && (
          <LeaderboardView onBack={() => setView('landing')} />
        )}
      </div>
    </>
  );
}

export default App;
