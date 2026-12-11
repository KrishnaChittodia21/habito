import { useLiveQuery } from 'dexie-react-hooks';
import { ChartLine, Dumbbell, House, User, UtensilsCrossed } from 'lucide-react';
import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { db } from './lib/db.ts';
import Home from './pages/Home.tsx';
import Nutrition from './pages/Nutrition.tsx';
import Workout from './pages/Workout.tsx';
import Onboarding from './pages/Onboarding.tsx';
import Profile from './pages/Profile.tsx';
import Progress from './pages/Progress.tsx';
import Review from './pages/Review.tsx';

const TABS = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/nutrition', label: 'Nutrition', Icon: UtensilsCrossed },
  { to: '/workout', label: 'Workout', Icon: Dumbbell },
  { to: '/progress', label: 'Progress', Icon: ChartLine },
  { to: '/profile', label: 'Profile', Icon: User },
];

function BottomNav() {
  return (
    <nav className="nav" aria-label="Main">
      {TABS.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} end={to === '/'}>
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function App() {
  // undefined while IndexedDB answers, null when there is no profile yet
  const profile = useLiveQuery(async () => (await db.profile.get('me')) ?? null);
  if (profile === undefined) return <div className="app" aria-busy="true" />;

  return (
    <HashRouter>
      <div className="app">
        {profile === null ? (
          <Routes>
            <Route path="/welcome" element={<Onboarding />} />
            <Route path="*" element={<Navigate to="/welcome" replace />} />
          </Routes>
        ) : (
          <>
            <Routes>
              <Route path="/" element={<Home profile={profile} />} />
              <Route path="/nutrition" element={<Nutrition profile={profile} />} />
              <Route path="/workout" element={<Workout profile={profile} />} />
              <Route path="/progress" element={<Progress profile={profile} />} />
              <Route path="/review" element={<Review profile={profile} />} />
              <Route path="/profile" element={<Profile profile={profile} />} />
              <Route path="/edit-profile" element={<Onboarding existing={profile} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <BottomNav />
          </>
        )}
      </div>
    </HashRouter>
  );
}
