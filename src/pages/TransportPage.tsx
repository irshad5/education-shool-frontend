import React, { FormEvent, useEffect, useState } from 'react';
import {
  CreateTransportRouteInput,
  Student,
  TransportAssignment,
  TransportRoute,
  assignStudentTransport,
  createTransportRoute,
  getStudents,
  getTransportAssignments,
  getTransportRoutes,
  removeTransportAssignment,
} from '../api';

type Props = {
  token: string;
};

export const TransportPage: React.FC<Props> = ({ token }) => {
  const [routes, setRoutes] = useState<TransportRoute[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [assignments, setAssignments] = useState<TransportAssignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [routeForm, setRouteForm] = useState<CreateTransportRouteInput>({
    routeName: '',
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
    monthlyFee: 1500,
    capacity: 40,
  });

  const [assignForm, setAssignForm] = useState({
    studentId: '',
    pickupStop: '',
  });

  async function loadAll(routeFilter?: string) {
    try {
      const [routeList, studentList, assignmentList] = await Promise.all([
        getTransportRoutes(token),
        getStudents(token),
        getTransportAssignments(token, routeFilter || undefined),
      ]);
      setRoutes(routeList);
      setStudents(studentList);
      setAssignments(assignmentList);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load transport data');
    }
  }

  useEffect(() => {
    void loadAll(selectedRouteId);
  }, [token, selectedRouteId]);

  async function handleCreateRoute(e: FormEvent) {
    e.preventDefault();
    try {
      setError('');
      setNotice('');
      const created = await createTransportRoute(token, {
        ...routeForm,
        monthlyFee: Number(routeForm.monthlyFee),
        capacity: Number(routeForm.capacity),
      });
      setRouteForm({
        routeName: '',
        vehicleNumber: '',
        driverName: '',
        driverPhone: '',
        monthlyFee: 1500,
        capacity: 40,
      });
      setSelectedRouteId(created.id);
      setNotice(`Route "${created.routeName}" created.`);
      await loadAll(created.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to create route');
    }
  }

  async function handleAssign(e: FormEvent) {
    e.preventDefault();
    if (!selectedRouteId) return;
    try {
      setError('');
      setNotice('');
      await assignStudentTransport(token, {
        routeId: selectedRouteId,
        studentId: assignForm.studentId,
        pickupStop: assignForm.pickupStop,
      });
      setAssignForm({ studentId: '', pickupStop: '' });
      setNotice('Student assigned to transport route.');
      await loadAll(selectedRouteId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to assign student');
    }
  }

  async function handleRemove(id: string) {
    try {
      setError('');
      setNotice('');
      await removeTransportAssignment(token, id);
      setNotice('Student removed from route.');
      await loadAll(selectedRouteId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to remove assignment');
    }
  }

  const selectedRoute = routes.find((r) => r.id === selectedRouteId);

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">FLEET & ROUTES</p>
          <h1>Transport</h1>
          <p className="muted">Configure bus routes, vehicles, drivers, and student pickup stops.</p>
        </div>
      </section>

      {error && <div className="alert">{error}</div>}
      {notice && <div className="notice">{notice}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '20px', alignItems: 'start' }}>
        <section className="panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '16px' }}>1. Bus Routes & Vehicles</h2>
          <form className="stack-form" onSubmit={handleCreateRoute}>
            <input
              type="text"
              required
              placeholder="Route name (e.g., Route 1 - Okhla)"
              value={routeForm.routeName}
              onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })}
            />
            <div className="two-col">
              <input
                type="text"
                required
                placeholder="Vehicle no. (DL-01-AB-1234)"
                value={routeForm.vehicleNumber}
                onChange={(e) => setRouteForm({ ...routeForm, vehicleNumber: e.target.value })}
              />
              <input
                type="number"
                required
                min="1"
                placeholder="Capacity (40)"
                value={routeForm.capacity}
                onChange={(e) => setRouteForm({ ...routeForm, capacity: Number(e.target.value) })}
              />
            </div>
            <div className="two-col">
              <input
                type="text"
                required
                placeholder="Driver name"
                value={routeForm.driverName}
                onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })}
              />
              <input
                type="text"
                required
                placeholder="Driver phone"
                value={routeForm.driverPhone}
                onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })}
              />
            </div>
            <input
              type="number"
              required
              min="0"
              step="50"
              placeholder="Monthly fee (₹)"
              value={routeForm.monthlyFee}
              onChange={(e) => setRouteForm({ ...routeForm, monthlyFee: Number(e.target.value) })}
            />
            <button type="submit" className="primary full">
              Add Route
            </button>
          </form>

          {routes.length === 0 ? (
            <p className="muted">No transport routes added yet.</p>
          ) : (
            <ul className="item-list">
              {routes.map((r) => (
                <li
                  key={r.id}
                  className={`list-card ${r.id === selectedRouteId ? 'selected' : ''}`}
                  onClick={() => setSelectedRouteId(r.id === selectedRouteId ? '' : r.id)}
                >
                  <div>
                    <div className="list-title">
                      {r.routeName}
                      <span className="code-badge">{r.vehicleNumber}</span>
                    </div>
                    <small className="muted">
                      Driver: {r.driverName} ({r.driverPhone}) · ₹{Number(r.monthlyFee).toLocaleString('en-IN')}/mo ·{' '}
                      {r.assignedCount}/{r.capacity} seats
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h2 style={{ margin: 0, fontSize: '16px' }}>
              2. Student Assignments {selectedRoute ? `— ${selectedRoute.routeName}` : '(All routes)'}
            </h2>
            {selectedRouteId && (
              <button type="button" className="link-btn" onClick={() => setSelectedRouteId('')}>
                Show all routes
              </button>
            )}
          </div>

          {selectedRoute && (
            <form
              onSubmit={handleAssign}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.5fr 1.5fr auto',
                gap: '10px',
                marginBottom: '20px',
                paddingBottom: '16px',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              <select
                required
                className="search"
                style={{ minWidth: 0 }}
                value={assignForm.studentId}
                onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}
              >
                <option value="">Select student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName ?? ''} (#{s.admissionNumber} · {s.className})
                  </option>
                ))}
              </select>
              <input
                required
                className="search"
                style={{ minWidth: 0 }}
                placeholder="Pickup stop (e.g., Jamia Nagar Gate 4)"
                value={assignForm.pickupStop}
                onChange={(e) => setAssignForm({ ...assignForm, pickupStop: e.target.value })}
              />
              <button type="submit" className="primary">
                Assign
              </button>
            </form>
          )}

          {assignments.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">⏢</div>
              <b>No students assigned</b>
              <p>
                {selectedRoute
                  ? 'Select a student and pickup stop above to assign them to this route.'
                  : 'Select a route on the left to assign students.'}
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>STUDENT</th>
                    <th>ROUTE & VEHICLE</th>
                    <th>PICKUP STOP</th>
                    <th>STATUS</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <b>{a.studentName}</b>
                        <small>
                          Adm #{a.admissionNumber} · {a.className}
                        </small>
                      </td>
                      <td>
                        <b>{a.routeName}</b>
                        <small>{a.vehicleNumber}</small>
                      </td>
                      <td>{a.pickupStop}</td>
                      <td>
                        <span className="badge badge-enrolled">{a.status}</span>
                      </td>
                      <td className="actions">
                        <button className="danger-text" onClick={() => void handleRemove(a.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
};