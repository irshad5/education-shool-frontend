import { FormEvent, useEffect, useState } from 'react';
import {
  parentApi,
  type LinkedStudent,
  type Parent,
  type ParentInput,
  type Student,
} from '../api';

const emptyParent: ParentInput = {
  fullName: '',
  relationship: 'GUARDIAN',
  email: '',
  phone: '',
  occupation: '',
  address: '',
};

type Props = {
  token: string;
  students: Student[];
};

export function ParentsPage({ token, students }: Props) {
  const [parents, setParents] = useState<Parent[]>([]);
  const [form, setForm] = useState<ParentInput>(emptyParent);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Student linking modal state
  const [linkingParent, setLinkingParent] = useState<Parent | null>(null);
  const [linkedStudents, setLinkedStudents] = useState<LinkedStudent[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [linkingBusy, setLinkingBusy] = useState(false);

  const load = async () => {
    try {
      setParents(await parentApi.list(token));
    } catch (err: any) {
      setError(err?.message || 'Unable to load parents');
    }
  };

  useEffect(() => {
    void load();
  }, [token]);

  useEffect(() => {
    if (!selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await parentApi.update(token, editingId, form);
      else await parentApi.create(token, form);
      setForm(emptyParent);
      setEditingId(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Unable to save parent');
    }
  };

  const openLinkModal = async (parent: Parent) => {
    setLinkingParent(parent);
    setError('');
    try {
      setLinkedStudents(await parentApi.listStudents(token, parent.id));
    } catch (err: any) {
      setError(err?.message || 'Unable to load linked students');
    }
  };

  const handleLinkStudent = async () => {
    if (!linkingParent || !selectedStudentId) return;
    setLinkingBusy(true);
    setError('');
    try {
      await parentApi.linkStudent(token, linkingParent.id, selectedStudentId);
      setLinkedStudents(await parentApi.listStudents(token, linkingParent.id));
    } catch (err: any) {
      setError(err?.message || 'Unable to link student');
    } finally {
      setLinkingBusy(false);
    }
  };

  const handleUnlinkStudent = async (studentId: string) => {
    if (!linkingParent) return;
    setLinkingBusy(true);
    setError('');
    try {
      await parentApi.unlinkStudent(token, linkingParent.id, studentId);
      setLinkedStudents((prev) => prev.filter((s) => s.id !== studentId));
    } catch (err: any) {
      setError(err?.message || 'Unable to unlink student');
    } finally {
      setLinkingBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Parents &amp; Guardians</h2>
          <p className="muted">Maintain guardian contact records and link them to students.</p>
        </div>
      </div>

      {error && <div className="alert">{error}</div>}

      <form className="card form-grid" onSubmit={handleSubmit}>
        <label>
          Full Name *
          <input
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
        </label>
        <label>
          Relationship
          <select
            value={form.relationship}
            onChange={(e) => setForm({ ...form, relationship: e.target.value })}
          >
            <option value="FATHER">Father</option>
            <option value="MOTHER">Mother</option>
            <option value="GUARDIAN">Guardian</option>
          </select>
        </label>
        <label>
          Phone *
          <input
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </label>
        <label>
          Email
          <input
            type="email"
            value={form.email ?? ''}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label>
          Occupation
          <input
            value={form.occupation ?? ''}
            onChange={(e) => setForm({ ...form, occupation: e.target.value })}
          />
        </label>
        <label>
          Address
          <input
            value={form.address ?? ''}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </label>
        <div className="actions">
          <button type="submit" className="primary">
            {editingId ? 'Update Parent' : 'Add Parent'}
          </button>
          {editingId && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditingId(null);
                setForm(emptyParent);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NAME</th>
                <th>RELATIONSHIP</th>
                <th>PHONE</th>
                <th>EMAIL</th>
                <th>STATUS</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {parents.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.fullName}</b>
                  </td>
                  <td>{p.relationship}</td>
                  <td>{p.phone}</td>
                  <td>{p.email ?? '—'}</td>
                  <td>
                    <span className="status">{p.status}</span>
                  </td>
                  <td className="actions">
                    <button type="button" onClick={() => void openLinkModal(p)}>
                      Students
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setForm({
                          fullName: p.fullName,
                          relationship: p.relationship,
                          email: p.email ?? '',
                          phone: p.phone,
                          occupation: p.occupation ?? '',
                          address: p.address ?? '',
                        });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="danger-text"
                      onClick={() => void parentApi.deactivate(token, p.id).then(load)}
                    >
                      Deactivate
                    </button>
                  </td>
                </tr>
              ))}
              {parents.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted">
                    No parents added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {linkingParent && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setLinkingParent(null);
          }}
        >
          <div className="modal">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">LINKED STUDENTS</p>
                <h2>{linkingParent.fullName}</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setLinkingParent(null)}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                style={{ flex: 1 }}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName ?? ''} ({s.admissionNumber})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="primary"
                disabled={linkingBusy || !selectedStudentId}
                onClick={() => void handleLinkStudent()}
              >
                Link
              </button>
            </div>

            {linkedStudents.length === 0 ? (
              <p className="muted">No students linked yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>STUDENT</th>
                      <th>ADMISSION NO.</th>
                      <th>CLASS</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {linkedStudents.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <b>{s.fullName}</b>
                        </td>
                        <td>{s.admissionNumber}</td>
                        <td>
                          {s.className ?? '—'} {s.sectionName ?? ''}
                        </td>
                        <td className="actions">
                          <button
                            type="button"
                            className="danger-text"
                            disabled={linkingBusy}
                            onClick={() => void handleUnlinkStudent(s.id)}
                          >
                            Unlink
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="primary"
                onClick={() => setLinkingParent(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}