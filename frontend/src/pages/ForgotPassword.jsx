// ForgotPassword.jsx - two steps in one page:
//  1) no token in the URL -> ask for the email and send a reset link
//  2) ?token=... in the URL (from the email) -> choose a new password
import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { EMAIL_REGEX, passwordProblem } from '../validate.js';
import Logo from '../components/Logo.jsx';

export default function ForgotPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  async function sendLink(event) {
    event.preventDefault();
    if (!EMAIL_REGEX.test(email.trim()) || email.length > 150) return setMessage({ type: 'error', text: 'Please enter a valid email address.' });
    try {
      const data = await api.post('/auth/forgot-password', { email });
      setMessage({ type: 'success', text: data.message });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    const problem = passwordProblem(newPassword);
    if (problem) return setMessage({ type: 'error', text: problem });
    if (newPassword !== confirmPassword) return setMessage({ type: 'error', text: 'Passwords do not match.' });
    try {
      const data = await api.post('/auth/reset-password', { token, newPassword });
      setMessage({ type: 'success', text: data.message });
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/"><Logo /></Link>
        <h1>{token ? 'Choose a new password' : 'Forgot password?'}</h1>
        <p className="muted">{token ? 'Use at least 8 characters with a letter and a number.' : 'Enter your email and we will send you a reset link.'}</p>

        {message.text && <div className={'alert alert-' + message.type}>{message.text}</div>}

        {token ? (
          <form onSubmit={resetPassword} className="form-grid">
            <label className="full">New password
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required minLength={8} maxLength={72} />
            </label>
            <label className="full">Confirm new password
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required minLength={8} maxLength={72} />
            </label>
            <button className="btn btn-primary btn-lg full" type="submit">Change password</button>
          </form>
        ) : (
          <form onSubmit={sendLink} className="form-grid">
            <label className="full">Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={150} />
            </label>
            <button className="btn btn-primary btn-lg full" type="submit">Send reset link</button>
          </form>
        )}

        <p className="auth-switch"><Link to="/login">Back to login</Link></p>
      </div>
    </div>
  );
}
