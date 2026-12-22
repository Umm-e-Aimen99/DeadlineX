// Register.jsx - student registration form with validation.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { passwordProblem } from '../validate.js';
import Logo from '../components/Logo.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '', email: '', password: '', confirmPassword: '', university: '', degreeProgram: '', semester: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  // Returns an error text or '' when everything is fine
  function validate() {
    if (form.fullName.trim().length < 2) return 'Please enter your full name.';
    if (!EMAIL_REGEX.test(form.email.trim())) return 'Please enter a valid email address.';
    const pwProblem = passwordProblem(form.password);
    if (pwProblem) return pwProblem;
    if (form.password !== form.confirmPassword) return 'Passwords do not match.';
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const problem = validate();
    if (problem) return setError(problem);

    setLoading(true);
    try {
      const data = await api.post('/auth/register', form);
      setSuccess(data.message);
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  return (
    <div className="auth-page">
      <div className="auth-card wide">
        <Link to="/"><Logo /></Link>
        <h1>Create your account</h1>
        <p className="muted">Start planning your semester today.</p>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success} Redirecting to login...</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          <label className="full">Full name *
            <input name="fullName" value={form.fullName} onChange={change} required minLength={2} maxLength={100} />
          </label>
          <label className="full">Email address *
            <input type="email" name="email" value={form.email} onChange={change} required maxLength={150} autoComplete="email" />
          </label>
          <label>Password *
            <input type="password" name="password" value={form.password} onChange={change} required minLength={8} maxLength={72} autoComplete="new-password" />
          </label>
          <label>Confirm password *
            <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={change} required minLength={8} maxLength={72} autoComplete="new-password" />
          </label>
          <label className="full">University (optional)
            <input name="university" value={form.university} onChange={change} maxLength={150} />
          </label>
          <label>Degree program (optional)
            <input name="degreeProgram" value={form.degreeProgram} onChange={change} maxLength={100} />
          </label>
          <label>Semester (optional)
            <select name="semester" value={form.semester} onChange={change}>
              <option value="">Not set</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <p className="muted small full">Password: at least 8 characters with a letter and a number.</p>
          <button className="btn btn-primary btn-lg full" type="submit" disabled={loading || Boolean(success)}>
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p className="auth-switch">Already registered? <Link to="/login">Log in</Link></p>
      </div>
    </div>
  );
}
