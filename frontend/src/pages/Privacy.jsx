import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';

export default function Privacy() {
  return (
    <div className="landing">
      <header className="land-nav">
        <Link to="/"><Logo /></Link>
        <div className="land-nav-links"><Link to="/login" className="btn btn-light">Log in</Link></div>
      </header>
      <section className="land-section" style={{ maxWidth: 800, margin: '0 auto', padding: '24px 16px' }}>
        <h1>Privacy Policy</h1>
        <p className="muted">Last updated: December 2026</p>
        <h2>What DeadlineX is</h2>
        <p>DeadlineX is a student project: a planner where students manage subjects, tasks and notes, and can optionally connect Google Classroom to import their assignments.</p>
        <h2>What we collect</h2>
        <ul>
          <li>Account details you enter: name, email address, university, degree and semester. Your password is stored only as a secure hash.</li>
          <li>The subjects, tasks and notes you create.</li>
          <li>If you connect Google Classroom: your Google account email, and the names, descriptions, due dates and turned-in status of your Classroom courses and assignments.</li>
        </ul>
        <h2>How we use Google data</h2>
        <p>DeadlineX asks for read-only access to your Google Classroom (courses and your own coursework). We use it only to show your assignments and deadlines inside DeadlineX. We do not change anything in Google Classroom, we do not read your email or Drive, and we do not use this data for advertising.</p>
        <p>DeadlineX's use of information received from Google APIs follows the Google API Services User Data Policy, including its Limited Use requirements.</p>
        <h2>Storage and security</h2>
        <p>Data is stored in our database and is visible only to your own account. Google access tokens are stored encrypted. Connections to the app use HTTPS.</p>
        <h2>Sharing</h2>
        <p>We do not sell or share your data with third parties. A note is shared only if you create a share link for it yourself.</p>
        <h2>Your choices</h2>
        <ul>
          <li>You can disconnect Google Classroom at any time from the Classroom page. You can also remove DeadlineX at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a>.</li>
          <li>To delete your account and data, contact us at the email below.</li>
        </ul>
        <h2>Contact</h2>
        <p>ummeaimen368@gmail.com</p>
      </section>
    </div>
  );
}