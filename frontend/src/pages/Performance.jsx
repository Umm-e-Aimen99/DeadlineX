// Performance.jsx - charts built from the student's real task data (/api/performance).
import { useEffect, useState } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from 'recharts';
import { api } from '../api.js';
import CircularProgress from '../components/CircularProgress.jsx';

const PURPLE = '#7729E8';
const MAGENTA = '#D936B5';
const ORANGE = '#FFB65C';
const GREEN = '#21B981';
const CORAL = '#F04455';
const tick = { fontSize: 12, fill: 'var(--muted)' };

export default function Performance() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/performance').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <p className="muted">Loading performance...</p>;

  const statusData = [
    { name: 'Completed', value: data.completed },
    { name: 'Pending', value: data.pending },
  ];
  const timingData = [
    { name: 'On time', value: data.onTime },
    { name: 'Late', value: data.late },
  ];

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Performance</h1>
          <p className="muted">Calculated from your real tasks. Completion % = Completed / Total x 100</p>
        </div>
      </div>

      <div className="perf-grid">
        <section className="card center">
          <h2>Overall completion</h2>
          <CircularProgress percent={data.completionPercent} size={170} />
          <p className="muted small">{data.completed} of {data.total} tasks completed</p>
        </section>

        <section className="card">
          <h2>Completed vs pending</h2>
          {data.total === 0 ? <p className="muted">No tasks yet.</p> : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  <Cell fill={GREEN} />
                  <Cell fill={ORANGE} />
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="card">
          <h2>On-time vs late completion</h2>
          {data.onTime + data.late === 0 ? <p className="muted">Complete a task to see this chart.</p> : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={timingData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  <Cell fill={PURPLE} />
                  <Cell fill={CORAL} />
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="card span-2">
          <h2>Weekly productivity</h2>
          <p className="muted small">Tasks completed per week (last 6 weeks)</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.weekly} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" tick={tick} />
              <YAxis allowDecimals={false} tick={tick} />
              <Tooltip />
              <Bar dataKey="completed" name="Completed" fill={MAGENTA} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="card">
          <h2>Last 7 days</h2>
          <p className="muted small">Tasks completed per day</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.daily} margin={{ top: 8, right: 8, left: -28, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" tick={tick} />
              <YAxis allowDecimals={false} tick={tick} />
              <Tooltip />
              <Bar dataKey="completed" name="Completed" fill={PURPLE} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="card span-2">
          <h2>Performance by subject</h2>
          <p className="muted small">Completed and pending tasks in each subject</p>
          {data.bySubject.length === 0 ? <p className="muted">No tasks yet.</p> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.bySubject} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="subject" tick={tick} />
                <YAxis allowDecimals={false} tick={tick} />
                <Tooltip />
                <Legend />
                <Bar dataKey="completed" name="Completed" stackId="a" fill={GREEN} />
                <Bar dataKey="pending" name="Pending" stackId="a" fill={ORANGE} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="card">
          <h2>Subject completion %</h2>
          {data.bySubject.length === 0 ? <p className="muted">No tasks yet.</p> : (
            <ul className="bar-list">
              {data.bySubject.map((row) => (
                <li key={row.subject}>
                  <div className="bar-label"><span>{row.subject}</span><strong>{row.percent}%</strong></div>
                  <div className="progress big"><span style={{ width: row.percent + '%' }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card span-3">
          <h2>Estimated vs actual time</h2>
          <p className="muted small">Hours, for your latest completed tasks that have actual hours</p>
          {data.hours.length === 0 ? <p className="muted">Complete a task and enter the actual hours to see this chart.</p> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.hours} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="task" tick={tick} />
                <YAxis tick={tick} />
                <Tooltip />
                <Legend />
                <Bar dataKey="estimated" name="Estimated hours" fill={PURPLE} radius={[8, 8, 0, 0]} />
                <Bar dataKey="actual" name="Actual hours" fill={ORANGE} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>
    </div>
  );
}
