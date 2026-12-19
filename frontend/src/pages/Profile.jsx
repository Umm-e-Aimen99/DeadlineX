// Profile.jsx - view / update profile information and change password.
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api.js';
import ChangePasswordForm from '../components/ChangePasswordForm.jsx';
import { formatDate, getInitials } from '../utils.js';

export default function Profile() {
  const { loadUser } = useOutletContext();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ fullName: '', university: '', degreeProgram: '', semester: '' });
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    api.get('/profile')
      .then((data) => {
        setProfile(data);
        setForm({
          fullName: data.FullName,
          university: data.University || '',
          degreeProgram: data.DegreeProgram || '',
          semester: data.Semester || '',
        });
      })
      .catch((err) => setMessage({ type: 'error', text: err.message }));
  }, []);

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.fullName.trim().length < 2) return setMessage({ type: 'error', text: 'Please enter your full name.' });
    try {
      const data = await api.put('/profile', form);
      setMessage({ type: 'success', text: data.message });
      loadUser(); // refresh the name in the top bar
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  if (!profile) return <p className="muted">Loading profile...</p>;

  return (
    <div>
      <div className="page-head"><div><h1>Profile</h1><p className="muted">Your student information</p></div></div>

      <div className="profile-grid">
        <section className="card center profile-card">
          <div className="avatar big">{getInitials(profile.FullName)}</div>
          <h2>{profile.FullName}</h2>
          <p className="muted">{profile.Email}</p>
          <p className="small muted">Member since {formatDate(profile.CreatedAt)}</p>
        </section>

        <div className="stack">
          <section className="card">
            <h2>Personal information</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              {message.text && <div className={'alert full alert-' + message.type}>{message.text}</div>}
              <label className="full">Full name
                <input name="fullName" value={form.fullName} onChange={change} maxLength={100} />
              </label>
              <label className="full">Email (cannot be changed)
                <input value={profile.Email} disabled />
              </label>
              <label className="full">University
                <input name="university" value={form.university} onChange={change} maxLength={150} />
              </label>
              <label>Degree program
                <input name="degreeProgram" value={form.degreeProgram} onChange={change} maxLength={100} />
              </label>
              <label>Semester
                <select name="semester" value={form.semester} onChange={change}>
                  <option value="">Not set</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <div className="form-actions full"><button className="btn btn-primary" type="submit">Save profile</button></div>
            </form>
          </section>

          <section className="card">
            <h2>Change password</h2>
            <ChangePasswordForm />
          </section>
        </div>
      </div>
    </div>
  );
}
