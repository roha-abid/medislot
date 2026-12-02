import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';

function Box({ code, title, text }) {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center">
      <p className="text-6xl font-extrabold text-brand-600">{code}</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-1 text-slate-600">{text}</p>
      <Link to={user ? homeFor(user.role) : '/login'} className="btn-primary mt-6">Go to my dashboard</Link>
    </div>
  );
}
export const Forbidden = () => <Box code="403" title="Access denied" text="You do not have permission to open this page." />;
export const NotFound = () => <Box code="404" title="Page not found" text="The page you are looking for does not exist." />;
