// ChangePasswordForm.jsx - used on both Profile and Settings pages.
import { useState } from 'react';
import { api } from '../api.js';

export default function ChangePasswordForm() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [message, setMessage] = useState({ type: '', text: '' });

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.newPassword.length < 8) return setMessage({ type: 'error', text: 'New password must be at least 8 characters.' });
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
        <input type="password" name="currentPassword" value={form.currentPassword} onChange={change} autoComplete="current-password" />
      </label>
      <label>New password
        <input type="password" name="newPassword" value={form.newPassword} onChange={change} autoComplete="new-password" />
      </label>
      <label>Confirm new password
        <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={change} autoComplete="new-password" />
      </label>
      <div className="form-actions full">
        <button className="btn btn-primary" type="submit">Change password</button>
      </div>
    </form>
  );
}
