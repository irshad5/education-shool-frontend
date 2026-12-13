import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Admission,
  AdmissionInput,
  createAdmission,
  enrollAdmission,
  getAdmissions,
  rejectAdmission,
} from '../api';

type Props = {
  token: string;
  onEnrolled?: () => void;
};

const emptyAdmission: AdmissionInput = {
  applicationNumber: '',
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  targetClass: '',
  targetSection: '',
  guardianName: '',
  guardianPhone: '',
  address: '',
  notes: '',
};

export const AdmissionsPage: React.FC<Props> = ({ token, onEnrolled }) => {
  const [items, setItems] = useState<Admission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<AdmissionInput>(emptyAdmission);

  async function load() {
    setLoading(true);
    try {
      setItems(await getAdmissions(token));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load admissions');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      setError('');
      setNotice('');
      await createAdmission(token, form);
      setModalOpen(false);
      setForm(emptyAdmission);
      setNotice('Admission application submitted.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to submit application');
    }
  }

  async function handleEnroll(app: Admission) {
    try {
      setError('');
      setNotice('');
      await enrollAdmission(token, app.id, app.applicationNumber);
      setNotice(`${app.firstName} ${app.lastName ?? ''} enrolled into Students.`);
      await load();
      onEnrolled?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to enroll applicant');
    }
  }

  async function handleReject(app: Admission) {
    const reason = window.prompt(`Reason for rejecting ${app.firstName}'s application (optional):`) ?? undefined;
    try {
      setError('');
      setNotice('');
      await rejectAdmission(token, app.id, reason);
      setNotice('Application marked as rejected.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to reject application');
    }
  }

  const filtered = useMemo(
    () =>
      items.filter((a) =>
        `${a.applicationNumber} ${a.firstName} ${a.lastName ?? ''} ${a.targetClass} ${a.status}`
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [items, query]
  );

  const pendingCount = items.filter((a) => a.status === 'PENDING').length;
  const enrolledCount = items.filter((a) => a.status === 'ENROLLED').length;

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">ADMISSIONS PIPELINE</p>
          <h1>Admissions</h1>
          <p className="muted">Receive new applications and enroll approved students.</p>
        </div>
        <button className="primary" onClick={() => setModalOpen(true)}>
          ＋ New application
        </button>
      </section>

      {error && <div className="alert">{error}</div>}
      {notice && <div className="notice">{notice}</div>}

      <section className="stats-grid">
        <div className="stat-card">
          <span>Total applications</span>
          <strong>{items.length}</strong>
          <small>All submissions</small>
        </div>
        <div className="stat-card">
          <span>Pending review</span>
          <strong>{pendingCount}</strong>
          <small>Awaiting action</small>
        </div>
        <div className="stat-card">
          <span>Enrolled</span>
          <strong>{enrolledCount}</strong>
          <small>Added to student directory</small>
        </div>
      </section>

      <section className="panel">
        <div className="panel-toolbar">
          <div>
            <h2>Applications</h2>
            <p className="muted">Search by applicant name, application no., class, or status.</p>
          </div>
          <input
            className="search"
            placeholder="⌕  Search applications..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="empty">Loading applications…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">▤</div>
            <b>No applications found</b>
            <p>Create a new admission application to begin.</p>
            <button className="secondary" onClick={() => setModalOpen(true)}>
              New application
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>APPLICANT</th>
                  <th>APP NO.</th>
                  <th>TARGET CLASS</th>
                  <th>GUARDIAN</th>
                  <th>STATUS</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <b>
                        {a.firstName} {a.lastName ?? ''}
                      </b>
                      <small>{a.gender ?? '—'}</small>
                    </td>
                    <td>{a.applicationNumber}</td>
                    <td>
                      {a.targetClass} {a.targetSection ?? ''}
                    </td>
                    <td>
                      {a.guardianName}
                      <small>{a.guardianPhone}</small>
                    </td>
                    <td>
                      <span className={`badge badge-${a.status.toLowerCase()}`}>{a.status}</span>
                    </td>
                    <td className="actions">
                      {a.status === 'PENDING' && (
                        <>
                          <button onClick={() => void handleEnroll(a)}>Enroll</button>
                          <button className="danger-text" onClick={() => void handleReject(a)}>
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form className="modal" onSubmit={handleSubmit}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">ADMISSION APPLICATION</p>
                <h2>New application</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setModalOpen(false)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Application number *
                <input
                  required
                  maxLength={50}
                  value={form.applicationNumber}
                  onChange={(e) => setForm({ ...form, applicationNumber: e.target.value })}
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
                Target class *
                <input
                  required
                  value={form.targetClass}
                  onChange={(e) => setForm({ ...form, targetClass: e.target.value })}
                />
              </label>
              <label>
                Target section
                <input
                  value={form.targetSection ?? ''}
                  onChange={(e) => setForm({ ...form, targetSection: e.target.value })}
                />
              </label>
              <label>
                Guardian name *
                <input
                  required
                  value={form.guardianName}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                />
              </label>
              <label>
                Guardian phone *
                <input
                  required
                  value={form.guardianPhone}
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
              <button type="button" className="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button className="primary" type="submit">
                Submit application
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};