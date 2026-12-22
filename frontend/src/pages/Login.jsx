// Login.jsx - email + password login with show/hide password and "remember me".
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, saveToken } from '../api.js';
import { EMAIL_REGEX } from '../validate.js';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) return setError('Please enter your email and password.');
    if (!EMAIL_REGEX.test(email.trim()) || email.length > 150) return setError('Please enter a valid email address.');
    if (password.length > 128) return setError('Password is too long.');

    setLoading(true);
    try {
      const data = await api.post('/auth/login', { email, password, rememberMe });
      saveToken(data.token, rememberMe); // keep the login token in the browser
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/"><Logo /></Link>
        <h1>Welcome back</h1>
        <p className="muted">Log in to see your deadlines.</p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          <label className="full">Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={150} />
          </label>
          <label className="full">Password
            <div className="password-field">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required maxLength={128} />
              <button type="button" className="icon-btn" onClick={() => setShowPassword(!showPassword)} aria-label="Show or hide password">
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </div>
          </label>
          <div className="full row-between">
            <label className="check">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span>Remember me</span>
            </label>
            <Link to="/forgot-password" className="link">Forgot password?</Link>
          </div>
          <button className="btn btn-primary btn-lg full" type="submit" disabled={loading}>
            {loading ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="auth-switch">New to DeadlineX? <Link to="/register">Create an account</Link></p>
      </div>
    </div>
  );
}
