import { FormEvent, useEffect, useState } from 'react';
import { teacherApi, type Teacher, type TeacherInput } from '../api';

const emptyTeacher: TeacherInput = {
  employeeCode: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  qualification: '',
  subjects: '',
  assignedClass: '',
};

export function TeachersPage({ token }: { token: string }) {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState<TeacherInput>(emptyTeacher);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setTeachers(await teacherApi.list(token));
    } catch (err: any) {
      setError(err?.message || 'Unable to load teachers');
    }
  };

  useEffect(() => {
    void load();
  }, [token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) await teacherApi.update(token, editingId, form);
      else await teacherApi.create(token, form);
      setForm(emptyTeacher);
      setEditingId(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Unable to save teacher');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Teachers</h2>
          <p className="muted">Manage faculty records, subjects, and assigned classes.</p>
        </div>
      </div>

      {error && <div className="alert">{error}</div>}

      <form className="card form-grid" onSubmit={handleSubmit}>
        <label>
          Employee Code *
          <input
            required
            value={form.employeeCode}
            onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
          />
        </label>
        <label>
          First Name *
          <input
            required
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
          />
        </label>
        <label>
          Last Name
          <input
            value={form.lastName ?? ''}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
          />
        </label>
        <label>
          Phone
          <input
            value={form.phone ?? ''}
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
          Subjects
          <input
            value={form.subjects ?? ''}
            onChange={(e) => setForm({ ...form, subjects: e.target.value })}
            placeholder="Math, Science"
          />
        </label>
        <label>
          Assigned Class
          <input
            value={form.assignedClass ?? ''}
            onChange={(e) => setForm({ ...form, assignedClass: e.target.value })}
            placeholder="Class 5 A"
          />
        </label>
        <label>
          Qualification
          <input
            value={form.qualification ?? ''}
            onChange={(e) => setForm({ ...form, qualification: e.target.value })}
          />
        </label>
        <div className="actions">
          <button type="submit" className="primary">
            {editingId ? 'Update Teacher' : 'Add Teacher'}
          </button>
          {editingId && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setEditingId(null);
                setForm(emptyTeacher);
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
                <th>CODE</th>
                <th>NAME</th>
                <th>SUBJECTS</th>
                <th>CLASS</th>
                <th>PHONE</th>
                <th>STATUS</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {teachers.map((t) => (
                <tr key={t.id}>
                  <td>{t.employeeCode}</td>
                  <td>
                    <b>
                      {t.firstName} {t.lastName ?? ''}
                    </b>
                  </td>
                  <td>{t.subjects ?? '—'}</td>
                  <td>{t.assignedClass ?? '—'}</td>
                  <td>{t.phone ?? '—'}</td>
                  <td>
                    <span className="status">{t.status}</span>
                  </td>
                  <td className="actions">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(t.id);
                        setForm({
                          employeeCode: t.employeeCode,
                          firstName: t.firstName,
                          lastName: t.lastName ?? '',
                          email: t.email ?? '',
                          phone: t.phone ?? '',
                          qualification: t.qualification ?? '',
                          subjects: t.subjects ?? '',
                          assignedClass: t.assignedClass ?? '',
                        });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="danger-text"
                      onClick={() => void teacherApi.deactivate(token, t.id).then(load)}
                    >
                      Deactivate
                    </button>
                  </td>
                </tr>
              ))}
              {teachers.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted">
                    No teachers added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}