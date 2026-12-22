import React, { useState } from 'react';
import { LoginResponse, registerSchool } from '../api';

export type SessionInfo = {
  token: string;
  fullName: string;
  role: string;
  schoolName?: string;
};

type Props = {
  authToken?: string;
  embedded?: boolean;
  onSuccess: (createdSession: SessionInfo) => void;
  onBackToLogin: () => void;
};

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const SchoolRegisterPage: React.FC<Props> = ({
  authToken,
  embedded = false,
  onSuccess,
  onBackToLogin,
}) => {
  const [schoolName, setSchoolName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [subscriptionPlan, setSubscriptionPlan] = useState('TRIAL');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSchoolNameChange = (value: string) => {
    setSchoolName(value);
    if (!slugTouched) {
      setSlug(toSlug(value));
    }
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    setSlug(toSlug(value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug) {
      setError('Please enter a valid school code / slug.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res: LoginResponse = await registerSchool(
        {
          schoolName,
          slug,
          contactEmail,
          contactPhone: contactPhone || undefined,
          subscriptionPlan,
          adminFullName,
          adminEmail,
          adminPassword,
        },
        authToken
      );

      onSuccess({
        token: res.accessToken,
        fullName: res.fullName,
        role: res.role,
        schoolName: res.schoolName || schoolName.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const formCard = (
    <form className={embedded ? 'panel' : 'login-card'} onSubmit={handleSubmit}>
      {!embedded && <div className="brand-mark">E</div>}
      <p className="eyebrow">NEW SCHOOL ONBOARDING</p>
      <h2>{embedded ? 'Onboard a new school' : 'Register your school'}</h2>
      <p className="muted">Create an isolated workspace and primary administrator account.</p>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <div className={embedded ? 'form-grid' : undefined}>
        <label>
          School name *
          <input
            required
            maxLength={150}
            value={schoolName}
            onChange={(e) => handleSchoolNameChange(e.target.value)}
          />
        </label>

        <label>
          School code / slug *
          <input
            required
            maxLength={100}
            pattern="[a-z0-9-]+"
            title="Lowercase letters, numbers, and hyphens only"
            value={slug}
            onChange={(e) => handleSlugChange(e.target.value)}
          />
        </label>

        <label>
          School contact email *
          <input
            type="email"
            required
            maxLength={255}
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
          />
        </label>

        <label>
          Contact phone
          <input
            maxLength={50}
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
        </label>

        <label>
          Subscription plan
          <select value={subscriptionPlan} onChange={(e) => setSubscriptionPlan(e.target.value)}>
            <option value="TRIAL">TRIAL</option>
            <option value="BASIC">BASIC</option>
            <option value="PRO">PRO</option>
          </select>
        </label>

        <label>
          Administrator full name *
          <input
            required
            maxLength={160}
            value={adminFullName}
            onChange={(e) => setAdminFullName(e.target.value)}
          />
        </label>

        <label>
          Administrator email *
          <input
            type="email"
            required
            maxLength={254}
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
          />
        </label>

        <label>
          Administrator password *
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
          />
        </label>
      </div>

      <div className={embedded ? 'modal-actions' : undefined}>
        {embedded && (
          <button type="button" className="secondary" onClick={onBackToLogin} disabled={submitting}>
            Back to schools
          </button>
        )}
        <button className={embedded ? 'primary' : 'primary full'} type="submit" disabled={submitting}>
          {submitting ? 'Creating workspace…' : 'Create school workspace'}
        </button>
        {!embedded && (
          <button type="button" className="ghost full" onClick={onBackToLogin} disabled={submitting}>
            Already have an account? Sign in
          </button>
        )}
      </div>
    </form>
  );

  if (embedded) return formCard;
  return <main className="login-shell">{formCard}</main>;
};