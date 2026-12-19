// Landing.jsx - public home page.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';
import Illustration from '../components/Illustration.jsx';

const features = [
  { icon: 'subjects', title: 'Subjects', text: 'Organise every course with its code, teacher and semester.' },
  { icon: 'tasks', title: 'Smart tasks', text: 'Assignments, quizzes, exams and projects with deadlines and progress.' },
  { icon: 'notes', title: 'Study notes', text: 'Write notes, tag them, mark favorites and share a read-only link.' },
  { icon: 'performance', title: 'Performance', text: 'Simple charts built from your real task data.' },
  { icon: 'classroom', title: 'Google Classroom sync', text: 'Connect once and your Classroom assignments appear here automatically.' },
  { icon: 'messages', title: 'Message inbox', text: 'Every notification and announcement in one clean place.' },
];

const steps = [
  { n: 1, title: 'Create your account', text: 'Sign up in less than a minute.' },
  { n: 2, title: 'Connect Google Classroom', text: 'One click. Your courses and deadlines are imported.' },
  { n: 3, title: 'Add your own tasks', text: 'Type or speak extra tasks and notes any time.' },
  { n: 4, title: 'Track your progress', text: 'See your completion and weekly productivity.' },
];

const benefits = ['Never miss a deadline again', 'See what is urgent at a glance', 'Understand how you spend study time', 'Keep all notes next to your tasks'];

function limitText(value, word) {
  return value === null ? `Unlimited ${word}` : `${value} ${word}`;
}

export default function Landing() {
  const [plans, setPlans] = useState([]);
  useEffect(() => { api.get('/plans').then(setPlans).catch(() => {}); }, []);

  return (
    <div className="landing">
      <header className="land-nav">
        <Logo />
        <div className="land-nav-links">
          <Link to="/login" className="btn btn-light">Login</Link>
          <Link to="/register" className="btn btn-primary">Sign Up</Link>
        </div>
      </header>

      <section className="hero">
        <div className="hero-text">
          <span className="pill">Plan, Track, Achieve</span>
          <h1>Your deadlines, <span className="gradient-text">under control.</span></h1>
          <p>
            DeadlineX helps university students manage subjects, assignments, quizzes, projects and notes,
            and imports your Google Classroom assignments automatically.
          </p>
          <div className="hero-buttons">
            <Link to="/register" className="btn btn-primary btn-lg">Get started free</Link>
            <Link to="/login" className="btn btn-light btn-lg">I have an account</Link>
          </div>
        </div>
        <div className="hero-art"><Illustration size={320} /></div>
      </section>

      <section className="land-section">
        <h2>Everything a student needs</h2>
        <div className="feature-grid">
          {features.map((f, i) => (
            <div key={f.title} className={'feature tone-' + (i % 4)}>
              <span className="feature-icon"><Icon name={f.icon} size={22} /></span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="land-section">
        <h2>How it works</h2>
        <div className="steps">
          {steps.map((s) => (
            <div key={s.n} className="step">
              <span className="step-number">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {plans.length > 0 && (
        <section className="land-section">
          <h2>Simple plans</h2>
          <div className="plan-grid">
            {plans.map((p) => (
              <div key={p.PlanID} className={'plan-card' + (p.PlanName === 'Pro' ? ' featured' : '')}>
                <h3>{p.PlanName}</h3>
                <div className="plan-price">{p.PriceText}</div>
                <p className="muted small">{p.Description}</p>
                <Link to="/privacy">Privacy Policy</Link>
                <ul className="plain-list">
                  <li>{limitText(p.MaxSubjects, 'subjects')}</li>
                  <li>{limitText(p.MaxTasks, 'tasks')}</li>
                  <li>{limitText(p.MaxNotes, 'notes')}</li>
                  <li>{p.AutoSync ? 'Auto Classroom sync' : 'Classroom sync on login'}</li>
                </ul>
                <Link to="/register" className="btn btn-primary">Start with {p.PlanName}</Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="land-section benefits">
        <h2>Why students love it</h2>
        <ul>
          {benefits.map((b) => (
            <li key={b}><Icon name="checkCircle" size={22} /> {b}</li>
          ))}
        </ul>
        <Link to="/register" className="btn btn-white btn-lg">Create my free account</Link>
      </section>

      <footer className="land-footer">
        <Logo />
        <p className="muted small">DeadlineX - Plan, Track, Achieve. A university midterm project.</p>
      </footer>
    </div>
  );
}
