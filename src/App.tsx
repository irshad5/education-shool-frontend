import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ApiError,
  BulkImportResult,
  createStudent,
  deactivateStudent,
  downloadStudentIdCardSvg,
  fetchStudentPhotoObjectUrl,
  getSchools,
  getStudent360,
  getStudentIdCard,
  getStudents,
  importStudentsCsv,
  login,
  promoteStudents,
  SchoolSummary,
  Student,
  Student360Response,
  StudentIdCardResponse,
  StudentInput,
  updateSchoolAccess,
  updateStudent,
  uploadStudentPhoto,
} from './api';
import { AcademicStructurePage } from './pages/AcademicStructurePage';
import { SchoolRegisterPage } from './pages/SchoolRegisterPage';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { FeesPage } from './pages/FeesPage';
import { AttendancePage } from './pages/AttendancePage';
import { ExaminationsPage } from './pages/ExaminationsPage';
import { TransportPage } from './pages/TransportPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { TeachersPage } from './pages/TeachersPage';
import { ParentsPage } from './pages/ParentsPage';

type Session = {
  token: string;
  fullName: string;
  role: string;
  schoolName?: string;
};

type Page =
  | 'schools'
  | 'onboard-school'
  | 'students'
  | 'teachers'
  | 'parents'
  | 'academic'
  | 'admissions'
  | 'fees'
  | 'attendance'
  | 'exams'
  | 'certificates'
  | 'transport';

