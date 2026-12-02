import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services';
import { parseError } from '../services/api';
import FormInput from '../components/FormInput';
import ErrorMessage from '../components/ErrorMessage';
import { errorFor } from '../utils/format';

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', timezone: user.timezone });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [errs, setErrs] = useState({ profile: [], pw: [] });
  const [msg, setMsg] = useState({ profile: '', pw: '' });

  const saveProfile = async (e) => {
    e.preventDefault();
    setMsg((m) => ({ ...m, profile: '' }));
    try {
      const r = await authApi.updateProfile(form);
      setUser(r.data.user);
      setErrs((x) => ({ ...x, profile: [] }));
      toast.success('Profile updated');
    } catch (err) {
      const p = parseError(err);
      setMsg((m) => ({ ...m, profile: p.message }));
      setErrs((x) => ({ ...x, profile: p.errors }));
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setMsg((m) => ({ ...m, pw: '' }));
    try {
      await authApi.changePassword(pw);
      setPw({ currentPassword: '', newPassword: '' });
      setErrs((x) => ({ ...x, pw: [] }));
      toast.success('Password changed');
    } catch (err) {
      const p = parseError(err);
      setMsg((m) => ({ ...m, pw: p.message }));
      setErrs((x) => ({ ...x, pw: p.errors }));
    }
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form onSubmit={saveProfile} className="card space-y-3">
        <h1 className="page-title !mb-0">My profile</h1>
        <p className="text-sm text-slate-500">{user.email} · <span className="capitalize">{user.role}</span>{user.role === 'doctor' && (user.isVerified ? ' · Verified ✔' : ' · Awaiting verification')}</p>
        <ErrorMessage message={msg.profile} />
        <FormInput label="Name" name="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errorFor(errs.profile, 'name')} />
        <FormInput label="Phone" name="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errorFor(errs.profile, 'phone')} />
        <FormInput label="Timezone" name="timezone" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} hint="Example: Asia/Karachi. Used to build your dose times." error={errorFor(errs.profile, 'timezone')} />
        <button className="btn-primary">Save profile</button>
      </form>
      <form onSubmit={savePassword} className="card space-y-3 self-start">
        <h2 className="text-lg font-bold">Change password</h2>
        <ErrorMessage message={msg.pw} />
        <FormInput label="Current password" name="currentPassword" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} error={errorFor(errs.pw, 'currentPassword')} />
        <FormInput label="New password" name="newPassword" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} error={errorFor(errs.pw, 'newPassword')} hint="8+ characters with a letter and a number" />
        <button className="btn-primary">Change password</button>
      </form>
    </div>
  );
}
