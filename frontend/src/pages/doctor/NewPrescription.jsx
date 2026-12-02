import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { prescriptionApi, userApi } from '../../services';
import { parseError } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import FormInput from '../../components/FormInput';
import ErrorMessage from '../../components/ErrorMessage';
import { errorFor, todayISO } from '../../utils/format';

const blankMed = () => ({ name: '', dosage: '', unitsPerDose: 1, frequencyPerDay: 1, timesOfDay: ['08:00'], durationDays: 7, totalQuantity: 7, instructions: '' });

export default function NewPrescription() {
  const toast = useToast();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [patient, setPatient] = useState(null);
  const [searchMsg, setSearchMsg] = useState('');
  const [form, setForm] = useState({ diagnosis: '', notes: '', startDate: todayISO() });
  const [meds, setMeds] = useState([blankMed()]);
  const [errors, setErrors] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const find = async (e) => {
    e.preventDefault();
    setSearchMsg(''); setPatient(null);
    if (!/^\S+@\S+\.\S+$/.test(search)) return setSearchMsg('Enter the patient\'s full email address');
    try {
      const r = await userApi.searchPatient(search);
      if (r.data.length) setPatient(r.data[0]); else setSearchMsg('No patient found with this email. Ask them to register first.');
    } catch (err) { setSearchMsg(parseError(err).message); }
  };

  const updateMed = (i, patch) => setMeds((list) => list.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  const setFrequency = (i, n) => {
    const defaults = ['08:00', '14:00', '20:00', '23:00', '11:00', '17:00'];
    setMeds((list) => list.map((m, idx) => {
      if (idx !== i) return m;
      const times = Array.from({ length: n }, (_, k) => m.timesOfDay[k] || defaults[k]);
      return { ...m, frequencyPerDay: n, timesOfDay: times };
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setErrors([]);
    if (!patient) return setError('Find and select a patient first');
    const local = [];
    meds.forEach((m, i) => {
      if (!m.name.trim()) local.push({ field: `medications[${i}].name`, message: 'Name is required' });
      if (!m.dosage.trim()) local.push({ field: `medications[${i}].dosage`, message: 'Dosage is required' });
      if (new Set(m.timesOfDay).size !== m.timesOfDay.length) local.push({ field: `medications[${i}].timesOfDay`, message: 'Times must be different' });
      if (!(Number(m.durationDays) >= 1)) local.push({ field: `medications[${i}].durationDays`, message: 'Days must be 1 or more' });
      if (!(Number(m.totalQuantity) >= 1)) local.push({ field: `medications[${i}].totalQuantity`, message: 'Quantity must be 1 or more' });
    });
    if (local.length) return setErrors(local);

    setBusy(true);
    try {
      const body = { patientId: patient._id, ...form, medications: meds.map((m) => ({ ...m, unitsPerDose: Number(m.unitsPerDose), frequencyPerDay: Number(m.frequencyPerDay), durationDays: Number(m.durationDays), totalQuantity: Number(m.totalQuantity) })) };
      const r = await prescriptionApi.create(body);
      toast.success(r.message);
      navigate(`/doctor/patients/${patient._id}`);
    } catch (err) {
      const p = parseError(err);
      setError(p.message); setErrors(p.errors);
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <h1 className="page-title !mb-0">New prescription</h1>

      <form onSubmit={find} className="card space-y-3" noValidate>
        <h2 className="font-bold">1. Find the patient</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1"><FormInput name="search" type="email" placeholder="patient@example.com" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Patient email" /></div>
          <button className="btn-secondary">Search</button>
        </div>
        {searchMsg && <p className="text-sm text-red-600">{searchMsg}</p>}
        {patient && <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">Selected: <strong>{patient.name}</strong> ({patient.email})</p>}
      </form>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="card space-y-3">
          <h2 className="font-bold">2. Prescription details</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput label="Diagnosis (optional)" name="diagnosis" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} error={errorFor(errors, 'diagnosis')} />
            <FormInput label="Start date" name="startDate" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} error={errorFor(errors, 'startDate')} />
          </div>
          <FormInput label="Notes (optional)" name="notes" as="textarea" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} error={errorFor(errors, 'notes')} />
        </div>

        {meds.map((m, i) => {
          const f = (k) => errorFor(errors, `medications[${i}].${k}`);
          return (
            <div key={i} className="card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Medicine {i + 1}</h2>
                {meds.length > 1 && <button type="button" className="text-sm font-semibold text-red-600" onClick={() => setMeds(meds.filter((_, k) => k !== i))}>Remove</button>}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormInput label="Name" name={`name${i}`} value={m.name} onChange={(e) => updateMed(i, { name: e.target.value })} error={f('name')} />
                <FormInput label="Dosage" name={`dosage${i}`} placeholder="500 mg" value={m.dosage} onChange={(e) => updateMed(i, { dosage: e.target.value })} error={f('dosage')} />
                <FormInput label="Units per dose" name={`units${i}`} type="number" min="0.5" step="0.5" value={m.unitsPerDose} onChange={(e) => updateMed(i, { unitsPerDose: e.target.value })} error={f('unitsPerDose')} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormInput label="Times per day" name={`freq${i}`} as="select" value={m.frequencyPerDay} onChange={(e) => setFrequency(i, Number(e.target.value))} error={f('frequencyPerDay')}>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                </FormInput>
                <FormInput label="Number of days" name={`days${i}`} type="number" min="1" max="365" value={m.durationDays} onChange={(e) => updateMed(i, { durationDays: e.target.value })} error={f('durationDays')} />
                <FormInput label="Quantity given" name={`qty${i}`} type="number" min="1" value={m.totalQuantity} onChange={(e) => updateMed(i, { totalQuantity: e.target.value })} error={f('totalQuantity')} />
              </div>
              <div>
                <span className="label">Dose times</span>
                <div className="flex flex-wrap gap-2">
                  {m.timesOfDay.map((t, k) => (
                    <input key={k} type="time" className="input !w-auto" value={t} aria-label={`Dose time ${k + 1}`}
                      onChange={(e) => updateMed(i, { timesOfDay: m.timesOfDay.map((x, idx) => (idx === k ? e.target.value : x)) })} />
                  ))}
                </div>
                {f('timesOfDay') && <p className="mt-1 text-xs text-red-600">{f('timesOfDay')}</p>}
              </div>
              <FormInput label="Instructions (optional)" name={`ins${i}`} placeholder="after meals" value={m.instructions} onChange={(e) => updateMed(i, { instructions: e.target.value })} error={f('instructions')} />
              <p className="text-xs text-slate-500">This will create {Number(m.frequencyPerDay) * Number(m.durationDays || 0)} dose records.</p>
            </div>
          );
        })}

        <button type="button" className="btn-secondary" onClick={() => setMeds([...meds, blankMed()])} disabled={meds.length >= 10}>+ Add another medicine</button>
        <ErrorMessage message={error} />
        <div><button className="btn-primary" disabled={busy || !patient}>{busy ? 'Saving...' : 'Save prescription & create schedule'}</button></div>
      </form>
    </div>
  );
}