const PAGE_TITLES: Record<Page, string> = {
  schools: 'Schools',
  'onboard-school': 'Onboard School',
  students: 'Students',
  teachers: 'Teachers',
  parents: 'Parents',
  academic: 'Classes & Sections',
  admissions: 'Admissions',
  fees: 'Fees',
  attendance: 'Attendance',
  exams: 'Examinations',
  certificates: 'Certificates',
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

function isSuperAdminRole(role?: string): boolean {
  return (role ?? '').trim().toUpperCase() === 'SUPER_ADMIN';
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => {
    const raw = sessionStorage.getItem('edumanage-session');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as Session;
    } catch {
      sessionStorage.removeItem('edumanage-session');
      return null;
    }
  });

  const isSuperAdmin = isSuperAdminRole(session?.role);

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activePage, setActivePage] = useState<Page>(() =>
    isSuperAdminRole(session?.role) ? 'schools' : 'students'
  );

  // School Admin state
  const [students, setStudents] = useState<Student[]>([]);
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentInput>(emptyForm);

  // Promotion, Bulk CSV Import, Student 360° & ID Card state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [promoteModal, setPromoteModal] = useState(false);
  const [promoteForm, setPromoteForm] = useState({
    targetClassName: '',
    targetSectionName: '',
    academicYearLabel: '2026-27',
    remarks: '',
  });
  const [importModal, setImportModal] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [student360, setStudent360] = useState<Student360Response | null>(null);
  const [idCard, setIdCard] = useState<StudentIdCardResponse | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Super Admin state
  const [schools, setSchools] = useState<SchoolSummary[]>([]);
  const [schoolQuery, setSchoolQuery] = useState('');
  const [togglingSchoolId, setTogglingSchoolId] = useState<string | null>(null);

  // Shared UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function replacePhotoUrl(nextUrl: string | null) {
    setPhotoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
  }

  function closeIdCardModal() {
    setIdCard(null);
    replacePhotoUrl(null);
  }

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  function logout() {
    sessionStorage.removeItem('edumanage-session');
    setSession(null);
    setStudents([]);
    setSelectedIds([]);
    setIdCard(null);
    replacePhotoUrl(null);
    setSchools([]);
    setError('');
    setNotice('');
  }

  function handleApiError(err: unknown, fallback: string) {
    if (err instanceof ApiError && err.status === 401) {
      logout();
      setError('Your session has expired. Please sign in again.');
      return;
    }
    setError(err instanceof Error ? err.message : fallback);
  }

  async function refreshStudents() {
    if (!session || isSuperAdminRole(session.role)) return;
    setLoading(true);
    try {
      const list = await getStudents(session.token);
      setStudents(list);
      setSelectedIds((prev) => prev.filter((id) => list.some((s) => s.id === id)));
      setError('');
    } catch (err) {
      handleApiError(err, 'Unable to load students');
    } finally {
      setLoading(false);
    }
  }

  async function refreshSchools() {
    if (!session || !isSuperAdminRole(session.role)) return;
    setLoading(true);
    try {
      setSchools(await getSchools(session.token));
      setError('');
    } catch (err) {
      handleApiError(err, 'Unable to load schools');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!session) return;
    if (isSuperAdminRole(session.role)) {
      setActivePage((prev) => (prev === 'schools' || prev === 'onboard-school' ? prev : 'schools'));
      void refreshSchools();
    } else {
      setActivePage((prev) =>
        prev === 'schools' || prev === 'onboard-school' ? 'students' : prev
      );
      void refreshStudents();
    }
  }, [session?.token, session?.role]);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setError('');
    setNotice('');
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
      setActivePage(isSuperAdminRole(result.role) ? 'schools' : 'students');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError(err.message || 'Invalid email or password.');
        return;
      }
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  }

  function handlePublicRegistered(created: Session) {
    sessionStorage.setItem('edumanage-session', JSON.stringify(created));
    setSession(created);
    setActivePage(isSuperAdminRole(created.role) ? 'schools' : 'students');
    setAuthMode('login');
  }

  async function handleToggleSchoolAccess(school: SchoolSummary) {
    if (!session) return;
    const currentlyActive = school.subscriptionStatus.toUpperCase() === 'ACTIVE';
    const nextEnabled = !currentlyActive;
    setTogglingSchoolId(school.id);
    setError('');
    setNotice('');
    try {
      const updated = await updateSchoolAccess(session.token, school.id, nextEnabled);
      setSchools((prev) =>
        prev.map((item) =>
          item.id === school.id
            ? {
                ...item,
                subscriptionStatus:
                  updated.subscriptionStatus ?? (nextEnabled ? 'ACTIVE' : 'SUSPENDED'),
              }
            : item
        )
      );
      setNotice(`${school.name} access ${nextEnabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      handleApiError(err, 'Unable to update school access');
    } finally {
      setTogglingSchoolId(null);
    }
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
      await refreshStudents();
    } catch (err) {
      handleApiError(err, 'Unable to save student');
    }
  }

  async function removeStudent(student: Student) {
    if (!session || !window.confirm(`Deactivate ${student.firstName} ${student.lastName ?? ''}?`))
      return;
    try {
      await deactivateStudent(session.token, student.id);
      await refreshStudents();
    } catch (err) {
      handleApiError(err, 'Unable to deactivate student');
    }
  }

  function toggleStudentSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAllFiltered() {
    const visibleIds = filteredStudents.map((s) => s.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  async function handlePromoteSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || selectedIds.length === 0) return;
    setError('');
    try {
      const res = await promoteStudents(session.token, {
        studentIds: selectedIds,
        targetClassName: promoteForm.targetClassName.trim(),
        targetSectionName: promoteForm.targetSectionName.trim() || undefined,
        academicYearLabel: promoteForm.academicYearLabel.trim() || undefined,
        remarks: promoteForm.remarks.trim() || undefined,
      });
      setNotice(
        `Promoted ${res.promotedCount} student(s) to ${promoteForm.targetClassName.trim()}.`
      );
      setPromoteModal(false);
      setSelectedIds([]);
      await refreshStudents();
    } catch (err) {
      handleApiError(err, 'Unable to promote students');
    }
  }

  async function handleImportCsvSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || !csvFile) return;
    setError('');
    try {
      const result = await importStudentsCsv(session.token, csvFile);
      setImportResult(result);
      setNotice(
        `CSV import complete: ${result.importedCount} imported, ${result.skippedCount} skipped.`
      );
      await refreshStudents();
    } catch (err) {
      handleApiError(err, 'Unable to import CSV');
    }
  }

  async function openStudent360(student: Student) {
    if (!session) return;
    setError('');
    try {
      const data = await getStudent360(session.token, student.id);
      setStudent360(data);
    } catch (err) {
      handleApiError(err, 'Unable to load Student 360°');
    }
  }

  async function loadIdCardWithPhoto(token: string, studentId: string) {
    const data = await getStudentIdCard(token, studentId);
    setIdCard(data);
    try {
      const objectUrl = await fetchStudentPhotoObjectUrl(token, studentId);
      replacePhotoUrl(objectUrl);
    } catch {
      replacePhotoUrl(null);
    }
  }

  async function openIdCard(student: Student) {
    if (!session) return;
    setError('');
    replacePhotoUrl(null);
    try {
      await loadIdCardWithPhoto(session.token, student.id);
    } catch (err) {
      handleApiError(err, 'Unable to load student ID card');
    }
  }

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!session || !idCard || !file) return;
    setError('');
    setUploadingPhoto(true);
    try {
      await uploadStudentPhoto(session.token, idCard.studentId, file);
      await loadIdCardWithPhoto(session.token, idCard.studentId);
      setNotice(`Photo updated for ${idCard.fullName}.`);
    } catch (err) {
      handleApiError(err, 'Unable to upload student photo');
    } finally {
      setUploadingPhoto(false);
    }
  }

  const filteredStudents = useMemo(
    () =>
      students.filter((s) =>
        `${s.admissionNumber} ${s.firstName} ${s.lastName ?? ''} ${s.className ?? ''}`
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [students, query]
  );

  const filteredSchools = useMemo(
    () =>
      schools.filter((sc) =>
        `${sc.name} ${sc.slug} ${sc.contactEmail ?? ''} ${sc.subscriptionStatus}`
          .toLowerCase()
          .includes(schoolQuery.toLowerCase())
      ),
    [schools, schoolQuery]
  );

  if (!session) {
    if (authMode === 'register') {
      return (
        <SchoolRegisterPage
          onSuccess={handlePublicRegistered}
          onBackToLogin={() => setAuthMode('login')}
        />
      );
    }
    return (
      <main className="login-shell">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="brand-mark">E</div>
          <p className="eyebrow">SCHOOL MANAGEMENT PLATFORM</p>
          <h1>EduNexa ERP</h1>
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

  const activeSchoolsCount = schools.filter(
    (s) => s.subscriptionStatus.toUpperCase() === 'ACTIVE'
  ).length;

  const allFilteredSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((s) => selectedIds.includes(s.id));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark small">E</span>
          <span>EduNexa</span>
        </div>
        <div className="school-label">
          {isSuperAdmin
            ? 'PLATFORM SUPER ADMIN'
            : (session.schoolName || 'DEMO SCHOOL').toUpperCase()}
        </div>

        <nav>
          {isSuperAdmin ? (
            <>
              <button
                type="button"
                className={`nav-item ${activePage === 'schools' ? 'active' : ''}`}
                onClick={() => {
                  setNotice('');
                  setActivePage('schools');
                  void refreshSchools();
                }}
              >
                🏫 <span>Schools</span>
              </button>
              <button
                type="button"
                className={`nav-item ${activePage === 'onboard-school' ? 'active' : ''}`}
                onClick={() => {
                  setError('');
                  setNotice('');
                  setActivePage('onboard-school');
                }}
              >
                ＋ <span>Onboard School</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`nav-item ${activePage === 'students' ? 'active' : ''}`}
                onClick={() => setActivePage('students')}
              >
                ♙ <span>Students</span>
              </button>
              <button
                type="button"
                className={`nav-item ${activePage === 'teachers' ? 'active' : ''}`}
                onClick={() => setActivePage('teachers')}
              >
                👩‍🏫 <span>Teachers</span>
              </button>
              <button
                type="button"
                className={`nav-item ${activePage === 'parents' ? 'active' : ''}`}
                onClick={() => setActivePage('parents')}
              >
                👪 <span>Parents</span>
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
                className={`nav-item ${activePage === 'certificates' ? 'active' : ''}`}
                onClick={() => setActivePage('certificates')}
              >
                🏅 <span>Certificates</span>
              </button>
              <button
                type="button"
                className={`nav-item ${activePage === 'transport' ? 'active' : ''}`}
                onClick={() => setActivePage('transport')}
              >
                ⏢ <span>Transport</span>
              </button>
            </>
          )}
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
            <span className="breadcrumb">{isSuperAdmin ? 'Platform /' : 'School /'}</span>{' '}
            <b>{PAGE_TITLES[activePage]}</b>
          </div>
          <button className="ghost" onClick={logout}>
            Sign out ↗
          </button>
        </header>

        {error && <div className="alert">{error}</div>}
        {notice && <div className="notice">{notice}</div>}

        {isSuperAdmin ? (
          activePage === 'onboard-school' ? (
            <SchoolRegisterPage
              authToken={session.token}
              embedded
              onSuccess={(created) => {
                setNotice(
                  `Onboarded "${created.schoolName || 'New School'}" with admin ${created.fullName}.`
                );
                setActivePage('schools');
                void refreshSchools();
              }}
              onBackToLogin={() => setActivePage('schools')}
            />
          ) : (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">PLATFORM ADMINISTRATION</p>
                  <h1>Schools</h1>
                  <p className="muted">Onboard new schools and enable or disable tenant access.</p>
                </div>
                <button className="primary" onClick={() => setActivePage('onboard-school')}>
                  ＋ Onboard school
                </button>
              </section>

              <section className="stats-grid">
                <div className="stat-card">
                  <span>Total schools</span>
                  <strong>{schools.length}</strong>
                  <small>Registered tenants</small>
                </div>
                <div className="stat-card">
                  <span>Active access</span>
                  <strong>{activeSchoolsCount}</strong>
                  <small>Enabled schools</small>
                </div>
                <div className="stat-card">
                  <span>Disabled / Suspended</span>
                  <strong>{Math.max(0, schools.length - activeSchoolsCount)}</strong>
                  <small>Access blocked</small>
                </div>
              </section>

              <section className="panel">
                <div className="panel-toolbar">
                  <div>
                    <h2>Tenant directory</h2>
                    <p className="muted">Search by school name, slug, contact email, or status.</p>
                  </div>
                  <input
                    className="search"
                    placeholder="⌕  Search schools..."
                    value={schoolQuery}
                    onChange={(e) => setSchoolQuery(e.target.value)}
                  />
                </div>

                {loading ? (
                  <div className="empty">Loading schools…</div>
                ) : filteredSchools.length === 0 ? (
                  <div className="empty">
                    <b>No schools found</b>
                    <p>Onboard a new school to get started.</p>
                    <button className="secondary" onClick={() => setActivePage('onboard-school')}>
                      Onboard school
                    </button>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>SCHOOL</th>
                          <th>SLUG</th>
                          <th>PLAN</th>
                          <th>STATUS</th>
                          <th>ACCESS CONTROL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSchools.map((sc) => {
                          const isActive = sc.subscriptionStatus.toUpperCase() === 'ACTIVE';
                          const busy = togglingSchoolId === sc.id;
                          return (
                            <tr key={sc.id}>
                              <td>
                                <b>{sc.name}</b>
                                <small>{sc.contactEmail ?? '—'}</small>
                              </td>
                              <td>{sc.slug}</td>
                              <td>{sc.subscriptionPlan ?? 'TRIAL'}</td>
                              <td>
                                <span className={`status ${isActive ? 'active' : 'inactive'}`}>
                                  {isActive ? 'Active' : 'Disabled'}
                                </span>
                              </td>
                              <td className="actions">
                                <button
                                  type="button"
                                  className={isActive ? 'danger-text' : 'primary'}
                                  disabled={busy}
                                  onClick={() => void handleToggleSchoolAccess(sc)}
                                >
                                  {busy
                                    ? 'Updating…'
                                    : isActive
                                      ? 'Disable Access'
                                      : 'Enable Access'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )
        ) : activePage === 'teachers' ? (
          <TeachersPage token={session.token} />
        ) : activePage === 'parents' ? (
          <ParentsPage token={session.token} students={students} />

        ) : activePage === 'academic' ? (
          <AcademicStructurePage token={session.token} />
        ) : activePage === 'admissions' ? (
          <AdmissionsPage token={session.token} onEnrolled={() => void refreshStudents()} />
        ) : activePage === 'fees' ? (
          <FeesPage token={session.token} />
        ) : activePage === 'attendance' ? (
          <AttendancePage token={session.token} />
        ) : activePage === 'exams' ? (
          <ExaminationsPage token={session.token} />
        ) : activePage === 'certificates' ? (
          <CertificatesPage
            token={session.token}
            schoolName={session.schoolName || 'DEMO SCHOOL'}
            students={students}
          />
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
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setImportResult(null);
                    setCsvFile(null);
                    setImportModal(true);
                  }}
                >
                  ↑ Import CSV
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={selectedIds.length === 0}
                  onClick={() => setPromoteModal(true)}
                >
                  Promote ({selectedIds.length})
                </button>
                <button className="primary" onClick={openCreate}>
                  ＋ Add student
                </button>
              </div>
            </section>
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
                <strong>{filteredStudents.length}</strong>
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
              ) : filteredStudents.length === 0 ? (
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
                        <th>
                          <input
                            type="checkbox"
                            checked={allFilteredSelected}
                            onChange={toggleSelectAllFiltered}
                            aria-label="Select all students"
                          />
                        </th>
                        <th>STUDENT</th>
                        <th>ADMISSION NO.</th>
                        <th>CLASS</th>
                        <th>GUARDIAN</th>
                        <th>STATUS</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((s) => (
                        <tr key={s.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(s.id)}
                              onChange={() => toggleStudentSelection(s.id)}
                              aria-label={`Select ${s.firstName}`}
                            />
                          </td>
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
                            <button type="button" onClick={() => void openIdCard(s)}>
                              ID Card
                            </button>
                            <button type="button" onClick={() => void openStudent360(s)}>
                              360°
                            </button>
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

      {promoteModal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPromoteModal(false);
          }}
        >
          <form className="modal" onSubmit={handlePromoteSubmit}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">ACADEMIC LIFECYCLE</p>
                <h2>Promote {selectedIds.length} student(s)</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setPromoteModal(false)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Target Class *
                <input
                  required
                  value={promoteForm.targetClassName}
                  onChange={(e) =>
                    setPromoteForm({ ...promoteForm, targetClassName: e.target.value })
                  }
                />
              </label>
              <label>
                Target Section
                <input
                  value={promoteForm.targetSectionName}
                  onChange={(e) =>
                    setPromoteForm({ ...promoteForm, targetSectionName: e.target.value })
                  }
                />
              </label>
              <label>
                Academic Year
                <input
                  value={promoteForm.academicYearLabel}
                  onChange={(e) =>
                    setPromoteForm({ ...promoteForm, academicYearLabel: e.target.value })
                  }
                />
              </label>
              <label className="span-two">
                Remarks
                <input
                  value={promoteForm.remarks}
                  onChange={(e) => setPromoteForm({ ...promoteForm, remarks: e.target.value })}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setPromoteModal(false)}>
                Cancel
              </button>
              <button className="primary" type="submit">
                Confirm Promotion
              </button>
            </div>
          </form>
        </div>
      )}

      {importModal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setImportModal(false);
          }}
        >
          <form className="modal" onSubmit={handleImportCsvSubmit}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">BULK OPERATIONS</p>
                <h2>Import Students CSV</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setImportModal(false)}>
                ×
              </button>
            </div>
            <p className="muted" style={{ fontSize: '0.85rem' }}>
              Columns:{' '}
              <code>
                admissionNumber,firstName,lastName,dateOfBirth,gender,className,sectionName,guardianName,guardianPhone,address
              </code>
            </p>
            <input
              type="file"
              accept=".csv"
              required
              onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
            />
            {importResult && (
              <div className="notice" style={{ marginTop: '12px' }}>
                Total: {importResult.totalRows} | Imported: {importResult.importedCount} | Skipped:{' '}
                {importResult.skippedCount}
                {importResult.errors.length > 0 && (
                  <ul style={{ marginTop: '6px' }}>
                    {importResult.errors.map((errMsg, idx) => (
                      <li key={idx}>{errMsg}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setImportModal(false)}>
                Close
              </button>
              <button className="primary" type="submit" disabled={!csvFile}>
                Upload &amp; Import
              </button>
            </div>
          </form>
        </div>
      )}

      {student360 && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setStudent360(null);
          }}
        >
          <div className="modal">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">STUDENT 360°</p>
                <h2>
                  {student360.fullName} ({student360.admissionNumber})
                </h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setStudent360(null)}>
                ×
              </button>
            </div>
            <p className="muted">
              Class: {student360.className ?? '—'} {student360.sectionName ?? ''} | Status:{' '}
              {student360.status}
            </p>
            <div className="stats-grid" style={{ margin: '12px 0' }}>
              <div className="stat-card">
                <span>Invoices</span>
                <strong>{student360.totalInvoices}</strong>
              </div>
              <div className="stat-card">
                <span>Paid</span>
                <strong>{student360.paidInvoices}</strong>
              </div>
            </div>
            <h3>Lifecycle History</h3>
            {student360.history.length === 0 ? (
              <p className="muted">No promotion/lifecycle events yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>EVENT</th>
                      <th>FROM</th>
                      <th>TO</th>
                      <th>YEAR</th>
                      <th>BY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {student360.history.map((h) => (
                      <tr key={h.id}>
                        <td>{h.eventType}</td>
                        <td>
                          {h.fromClass ?? '—'} {h.fromSection ?? ''}
                        </td>
                        <td>
                          {h.toClass ?? '—'} {h.toSection ?? ''}
                        </td>
                        <td>{h.academicYearLabel ?? '—'}</td>
                        <td>{h.performedBy ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="modal-actions">
              <button type="button" className="primary" onClick={() => setStudent360(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {idCard && session && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeIdCardModal();
          }}
        >
          <div className="modal">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">STUDENT ID CARD</p>
                <h2>{idCard.fullName}</h2>
              </div>
              <button type="button" className="icon-button" onClick={closeIdCardModal}>
                ×
              </button>
            </div>

            <div
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '14px',
                overflow: 'hidden',
                background: '#fff',
                margin: '12px 0',
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(90deg, #0f172a, #1e3a8a)',
                  color: '#fff',
                  padding: '14px 18px',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{idCard.schoolName}</div>
                <div style={{ fontSize: '0.72rem', letterSpacing: '0.12em', opacity: 0.85 }}>
                  STUDENT IDENTITY CARD
                </div>
              </div>
              <div
                style={{
                  padding: '16px 18px',
                  display: 'flex',
                  gap: '16px',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    width: '84px',
                    height: '84px',
                    borderRadius: '999px',
                    border: '2px solid #94a3b8',
                    background: '#e2e8f0',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={idCard.fullName}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <span style={{ fontSize: '2rem', fontWeight: 700, color: '#0f172a' }}>
                      {(idCard.fullName || 'S').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <div style={{ display: 'grid', gap: '6px' }}>
                  <div>
                    <b>Admission No:</b> {idCard.admissionNumber}
                  </div>
                  <div>
                    <b>Class &amp; Section:</b> {idCard.className ?? '—'} {idCard.sectionName ?? ''}
                  </div>
                  <div>
                    <b>Guardian:</b> {idCard.guardianName ?? '—'} ({idCard.guardianPhone ?? '—'})
                  </div>
                  <div>
                    <b>Status:</b> {idCard.status}
                  </div>
                  <div style={{ marginTop: '6px', fontFamily: 'monospace', fontSize: '0.85rem' }}>
                    Verify: {idCard.verificationCode}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <label className="secondary" style={{ cursor: 'pointer', margin: 0 }}>
                {uploadingPhoto ? 'Uploading photo…' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingPhoto}
                  onChange={(e) => void handlePhotoUpload(e)}
                  style={{ display: 'none' }}
                />
              </label>
              <small className="muted">JPEG, PNG, or WebP (max 2 MB)</small>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  void downloadStudentIdCardSvg(
                    session.token,
                    idCard.studentId,
                    idCard.admissionNumber
                  )
                }
              >
                Download SVG
              </button>

              <button type="button" className="primary" onClick={closeIdCardModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}