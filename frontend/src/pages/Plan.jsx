// Plan.jsx - SaaS plan page: current plan, usage bars, and demo plan switch (no real payment).
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api.js';

function Usage({ label, used, max }) {
  const percent = max === null ? 8 : Math.min(100, Math.round((used / max) * 100));
  return (
    <div className="usage">
      <div className="row-between"><span>{label}</span><strong>{used} / {max === null ? 'Unlimited' : max}</strong></div>
      <div className="progress big"><span style={{ width: percent + '%' }} /></div>
    </div>
  );
}

export default function Plan() {
  const { loadUser, loadUnread } = useOutletContext();
  const [plans, setPlans] = useState([]);
  const [me, setMe] = useState(null);
  const [notice, setNotice] = useState({ type: '', text: '' });

  function load() {
    api.get('/plans').then(setPlans).catch(() => {});
    api.get('/plans/me').then(setMe).catch((err) => setNotice({ type: 'error', text: err.message }));
  }
  useEffect(load, []);

  async function choose(plan) {
    try {
      const data = await api.put('/plans/me', { planId: plan.PlanID });
      setNotice({ type: 'success', text: data.message });
      load();
      loadUser();
      loadUnread();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }

  return (
    <div>
      <div className="page-head">
        <div><h1>My Plan</h1><p className="muted">Choose the plan that fits you. This is a demo: no real payment is taken.</p></div>
      </div>
      {notice.text && <div className={'alert alert-' + notice.type}>{notice.text}</div>}

      {me && (
        <div className="card">
          <div className="card-head"><h2>Current plan: {me.plan.PlanName}</h2><span className="badge badge-purple">{me.plan.PriceText}</span></div>
          <Usage label="Subjects" used={me.usage.subjects} max={me.plan.MaxSubjects} />
          <Usage label="Tasks" used={me.usage.tasks} max={me.plan.MaxTasks} />
          <Usage label="Notes" used={me.usage.notes} max={me.plan.MaxNotes} />
        </div>
      )}

      <div className="plan-grid">
        {plans.map((p) => {
          const current = me && me.plan.PlanID === p.PlanID;
          return (
            <div key={p.PlanID} className={'plan-card' + (current ? ' featured' : '')}>
              <h3>{p.PlanName}</h3>
              <div className="plan-price">{p.PriceText}</div>
              <p className="muted small">{p.Description}</p>
              <ul className="plain-list">
                <li>{p.MaxSubjects === null ? 'Unlimited' : p.MaxSubjects} subjects</li>
                <li>{p.MaxTasks === null ? 'Unlimited' : p.MaxTasks} tasks</li>
                <li>{p.MaxNotes === null ? 'Unlimited' : p.MaxNotes} notes</li>
                <li>{p.AutoSync ? 'Classroom auto-sync every 30 min' : 'Classroom sync on login'}</li>
              </ul>
              <button className={'btn ' + (current ? 'btn-light' : 'btn-primary')} disabled={current} onClick={() => choose(p)}>
                {current ? 'Current plan' : 'Switch to ' + p.PlanName}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
