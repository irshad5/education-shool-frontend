import React, { useState } from 'react';
import { LoginResponse, registerSchool } from '../api';

type Props = {
  onSuccess: (session: { token: string; fullName: string; role: string; schoolName?: string }) => void;
  onBackToLogin: () => void;
};

export const SchoolRegisterPage: React.FC<Props> = ({ onSuccess, onBackToLogin }) => {
  const [schoolName, setSchoolName] = useState('');
  const [slug, setSlug] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSchoolNameChange = (value: string) => {
    setSchoolName(value);
    setSlug(
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res: LoginResponse = await registerSchool({
        schoolName,
        slug,
        contactEmail,
        contactPhone: contactPhone || undefined,
        adminFullName,
        adminEmail,
        adminPassword,
      });
      onSuccess({
        token: res.accessToken,
        fullName: res.fullName,
        role: res.role,
        schoolName: res.schoolName || schoolName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-shell">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="brand-mark">E</div>
        <p className="eyebrow">NEW SCHOOL ONBOARDING</p>
        <h1>Register your school</h1>
        <p className="muted">Create an isolated workspace for your school.</p>

        {error && <div className="alert">{error}</div>}

        <label>
          School name *
          <input required value={schoolName} onChange={(e) => handleSchoolNameChange(e.target.value)} />
        </label>
        <label>
          School code / slug *
          <input required value={slug} onChange={(e) => setSlug(e.target.value)} />
        </label>
        <label>
          School contact email *
          <input type="email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
        </label>
        <label>
          Contact phone
          <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
        </label>
        <label>
          Administrator full name *
          <input required value={adminFullName} onChange={(e) => setAdminFullName(e.target.value)} />
        </label>
        <label>
          Administrator email *
          <input type="email" required value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
        </label>
        <label>
          Password *
          <input
            type="password"
            required
            minLength={8}
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
          />
        </label>

        <button className="primary full" type="submit" disabled={submitting}>
          {submitting ? 'Creating workspace…' : 'Create school workspace'}
        </button>
        <button type="button" className="ghost full" onClick={onBackToLogin}>
          Already have an account? Sign in
        </button>
      </form>
    </main>
  );
};