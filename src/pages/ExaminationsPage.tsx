import React, { FormEvent, useEffect, useState } from 'react';
import {
  CreateExamInput,
  Exam,
  ExamResult,
  RecordExamResultInput,
  Student,
  createExam,
  getExamResults,
  getExams,
  getStudents,
  recordExamResult,
} from '../api';

type Props = {
  token: string;
};

export const ExaminationsPage: React.FC<Props> = ({ token }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [results, setResults] = useState<ExamResult[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [examForm, setExamForm] = useState<CreateExamInput>({
    name: '',
    term: 'Term 1',
    className: '',
    examDate: new Date().toISOString().slice(0, 10),
    maxMarks: 100,
    passingMarks: 33,
  });

  const [resultForm, setResultForm] = useState<RecordExamResultInput>({
    studentId: '',
    subject: '',
    marksObtained: 0,
    remarks: '',
  });

  async function loadInitial() {
    try {
      const [examList, studentList] = await Promise.all([getExams(token), getStudents(token)]);
      setExams(examList);
      setStudents(studentList);
      if (examList.length > 0 && !selectedExamId) {
        setSelectedExamId(examList[0].id);
      }
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load examinations');
    }
  }

  async function loadResults(examId: string) {
    if (!examId) {
      setResults([]);
      return;
    }
    try {
      setResults(await getExamResults(token, examId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load exam results');
    }
  }

  useEffect(() => {
    void loadInitial();
  }, [token]);

  useEffect(() => {
    void loadResults(selectedExamId);
  }, [selectedExamId]);

  async function handleCreateExam(e: FormEvent) {
    e.preventDefault();
    try {
      setError('');
      setNotice('');
      const created = await createExam(token, {
        ...examForm,
        maxMarks: Number(examForm.maxMarks),
        passingMarks: Number(examForm.passingMarks),
      });
      setExamForm({
        name: '',
        term: 'Term 1',
        className: '',
        examDate: new Date().toISOString().slice(0, 10),
        maxMarks: 100,
        passingMarks: 33,
      });
      setExams((prev) => [created, ...prev]);
      setSelectedExamId(created.id);
      setNotice(`Exam "${created.name}" created.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to create exam');
    }
  }

  async function handleRecordResult(e: FormEvent) {
    e.preventDefault();
    if (!selectedExamId) return;
    try {
      setError('');
      setNotice('');
      await recordExamResult(token, selectedExamId, {
        ...resultForm,
        marksObtained: Number(resultForm.marksObtained),
      });
      setResultForm({ studentId: '', subject: '', marksObtained: 0, remarks: '' });
      setNotice('Marks saved.');
      await loadResults(selectedExamId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to record marks');
    }
  }

  
const selectedExam = exams.find((ex) => ex.id === selectedExamId);

const classStudents = selectedExam
  ? students.filter(
      (s) =>
        s.className?.trim().toLowerCase() ===
        selectedExam.className?.trim().toLowerCase()
    )
  : students;

const studentOptions =
  classStudents.length > 0 ? classStudents : students;

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">ASSESSMENTS & GRADING</p>
          <h1>Examinations</h1>
          <p className="muted">Schedule exams and record subject-wise student marks and grades.</p>
        </div>
      </section>

      {error && <div className="alert">{error}</div>}
      {notice && <div className="notice">{notice}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '20px', alignItems: 'start' }}>
        <section className="panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '16px' }}>1. Exam Schedules</h2>
          <form className="stack-form" onSubmit={handleCreateExam}>
            <input
              type="text"
              required
              placeholder="Exam name (e.g., Mid-Term 2026)"
              value={examForm.name}
              onChange={(e) => setExamForm({ ...examForm, name: e.target.value })}
            />
            <div className="two-col">
              <input
                type="text"
                placeholder="Term (e.g., Term 1)"
                value={examForm.term ?? ''}
                onChange={(e) => setExamForm({ ...examForm, term: e.target.value })}
              />
              <input
                type="text"
                required
                placeholder="Class (e.g., 1 or KG)"
                value={examForm.className}
                onChange={(e) => setExamForm({ ...examForm, className: e.target.value })}
              />
            </div>
            <input
              type="date"
              required
              value={examForm.examDate}
              onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })}
            />
            <div className="two-col">
              <input
                type="number"
                required
                min="1"
                placeholder="Max marks (100)"
                value={examForm.maxMarks}
                onChange={(e) => setExamForm({ ...examForm, maxMarks: Number(e.target.value) })}
              />
              <input
                type="number"
                required
                min="0"
                placeholder="Pass marks (33)"
                value={examForm.passingMarks}
                onChange={(e) => setExamForm({ ...examForm, passingMarks: Number(e.target.value) })}
              />
            </div>
            <button type="submit" className="primary full">
              Add Exam
            </button>
          </form>

          {exams.length === 0 ? (
            <p className="muted">No exams scheduled yet.</p>
          ) : (
            <ul className="item-list">
              {exams.map((ex) => (
                <li
                  key={ex.id}
                  className={`list-card ${ex.id === selectedExamId ? 'selected' : ''}`}
                  onClick={() => setSelectedExamId(ex.id)}
                >
                  <div>
                    <div className="list-title">
                      {ex.name}
                      <span className="code-badge">{ex.className}</span>
                    </div>
                    <small className="muted">
                      {ex.term ? `${ex.term} · ` : ''}
                      {ex.examDate} · Max {ex.maxMarks}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '16px' }}>
            2. Marks & Results {selectedExam ? `— ${selectedExam.name} (${selectedExam.className})` : ''}
          </h2>

          {!selectedExam ? (
            <div className="empty">
              <div className="empty-icon">☆</div>
              <b>Select or create an exam</b>
              <p>Choose an exam on the left to record and review student marks.</p>
            </div>
          ) : (
            <>
              <form
                onSubmit={handleRecordResult}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 1.5fr 1fr auto',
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
                  value={resultForm.studentId}
                  onChange={(e) => setResultForm({ ...resultForm, studentId: e.target.value })}
                >
                  <option value="">Select student</option>
                  {studentOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName ?? ''} (#{s.admissionNumber})
                    </option>
                  ))}
                </select>
                <input
                  required
                  className="search"
                  style={{ minWidth: 0 }}
                  placeholder="Subject (e.g., Mathematics)"
                  value={resultForm.subject}
                  onChange={(e) => setResultForm({ ...resultForm, subject: e.target.value })}
                />
                <input
                  required
                  type="number"
                  min="0"
                  max={selectedExam.maxMarks}
                  step="0.5"
                  className="search"
                  style={{ minWidth: 0 }}
                  placeholder={`Marks / ${selectedExam.maxMarks}`}
                  value={resultForm.marksObtained || ''}
                  onChange={(e) => setResultForm({ ...resultForm, marksObtained: Number(e.target.value) })}
                />
                <button type="submit" className="primary">
                  Save Marks
                </button>
              </form>

              {results.length === 0 ? (
                <div className="empty">
                  <b>No marks recorded yet</b>
                  <p>Enter a student, subject, and marks above to generate results.</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>STUDENT</th>
                        <th>SUBJECT</th>
                        <th>MARKS</th>
                        <th>GRADE</th>
                        <th>RESULT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <b>{r.studentName}</b>
                            <small>Adm #{r.admissionNumber}</small>
                          </td>
                          <td>{r.subject}</td>
                          <td>
                            {r.marksObtained} / {r.maxMarks}
                          </td>
                          <td>
                            <span className="code-badge">{r.grade}</span>
                          </td>
                          <td>
                            <span className={`badge ${r.passed ? 'badge-enrolled' : 'badge-rejected'}`}>
                              {r.passed ? 'PASS' : 'FAIL'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
};