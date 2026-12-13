import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  createStudent,
  deactivateStudent,
  getStudents,
  login,
  Student,
  StudentInput,
  updateStudent,
} from './api';
import { AcademicStructurePage } from './pages/AcademicStructurePage';
import { SchoolRegisterPage } from './pages/SchoolRegisterPage';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { FeesPage } from './pages/FeesPage';
import { AttendancePage } from './pages/AttendancePage';
import { ExaminationsPage } from './pages/ExaminationsPage';
import { TransportPage } from './pages/TransportPage';

type Session = { token: string; fullName: string; role: string; schoolName?: string };
type Page = 'students' | 'academic' | 'admissions' | 'fees' | 'attendance' | 'exams' | 'transport';

const PAGE_TITLES: Record<Page, string> = {
  students: 'Students',
  academic: 'Classes & Sections',
  admissions: 'Admissions',
  fees: 'Fees',
  attendance: 'Attendance',
  exams: 'Examinations',
  transport: 'Transport',
};

const emptyForm: StudentInput = {
  admissionNumber: '',
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  className: '',
  sectionName: '',
  guardianName: '',
  guardianPhone: '',
  address: '',
};

export default function App() {
  const [session, setSession] = useState<Session | null>(() => {
    const raw = sessionStorage.getItem('edumanage-session');
    return raw ? (JSON.parse(raw) as Session) : null;
  });
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activePage, setActivePage] = useState<Page>('students');

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentInput>(emptyForm);

  async function refresh() {
    if (!session) return;
    setLoading(true);
    try {
      setStudents(await getStudents(session.token));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load students');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [session?.token]);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      const result = await login(String(data.get('email')), String(data.get('password')));
      const next: Session = {
        token: result.accessToken,
        fullName: result.fullName,
        role: result.role,
        schoolName: result.schoolName || 'DEMO SCHOOL',
      };
      sessionStorage.setItem('edumanage-session', JSON.stringify(next));
      setSession(next);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed');
    }
  }

  function handleRegistered(next: Session) {
    sessionStorage.setItem('edumanage-session', JSON.stringify(next));
    setSession(next);
    setAuthMode('login');
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setModal(true);
  }

  function openEdit(student: Student) {
    setEditing(student);
    setForm({
      admissionNumber: student.admissionNumber,
      firstName: student.firstName,
      lastName: student.lastName ?? '',
      dateOfBirth: student.dateOfBirth ?? '',
      gender: student.gender ?? '',
      className: student.className ?? '',
      sectionName: student.sectionName ?? '',
      guardianName: student.guardianName ?? '',
      guardianPhone: student.guardianPhone ?? '',
      address: student.address ?? '',
    });
    setModal(true);
  }

  async function saveStudent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session) return;
    try {
      if (editing) await updateStudent(session.token, editing.id, form);
      else await createStudent(session.token, form);
      setModal(false);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save student');
    }
  }

  async function removeStudent(student: Student) {
    if (!session || !window.confirm(`Deactivate ${student.firstName} ${student.lastName ?? ''}?`)) return;
    try {
      await deactivateStudent(session.token, student.id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to deactivate student');
    }
  }

  const filtered = useMemo(
    () =>
      students.filter((s) =>
        `${s.admissionNumber} ${s.firstName} ${s.lastName ?? ''} ${s.className ?? ''}`
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [students, query]
  );

  function logout() {
    sessionStorage.removeItem('edumanage-session');
    setSession(null);
    setStudents([]);
  }

  if (!session) {
    if (authMode === 'register') {
      return <SchoolRegisterPage onSuccess={handleRegistered} onBackToLogin={() => setAuthMode('login')} />;
    }
    return (
      <main className="login-shell">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="brand-mark">E</div>
          <p className="eyebrow">SCHOOL MANAGEMENT PLATFORM</p>
          <h1>EduManage ERP</h1>
          <p className="muted">Sign in to your school's workspace.</p>
          {error && <div className="alert">{error}</div>}
          <label>
            Email address
            <input name="email" type="email" required defaultValue="admin@demo-school.test" />
          </label>
          <label>
            Password
            <input name="password" type="password" required defaultValue="ChangeMe123!" />
          </label>
          <button className="primary full" type="submit">
            Sign in
          </button>
          <button type="button" className="ghost full" onClick={() => setAuthMode('register')}>
            Register a new school
          </button>
          <p className="hint">Demo credentials are for local development only.</p>
        </form>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark small">E</span>
          <span>EduManage</span>
        </div>
        <div className="school-label">{(session.schoolName || 'DEMO SCHOOL').toUpperCase()}</div>
        <nav>
          <button
            type="button"
            className={`nav-item ${activePage === 'students' ? 'active' : ''}`}
            onClick={() => setActivePage('students')}
          >
            ♙ <span>Students</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activePage === 'academic' ? 'active' : ''}`}
            onClick={() => setActivePage('academic')}
          >
            ▦ <span>Classes &amp; Sections</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activePage === 'admissions' ? 'active' : ''}`}
            onClick={() => setActivePage('admissions')}
          >
            ▤ <span>Admissions</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activePage === 'fees' ? 'active' : ''}`}
            onClick={() => setActivePage('fees')}
          >
            ₹ <span>Fees</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activePage === 'attendance' ? 'active' : ''}`}
            onClick={() => setActivePage('attendance')}
          >
            🕒 <span>Attendance</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activePage === 'exams' ? 'active' : ''}`}
            onClick={() => setActivePage('exams')}
          >
            ☆ <span>Examinations</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activePage === 'transport' ? 'active' : ''}`}
            onClick={() => setActivePage('transport')}
          >
            ⏢ <span>Transport</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="avatar">{session.fullName.slice(0, 1).toUpperCase()}</div>
          <div>
            <b>{session.fullName}</b>
            <small>{session.role.replace('_', ' ')}</small>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">School /</span> <b>{PAGE_TITLES[activePage]}</b>
          </div>
          <button className="ghost" onClick={logout}>
            Sign out ↗
          </button>
        </header>

        {activePage === 'academic' ? (
          <AcademicStructurePage token={session.token} />
        ) : activePage === 'admissions' ? (
          <AdmissionsPage token={session.token} onEnrolled={() => void refresh()} />
        ) : activePage === 'fees' ? (
          <FeesPage token={session.token} />
        ) : activePage === 'attendance' ? (
          <AttendancePage token={session.token} />
        ) : activePage === 'exams' ? (
          <ExaminationsPage token={session.token} />
        ) : activePage === 'transport' ? (
          <TransportPage token={session.token} />
        ) : (
          <>
            <section className="page-heading">
              <div>
                <p className="eyebrow">SCHOOL DIRECTORY</p>
                <h1>Students</h1>
                <p className="muted">Manage student records and guardian information.</p>
              </div>
              <button className="primary" onClick={openCreate}>
                ＋ Add student
              </button>
            </section>
            {error && <div className="alert">{error}</div>}
            <section className="stats-grid">
              <div className="stat-card">
                <span>Total active students</span>
                <strong>{students.length}</strong>
                <small>Current school</small>
              </div>
              <div className="stat-card">
                <span>Classes represented</span>
                <strong>{new Set(students.map((s) => s.className).filter(Boolean)).size}</strong>
                <small>With active students</small>
              </div>
              <div className="stat-card">
                <span>Showing</span>
                <strong>{filtered.length}</strong>
                <small>Matching records</small>
              </div>
            </section>
            <section className="panel">
              <div className="panel-toolbar">
                <div>
                  <h2>Student directory</h2>
                  <p className="muted">Search by name, admission number or class.</p>
                </div>
                <input
                  className="search"
                  placeholder="⌕  Search students..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {loading ? (
                <div className="empty">Loading students…</div>
              ) : filtered.length === 0 ? (
                <div className="empty">
                  <div className="empty-icon">♙</div>
                  <b>No students found</b>
                  <p>Add your first student or change your search.</p>
                  <button className="secondary" onClick={openCreate}>
                    Add student
                  </button>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>STUDENT</th>
                        <th>ADMISSION NO.</th>
                        <th>CLASS</th>
                        <th>GUARDIAN</th>
                        <th>STATUS</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((s) => (
                        <tr key={s.id}>
                          <td>
                            <b>
                              {s.firstName} {s.lastName ?? ''}
                            </b>
                            <small>{s.gender ?? '—'}</small>
                          </td>
                          <td>{s.admissionNumber}</td>
                          <td>
                            {s.className ?? '—'} {s.sectionName ?? ''}
                          </td>
                          <td>
                            {s.guardianName ?? '—'}
                            <small>{s.guardianPhone ?? ''}</small>
                          </td>
                          <td>
                            <span className="status">Active</span>
                          </td>
                          <td className="actions">
                            <button onClick={() => openEdit(s)}>Edit</button>
                            <button className="danger-text" onClick={() => void removeStudent(s)}>
                              Deactivate
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {modal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(false);
          }}
        >
          <form className="modal" onSubmit={saveStudent}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">STUDENT RECORD</p>
                <h2>{editing ? 'Edit student' : 'Add student'}</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setModal(false)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Admission number *
                <input
                  required
                  maxLength={50}
                  value={form.admissionNumber}
                  onChange={(e) => setForm({ ...form, admissionNumber: e.target.value })}
                />
              </label>
              <label>
                First name *
                <input
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
              </label>
              <label>
                Last name
                <input
                  value={form.lastName ?? ''}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
              </label>
              <label>
                Date of birth
                <input
                  type="date"
                  value={form.dateOfBirth ?? ''}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                />
              </label>
              <label>
                Gender
                <select
                  value={form.gender ?? ''}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                >
                  <option value="">Select</option>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Other</option>
                </select>
              </label>
              <label>
                Class
                <input
                  value={form.className ?? ''}
                  onChange={(e) => setForm({ ...form, className: e.target.value })}
                />
              </label>
              <label>
                Section
                <input
                  value={form.sectionName ?? ''}
                  onChange={(e) => setForm({ ...form, sectionName: e.target.value })}
                />
              </label>
              <label>
                Guardian name
                <input
                  value={form.guardianName ?? ''}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                />
              </label>
              <label>
                Guardian phone
                <input
                  value={form.guardianPhone ?? ''}
                  onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                />
              </label>
              <label className="span-two">
                Address
                <textarea
                  rows={2}
                  value={form.address ?? ''}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setModal(false)}>
                Cancel
              </button>
              <button className="primary" type="submit">
                Save student
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}