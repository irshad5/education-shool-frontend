import React, { useEffect, useState } from 'react';
import {
  AcademicYear,
  ClassSection,
  createAcademicYear,
  createClass,
  createSection,
  getAcademicYears,
  getClasses,
  getSections,
  SchoolClass,
  setCurrentAcademicYear,
} from '../api';

type Props = {
  token: string;
};

export const AcademicStructurePage: React.FC<Props> = ({ token }) => {
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [sections, setSections] = useState<ClassSection[]>([]);
  const [error, setError] = useState<string | null>(null);

  // New Academic Year form
  const [yearName, setYearName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [setAsCurrent, setSetAsCurrent] = useState(true);

  // New Class form
  const [className, setClassName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [sortOrder, setSortOrder] = useState(1);

  // New Section form
  const [sectionName, setSectionName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [capacity, setCapacity] = useState(40);

  const loadYears = async () => {
    try {
      setError(null);
      const data = await getAcademicYears(token);
      setYears(data);
      if (data.length > 0 && !selectedYearId) {
        const active = data.find((y) => y.current) || data[0];
        setSelectedYearId(active.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic years');
    }
  };

  const loadClasses = async (yearId: string) => {
    if (!yearId) {
      setClasses([]);
      setSelectedClassId('');
      return;
    }
    try {
      const data = await getClasses(token, yearId);
      setClasses(data);
      setSelectedClassId(data[0]?.id || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load classes');
    }
  };

  const loadSections = async (clsId: string) => {
    if (!clsId) {
      setSections([]);
      return;
    }
    try {
      const data = await getSections(token, clsId);
      setSections(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sections');
    }
  };

  useEffect(() => {
    void loadYears();
  }, [token]);

  useEffect(() => {
    void loadClasses(selectedYearId);
  }, [selectedYearId]);

  useEffect(() => {
    void loadSections(selectedClassId);
  }, [selectedClassId]);

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      const created = await createAcademicYear(token, {
        name: yearName,
        startDate,
        endDate,
        setAsCurrent,
      });
      setYearName('');
      setStartDate('');
      setEndDate('');
      await loadYears();
      setSelectedYearId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create academic year');
    }
  };

  const handleSetCurrentYear = async (yearId: string) => {
    try {
      setError(null);
      await setCurrentAcademicYear(token, yearId);
      await loadYears();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update active year');
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedYearId) return;
    try {
      setError(null);
      const created = await createClass(token, {
        academicYearId: selectedYearId,
        name: className,
        code: classCode || null,
        sortOrder: Number(sortOrder),
      });
      setClassName('');
      setClassCode('');
      await loadClasses(selectedYearId);
      setSelectedClassId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create class');
    }
  };

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) return;
    try {
      setError(null);
      await createSection(token, {
        classId: selectedClassId,
        name: sectionName,
        roomNumber: roomNumber || null,
        capacity: Number(capacity),
      });
      setSectionName('');
      setRoomNumber('');
      await loadSections(selectedClassId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create section');
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">ACADEMIC SETUP</p>
          <h1>Classes &amp; Sections</h1>
          <p className="muted">Configure academic sessions, classes/grades, and sections for your school.</p>
        </div>
      </section>

      {error && <div className="alert">{error}</div>}

      <div className="academic-grid">
        {/* Column 1: Academic Years */}
        <section className="panel">
          <h2>1. Academic Years</h2>
          <form onSubmit={handleCreateYear} className="stack-form">
            <input
              type="text"
              required
              placeholder="Session name (e.g., 2026-2027)"
              value={yearName}
              onChange={(e) => setYearName(e.target.value)}
            />
            <div className="two-col">
              <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={setAsCurrent}
                onChange={(e) => setSetAsCurrent(e.target.checked)}
              />
              <span>Set as current active academic year</span>
            </label>
            <button type="submit" className="primary full">
              Add Academic Year
            </button>
          </form>

          <ul className="item-list">
            {years.map((y) => (
              <li
                key={y.id}
                onClick={() => setSelectedYearId(y.id)}
                className={`list-card ${selectedYearId === y.id ? 'selected' : ''}`}
              >
                <div>
                  <div className="list-title">
                    {y.name}
                    {y.current && <span className="status">Current</span>}
                  </div>
                  <small className="muted">
                    {y.startDate} to {y.endDate}
                  </small>
                </div>
                {!y.current && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleSetCurrentYear(y.id);
                    }}
                  >
                    Set Current
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Column 2: Classes */}
        <section className="panel">
          <h2>2. Classes / Grades</h2>
          <form onSubmit={handleCreateClass} className="stack-form">
            <input
              type="text"
              required
              disabled={!selectedYearId}
              placeholder={selectedYearId ? 'Class name (e.g., Grade 10)' : 'Select an academic year first'}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            />
            <div className="two-col">
              <input
                type="text"
                disabled={!selectedYearId}
                placeholder="Code (e.g., G10)"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
              />
              <input
                type="number"
                disabled={!selectedYearId}
                min={0}
                placeholder="Order"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
              />
            </div>
            <button type="submit" disabled={!selectedYearId} className="primary full">
              Add Class
            </button>
          </form>

          <ul className="item-list">
            {classes.map((c) => (
              <li
                key={c.id}
                onClick={() => setSelectedClassId(c.id)}
                className={`list-card ${selectedClassId === c.id ? 'selected' : ''}`}
              >
                <span className="list-title">{c.name}</span>
                {c.code && <span className="code-badge">{c.code}</span>}
              </li>
            ))}
          </ul>
        </section>

        {/* Column 3: Sections */}
        <section className="panel">
          <h2>3. Sections</h2>
          <form onSubmit={handleCreateSection} className="stack-form">
            <input
              type="text"
              required
              disabled={!selectedClassId}
              placeholder={selectedClassId ? 'Section name (e.g., Section A)' : 'Select a class first'}
              value={sectionName}
              onChange={(e) => setSectionName(e.target.value)}
            />
            <div className="two-col">
              <input
                type="text"
                disabled={!selectedClassId}
                placeholder="Room (e.g., B-101)"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
              />
              <input
                type="number"
                required
                disabled={!selectedClassId}
                min={1}
                placeholder="Capacity"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
              />
            </div>
            <button type="submit" disabled={!selectedClassId} className="primary full">
              Add Section
            </button>
          </form>

          <ul className="item-list">
            {sections.map((s) => (
              <li key={s.id} className="list-card">
                <div>
                  <div className="list-title">{s.name}</div>
                  <small className="muted">
                    {s.roomNumber ? `Room ${s.roomNumber} · ` : ''}Max {s.capacity} students
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
};