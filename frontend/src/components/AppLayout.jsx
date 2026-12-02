import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Footer from './Footer';

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar onMenu={() => setOpen(true)} />
      <div className="flex flex-1">
        <Sidebar open={open} onClose={() => setOpen(false)} />
        <main className="min-w-0 flex-1 p-4 sm:p-6"><div className="mx-auto max-w-5xl"><Outlet /></div></main>
      </div>
      <Footer />
    </div>
  );
}
