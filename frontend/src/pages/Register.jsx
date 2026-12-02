import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError } from '../services/api';
import FormInput from '../components/FormInput';
import ErrorMessage from '../components/ErrorMessage';
import { errorFor } from '../utils/format';

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'patient', specialization: '', licenseNumber: '' });
  const [fieldErrors, setFieldErrors] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = [];
    if (form.name.trim().length < 2) errs.push({ field: 'name', message: 'Name must be at least 2 characters' });
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.push({ field: 'email', message: 'Enter a valid email' });
    if (form.password.length < 8 || !/\d/.test(form.password) || !/[A-Za-z]/.test(form.password)) errs.push({ field: 'password', message: 'Use 8+ characters with a letter and a number' });
    if (form.role === 'doctor' && !form.specialization.trim()) errs.push({ field: 'specialization', message: 'Specialization is required' });
    if (form.role === 'doctor' && !form.licenseNumber.trim()) errs.push({ field: 'licenseNumber', message: 'License number is required' });
    setFieldErrors(errs);
    if (errs.length) return;

    setBusy(true);
    setError('');
    try {
      const body = { ...form, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      if (form.role !== 'doctor') { delete body.specialization; delete body.licenseNumber; }
      const res = await register(body);
      toast.success(res.message);
      navigate(homeFor(form.role), { replace: true });
    } catch (err) {
      const p = parseError(err);
      setError(p.message);
      setFieldErrors(p.errors);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4" noValidate>
        <h1 className="text-2xl font-extrabold text-slate-900">Create your account</h1>
        <ErrorMessage message={error} />
        <FormInput label="I am a" name="role" as="select" value={form.role} onChange={set('role')}>
          <option value="patient">Patient</option>
          <option value="doctor">Doctor</option>
          <option value="caregiver">Caregiver (family member / helper)</option>
        </FormInput>
        <FormInput label="Full name" name="name" value={form.name} onChange={set('name')} error={errorFor(fieldErrors, 'name')} />
        <FormInput label="Email" name="email" type="email" value={form.email} onChange={set('email')} error={errorFor(fieldErrors, 'email')} />
        <FormInput label="Password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errorFor(fieldErrors, 'password')} hint="At least 8 characters, with a letter and a number" />
        {form.role === 'doctor' && (
          <>
            <FormInput label="Specialization" name="specialization" value={form.specialization} onChange={set('specialization')} error={errorFor(fieldErrors, 'specialization')} />
            <FormInput label="Medical license number" name="licenseNumber" value={form.licenseNumber} onChange={set('licenseNumber')} error={errorFor(fieldErrors, 'licenseNumber')} hint="An admin will verify this before you can write prescriptions." />
          </>
        )}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating account...' : 'Register'}</button>
        <p className="text-center text-sm text-slate-600">Already have an account? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link></p>
      </form>
    </div>
  );
}
