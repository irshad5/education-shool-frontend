import { useEffect, useState } from 'react';
import {
  certificateApi,
  type CertificateResponse,
  type CertificateType,
  type CertificateVerificationResponse,
  type Student,
} from '../api';

type Props = {
  token: string;
  schoolName: string;
  students: Student[];
};

export function CertificatesPage({ token, schoolName, students }: Props) {
  const [certs, setCerts] = useState<CertificateResponse[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '');
  const [activeType, setActiveType] = useState<CertificateType>('EXAM_COMPLETION');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [courseOrExamTitle, setCourseOrExamTitle] = useState('Annual Examination');
  const [gradeOrPercentage, setGradeOrPercentage] = useState('');
  const [resultStatus, setResultStatus] = useState('PASSED');
  const [purpose, setPurpose] = useState('');
  const [remarks, setRemarks] = useState('');
  const [forceOverride, setForceOverride] = useState(false);

  // Transfer / TC fields
  const [reasonForLeaving, setReasonForLeaving] = useState('');
  const [conduct, setConduct] = useState('Good');
  const [lastAttendanceDate, setLastAttendanceDate] = useState('');
  const [promotedToClass, setPromotedToClass] = useState('');

  const [previewCert, setPreviewCert] = useState<CertificateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Public verification widget state
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<CertificateVerificationResponse | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const loadCertificates = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await certificateApi.list(token);
      setCerts(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load certificates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCertificates();
  }, [token]);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    setSubmitting(true);
    setError(null);
    try {
      let created: CertificateResponse;

      if (activeType === 'EXAM_COMPLETION') {
        created = await certificateApi.issueExamCompletion(token, {
          studentId: selectedStudentId,
          academicYear: academicYear.trim() || undefined,
          courseOrExamTitle: courseOrExamTitle.trim() || undefined,
          gradeOrPercentage: gradeOrPercentage.trim() || undefined,
          resultStatus,
          purpose: purpose.trim() || undefined,
          remarks: remarks.trim() || undefined,
        });
      } else if (activeType === 'FEE_CLEARANCE') {
        created = await certificateApi.issueFeeClearance(token, {
          studentId: selectedStudentId,
          academicYear: academicYear.trim() || undefined,
          purpose: purpose.trim() || undefined,
          remarks: remarks.trim() || undefined,
          forceOverride,
        });
      } else if (activeType === 'TRANSFER_TC') {
        created = await certificateApi.issueTransferTc(token, {
          studentId: selectedStudentId,
          academicYear: academicYear.trim() || '2026-2027',
          forceOverride,
          reasonForLeaving: reasonForLeaving.trim() || purpose.trim() || undefined,
          conduct: conduct.trim() || undefined,
          lastAttendanceDate: lastAttendanceDate.trim() || undefined,
          promotedToClass: promotedToClass.trim() || undefined,
          remarks: remarks.trim() || undefined,
        });
      } else {
        created = await certificateApi.issueBonafide(token, {
          studentId: selectedStudentId,
          academicYear: academicYear.trim() || '2026-2027',
          purpose: purpose.trim() || undefined,
          remarks: remarks.trim() || undefined,
        });
      }

      setCerts((prev) => [created, ...prev]);
      setPreviewCert(created);
    } catch (err: any) {
      setError(err?.message || 'Could not issue certificate');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (cert: CertificateResponse) => {
    const reason = window.prompt('Optional revocation reason:', 'Issued in error');
    if (reason === null) return;
    setRevokingId(cert.id);
    setError(null);
    try {
      const updated = await certificateApi.revoke(token, cert.id, reason.trim() || undefined);
      setCerts((prev) => prev.map((item) => (item.id === cert.id ? updated : item)));
      if (previewCert?.id === cert.id) setPreviewCert(updated);
    } catch (err: any) {
      setError(err?.message || 'Could not revoke certificate');
    } finally {
      setRevokingId(null);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCodeInput.trim()) return;
    setVerifying(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const result = await certificateApi.verifyCode(verifyCodeInput);
      setVerifyResult(result);
    } catch (err: any) {
      setVerifyError(err?.message || 'Certificate verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const printCertificate = (cert: CertificateResponse) => {
    const headingSchool = (cert.schoolName || schoolName || 'School').trim();

    let docTitle = 'Certificate of Exam / Course Completion';
    let bodyCopy = `This is to certify that <strong>${cert.studentName}</strong>
      (Admission No: <strong>${cert.admissionNumber}</strong>, Class: <strong>${cert.className}</strong>,
      Guardian: <strong>${cert.guardianName}</strong>) has completed
      <strong>${cert.courseOrExamTitle || cert.title}</strong>
      ${cert.academicYear ? `for academic year <strong>${cert.academicYear}</strong>` : ''}
      with status <strong>${cert.resultStatus || 'COMPLETED'}</strong>
      ${cert.gradeOrPercentage ? `(${cert.gradeOrPercentage})` : ''}.`;

    if (cert.certificateType === 'FEE_CLEARANCE') {
      docTitle = 'Fee Clearance / No-Dues Certificate';
      bodyCopy = `This is to certify that <strong>${cert.studentName}</strong>
        (Admission No: <strong>${cert.admissionNumber}</strong>, Class: <strong>${cert.className}</strong>,
        Guardian: <strong>${cert.guardianName}</strong>) has no pending fee dues
        ${cert.academicYear ? `for academic year <strong>${cert.academicYear}</strong>` : ''}
        (Recorded pending snapshot: <strong>₹${Number(cert.feeSnapshotPending ?? 0).toLocaleString('en-IN')}</strong>).`;
    } else if (cert.certificateType === 'TRANSFER_TC') {
      docTitle = 'Transfer Certificate (TC)';
      bodyCopy = `This is to certify that <strong>${cert.studentName}</strong>
        (Admission No: <strong>${cert.admissionNumber}</strong>, Class: <strong>${cert.className}</strong>,
        Guardian: <strong>${cert.guardianName}</strong>) was enrolled in this institution
        ${cert.academicYear ? `for academic year <strong>${cert.academicYear}</strong>` : ''}
        ${cert.purpose ? `— Reason: <strong>${cert.purpose}</strong>` : ''}.`;
    } else if (cert.certificateType === 'BONAFIDE') {
      docTitle = 'Bonafide Certificate';
      bodyCopy = `This is to certify that <strong>${cert.studentName}</strong>
        (Admission No: <strong>${cert.admissionNumber}</strong>, Class: <strong>${cert.className}</strong>,
        Guardian: <strong>${cert.guardianName}</strong>) is a bonafide student of this institution
        ${cert.academicYear ? `for academic year <strong>${cert.academicYear}</strong>` : ''}
        ${cert.purpose ? `for <strong>${cert.purpose}</strong>` : ''}.`;
    }

    const revokedBanner = cert.revoked
      ? `<div style="color:#b91c1c;font-weight:700;margin-bottom:12px;">REVOKED CERTIFICATE</div>`
      : '';

    const win = window.open('', '_blank', 'width=900,height=650');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>${cert.certificateNumber}</title>
          <style>
            body { font-family: Georgia, serif; padding: 40px; color: #111827; }
            .frame { border: 3px double #1e293b; padding: 36px; text-align: center; }
            .school { font-size: 26px; font-weight: 700; letter-spacing: 0.04em; }
            .sub { font-size: 12px; color: #64748b; margin-top: 4px; }
            .heading { font-size: 20px; margin: 28px 0 16px; text-transform: uppercase; text-decoration: underline; }
            .body { font-size: 16px; line-height: 1.8; margin: 18px auto; max-width: 680px; }
            .meta { display: flex; justify-content: space-between; margin-top: 48px; font-size: 13px; }
          </style>
        </head>
        <body>
          <div class="frame">
            ${revokedBanner}
            <div class="school">${headingSchool}</div>
            <div class="sub">Issued via EduNexa · Ref: ${cert.certificateNumber}</div>
            <div class="heading">${docTitle}</div>
            <p class="body">${bodyCopy}</p>
            <div class="meta">
              <div>Verification Code: <strong>${cert.verificationCode}</strong></div>
              <div>Authorized Signatory</div>
            </div>
          </div>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Certificates</h2>
          <p className="muted">
            Issue, verify, and print Exam Completion, Fee Clearance, Transfer (TC), and Bonafide certificates.
          </p>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <form className="card form-grid" onSubmit={handleIssue}>
        <div className="field">
          <label>Certificate Type</label>
          <select
            value={activeType}
            onChange={(e) => setActiveType(e.target.value as CertificateType)}
          >
            <option value="EXAM_COMPLETION">Exam / Course Completion</option>
            <option value="FEE_CLEARANCE">Fee Clearance (No Dues)</option>
            <option value="TRANSFER_TC">Transfer Certificate (TC)</option>
            <option value="BONAFIDE">Bonafide Certificate</option>
          </select>
        </div>

        <div className="field">
          <label>Student</label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            required
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName ?? ''} ({s.admissionNumber})
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Academic Year</label>
          <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} />
        </div>

        {activeType === 'EXAM_COMPLETION' && (
          <>
            <div className="field">
              <label>Course / Exam Title</label>
              <input
                value={courseOrExamTitle}
                onChange={(e) => setCourseOrExamTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Grade / Percentage</label>
              <input
                value={gradeOrPercentage}
                onChange={(e) => setGradeOrPercentage(e.target.value)}
                placeholder="e.g. A+ / 91%"
              />
            </div>
            <div className="field">
              <label>Result Status</label>
              <select value={resultStatus} onChange={(e) => setResultStatus(e.target.value)}>
                <option value="PASSED">PASSED</option>
                <option value="DISTINCTION">DISTINCTION</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
          </>
        )}

        {activeType === 'TRANSFER_TC' && (
          <>
            <div className="field">
              <label>Reason for Leaving</label>
              <input
                value={reasonForLeaving}
                onChange={(e) => setReasonForLeaving(e.target.value)}
                placeholder="e.g. Parent transfer"
              />
            </div>
            <div className="field">
              <label>Conduct</label>
              <input
                value={conduct}
                onChange={(e) => setConduct(e.target.value)}
                placeholder="Good"
              />
            </div>
            <div className="field">
              <label>Last Attendance Date</label>
              <input
                type="date"
                value={lastAttendanceDate}
                onChange={(e) => setLastAttendanceDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Promoted / Next Class</label>
              <input
                value={promotedToClass}
                onChange={(e) => setPromotedToClass(e.target.value)}
                placeholder="e.g. Class 6"
              />
            </div>
          </>
        )}

        {(activeType === 'FEE_CLEARANCE' || activeType === 'TRANSFER_TC') && (
          <div className="field checkbox-field">
            <label>
              <input
                type="checkbox"
                checked={forceOverride}
                onChange={(e) => setForceOverride(e.target.checked)}
              />
              Override pending fee balance (Admin)
            </label>
          </div>
        )}

        <div className="field">
          <label>Purpose</label>
          <input
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder={activeType === 'BONAFIDE' ? 'e.g. Bank account / Passport' : ''}
          />
        </div>

        <div className="field">
          <label>Remarks</label>
          <input value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </div>

        <div className="actions">
          <button type="submit" className="btn primary" disabled={submitting}>
            {submitting ? 'Issuing...' : 'Issue Certificate'}
          </button>
        </div>
      </form>

      <div className="card">
        <h3>Issued Certificates</h3>
        {loading ? (
          <p className="muted">Loading...</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Number</th>
                <th>Type</th>
                <th>Student</th>
                <th>Issued</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {certs.map((c) => (
                <tr key={c.id}>
                  <td>{c.certificateNumber}</td>
                  <td>{c.certificateType}</td>
                  <td>
                    {c.studentName} ({c.admissionNumber})
                  </td>
                  <td>{new Date(c.issuedAt).toLocaleDateString()}</td>
                  <td>
                    <span className="status">{c.revoked ? 'REVOKED' : 'ACTIVE'}</span>
                  </td>
                  <td>
                    <button type="button" className="btn" onClick={() => setPreviewCert(c)}>
                      Preview
                    </button>{' '}
                    <button type="button" className="btn" onClick={() => printCertificate(c)}>
                      Print / Save PDF
                    </button>{' '}
                    {!c.revoked && (
                      <button
                        type="button"
                        className="btn danger-text"
                        disabled={revokingId === c.id}
                        onClick={() => void handleRevoke(c)}
                      >
                        {revokingId === c.id ? 'Revoking...' : 'Revoke'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {certs.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted">
                    No certificates issued yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <form className="card form-grid" onSubmit={handleVerify}>
        <div className="field">
          <label>Public Certificate Verification Code</label>
          <input
            value={verifyCodeInput}
            onChange={(e) => setVerifyCodeInput(e.target.value)}
            placeholder="e.g. 9F4A2C1B8E0D"
          />
        </div>
        <div className="actions">
          <button type="submit" className="btn" disabled={verifying}>
            {verifying ? 'Verifying...' : 'Verify Certificate'}
          </button>
        </div>
        {verifyError && (
          <div className="alert error" style={{ gridColumn: '1 / -1' }}>
            {verifyError}
          </div>
        )}
        {verifyResult && (
          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <strong>{verifyResult.valid ? 'VALID CERTIFICATE' : 'REVOKED CERTIFICATE'}</strong> —{' '}
            {verifyResult.certificateNumber} ({verifyResult.certificateType}) for{' '}
            <strong>{verifyResult.studentName}</strong> ({verifyResult.admissionNumber},{' '}
            {verifyResult.academicYear})
          </div>
        )}
      </form>

      {previewCert && (
        <div className="modal-backdrop" onClick={() => setPreviewCert(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="muted">{previewCert.certificateNumber}</div>
                <h3>{(previewCert.schoolName || schoolName || 'School').trim()}</h3>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => printCertificate(previewCert)}
                >
                  Print / Save PDF
                </button>
                <button type="button" className="btn" onClick={() => setPreviewCert(null)}>
                  ×
                </button>
              </div>
            </div>
            <p className="mt-4">
              <strong>{previewCert.studentName}</strong> ({previewCert.admissionNumber},{' '}
              {previewCert.className}) — <strong>{previewCert.title}</strong>
            </p>
            <p className="muted">
              Status: {previewCert.revoked ? 'REVOKED' : 'ACTIVE'} · Verification:{' '}
              {previewCert.verificationCode}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}