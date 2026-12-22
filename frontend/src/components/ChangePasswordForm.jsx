// ChangePasswordForm.jsx - used on both Profile and Settings pages.
import { useState } from 'react';
import { api } from '../api.js';
import { passwordProblem } from '../validate.js';

export default function ChangePasswordForm() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [message, setMessage] = useState({ type: '', text: '' });

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.currentPassword) return setMessage({ type: 'error', text: 'Please enter your current password.' });
    const problem = passwordProblem(form.newPassword);
    if (problem) return setMessage({ type: 'error', text: problem });
    if (form.newPassword !== form.confirmPassword) return setMessage({ type: 'error', text: 'New passwords do not match.' });

    try {
      const data = await api.put('/profile/password', form);
      setMessage({ type: 'success', text: data.message });
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form-grid">
      {message.text && <div className={'alert full alert-' + message.type}>{message.text}</div>}
      <label className="full">Current password
        <input type="password" name="currentPassword" value={form.currentPassword} onChange={change} autoComplete="current-password" required maxLength={128} />
      </label>
      <label>New password
        <input type="password" name="newPassword" value={form.newPassword} onChange={change} autoComplete="new-password" required minLength={8} maxLength={72} />
      </label>
      <label>Confirm new password
        <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={change} autoComplete="new-password" required minLength={8} maxLength={72} />
      </label>
      <div className="form-actions full">
        <button className="btn btn-primary" type="submit">Change password</button>
      </div>
    </form>
  );
}
