import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import { homeFor, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import Notifications from './pages/Notifications';
import { Forbidden, NotFound } from './pages/ErrorPages';
import PatientDashboard from './pages/patient/PatientDashboard';
import PatientMedications from './pages/patient/PatientMedications';
import PatientHistory from './pages/patient/PatientHistory';
import PatientRefills from './pages/patient/PatientRefills';
import PatientCaregivers from './pages/patient/PatientCaregivers';
import DoctorDashboard from './pages/doctor/DoctorDashboard';
import NewPrescription from './pages/doctor/NewPrescription';
import DoctorPatientDetail from './pages/doctor/DoctorPatientDetail';
import DoctorPrescriptions from './pages/doctor/DoctorPrescriptions';
import DoctorRefills from './pages/doctor/DoctorRefills';
import CaregiverDashboard from './pages/caregiver/CaregiverDashboard';
import CaregiverPatient from './pages/caregiver/CaregiverPatient';
import CaregiverInvitations from './pages/caregiver/CaregiverInvitations';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';

function Home() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/403" element={<Forbidden />} />

      {/* any logged-in user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['patient']} />}>
        <Route element={<AppLayout />}>
          <Route path="/patient" element={<PatientDashboard />} />
          <Route path="/patient/medications" element={<PatientMedications />} />
          <Route path="/patient/history" element={<PatientHistory />} />
          <Route path="/patient/refills" element={<PatientRefills />} />
          <Route path="/patient/caregivers" element={<PatientCaregivers />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['doctor']} />}>
        <Route element={<AppLayout />}>
          <Route path="/doctor" element={<DoctorDashboard />} />
          <Route path="/doctor/prescribe" element={<NewPrescription />} />
          <Route path="/doctor/patients/:id" element={<DoctorPatientDetail />} />
          <Route path="/doctor/prescriptions" element={<DoctorPrescriptions />} />
          <Route path="/doctor/refills" element={<DoctorRefills />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['caregiver']} />}>
        <Route element={<AppLayout />}>
          <Route path="/caregiver" element={<CaregiverDashboard />} />
          <Route path="/caregiver/patients/:id" element={<CaregiverPatient />} />
          <Route path="/caregiver/invitations" element={<CaregiverInvitations />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route element={<AppLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/doctors" element={<AdminUsers doctorsOnly />} />
          <Route path="/admin/users" element={<AdminUsers />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
