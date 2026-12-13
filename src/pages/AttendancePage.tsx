import React, { useEffect, useMemo, useState } from 'react';
import { AttendanceEntry, AttendanceStatus, getAttendance, saveBulkAttendance } from '../api';

type Props = {
  token: string;
};

export const AttendancePage: React.FC<Props> = ({ token }) => {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [classFilter, setClassFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load(targetDate: string) {
    setLoading(true);
    try {
      const list = await getAttendance(token, targetDate);
      setEntries(list);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load attendance');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(date);
  }, [token, date]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      if (e.className) set.add(e.className);
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [entries]);

  const filtered = useMemo(
    () => (classFilter === 'ALL' ? entries : entries.filter((e) => e.className === classFilter)),
    [entries, classFilter]
  );

  function updateStatus(studentId: string, status: AttendanceStatus) {
    setEntries((prev) =>
      prev.map((item) => (item.studentId === studentId ? { ...item, status } : item))
    );
  }

  function updateRemarks(studentId: string, remarks: string) {
    setEntries((prev) =>
      prev.map((item) => (item.studentId === studentId ? { ...item, remarks } : item))
    );
  }

  function markAllFiltered(status: AttendanceStatus) {
    const visibleIds = new Set(filtered.map((f) => f.studentId));
    setEntries((prev) =>
      prev.map((item) => (visibleIds.has(item.studentId) ? { ...item, status } : item))
    );
  }

  async function handleSave() {
    if (filtered.length === 0) return;
    setSaving(true);
    try {
      setError('');
      setNotice('');
      const updated = await saveBulkAttendance(
        token,
        date,
        filtered.map((f) => ({
          studentId: f.studentId,
          status: f.status,
          remarks: f.remarks ?? undefined,
        }))
      );
      setEntries(updated);
      setNotice(`Attendance saved for ${date}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save attendance');
    } finally {
      setSaving(false);
    }
  }

  const presentCount = filtered.filter((e) => e.status === 'PRESENT').length;
  const absentCount = filtered.filter((e) => e.status === 'ABSENT').length;
  const lateOrExcusedCount = filtered.filter((e) => e.status === 'LATE' || e.status === 'EXCUSED').length;

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">DAILY ATTENDANCE</p>
          <h1>Attendance</h1>
          <p className="muted">Mark and review daily student attendance by date and class.</p>
        </div>
        <button className="primary" disabled={saving || filtered.length === 0} onClick={() => void handleSave()}>
          {saving ? 'Saving…' : 'Save attendance'}
        </button>
      </section>

      {error && <div className="alert">{error}</div>}
      {notice && <div className="notice">{notice}</div>}

      <section className="stats-grid">
        <div className="stat-card">
          <span>Present</span>
          <strong>{presentCount}</strong>
          <small>Out of {filtered.length} students</small>
        </div>
        <div className="stat-card">
          <span>Absent</span>
          <strong>{absentCount}</strong>
          <small>Marked absent on {date}</small>
        </div>
        <div className="stat-card">
          <span>Late / Excused</span>
          <strong>{lateOrExcusedCount}</strong>
          <small>Partial or excused absence</small>
        </div>
      </section>

      <section className="panel">
        <div className="panel-toolbar">
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="date"
              className="search"
              style={{ minWidth: '170px' }}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <select
              className="search"
              style={{ minWidth: '170px' }}
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c === 'ALL' ? 'All classes' : `Class ${c}`}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="secondary" onClick={() => markAllFiltered('PRESENT')}>
              Mark all present
            </button>
            <button type="button" className="secondary" onClick={() => markAllFiltered('ABSENT')}>
              Mark all absent
            </button>
          </div>
        </div>

        {loading ? (
          <div className="empty">Loading attendance sheet…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">🕒</div>
            <b>No active students found</b>
            <p>Add students in the Students module before recording attendance.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>STUDENT</th>
                  <th>ADMISSION NO.</th>
                  <th>CLASS</th>
                  <th>STATUS</th>
                  <th>REMARKS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.studentId}>
                    <td>
                      <b>{row.studentName}</b>
                    </td>
                    <td>{row.admissionNumber}</td>
                    <td>
                      {row.className} {row.sectionName ?? ''}
                    </td>
                    <td>
                      <select
                        className="search"
                        style={{ minWidth: '130px', padding: '6px 10px' }}
                        value={row.status}
                        onChange={(e) => updateStatus(row.studentId, e.target.value as AttendanceStatus)}
                      >
                        <option value="PRESENT">Present</option>
                        <option value="ABSENT">Absent</option>
                        <option value="LATE">Late</option>
                        <option value="EXCUSED">Excused</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="search"
                        style={{ minWidth: '180px', padding: '6px 10px' }}
                        placeholder="Optional note..."
                        value={row.remarks ?? ''}
                        onChange={(e) => updateRemarks(row.studentId, e.target.value)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
};