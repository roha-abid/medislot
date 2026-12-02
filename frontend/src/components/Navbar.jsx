import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

export default function Navbar({ onMenu }) {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4">
      <div className="flex items-center gap-3">
        <button className="rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden" onClick={onMenu} aria-label="Open menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
        </button>
        <Link to={homeFor(user.role)} className="flex items-center gap-2 text-lg font-extrabold text-brand-700">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-sm text-white">M</span>MediSlot
        </Link>
      </div>
      <div className="flex items-center gap-2">
        <NotificationBell />
        <Link to="/profile" className="hidden text-sm font-medium text-slate-700 hover:underline sm:block">{user.name}</Link>
        <button className="btn-secondary !py-1.5" onClick={logout}>Log out</button>
      </div>
    </header>
  );
}
