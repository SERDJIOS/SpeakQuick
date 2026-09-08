import { BookOpenCheck, CalendarClock, MessageSquareText, PlayCircle, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { studentDashboard } from '../../data/mockDashboard.js';

const homeworkColumns = [
  { accessorKey: 'task', header: 'Task' },
  { accessorKey: 'due', header: 'Due' },
  { accessorKey: 'status', header: 'Status' },
  { accessorKey: 'feedback', header: 'Teacher note' },
];

export function StudentDashboardPage() {
  const progress = Math.round((studentDashboard.lessonsRemaining / studentDashboard.lessonsTotal) * 100);

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="landing-brand dark" to="/"><span>SQ</span> SpeakQuick</Link>
        <nav>
          <Link to="/teacher">Teacher</Link>
          <Link to="/login">Log out</Link>
        </nav>
      </header>

      <section className="dashboard-hero student-hero">
        <div>
          <p className="eyebrow">Student cockpit</p>
          <h1>Hello, {studentDashboard.name.split(' ')[0]}</h1>
          <p>Your next step, teacher feedback, homework, and lesson archive are ready.</p>
        </div>
        <div className="level-orb">
          <span>{studentDashboard.level}</span>
          <strong>{studentDashboard.targetLevel}</strong>
        </div>
      </section>

      <section className="metric-grid">
        <article><TrendingUp size={22} /><span>Level path</span><strong>{studentDashboard.level} -&gt; {studentDashboard.targetLevel}</strong></article>
        <article><BookOpenCheck size={22} /><span>Lessons left</span><strong>{studentDashboard.lessonsRemaining} / {studentDashboard.lessonsTotal}</strong></article>
        <article><CalendarClock size={22} /><span>Next lesson</span><strong>{studentDashboard.nextLesson}</strong></article>
        <article><MessageSquareText size={22} /><span>Study streak</span><strong>{studentDashboard.streak} days</strong></article>
      </section>

      <section className="dashboard-grid">
        <div className="dashboard-panel wide">
          <div className="panel-heading"><span>Homework</span><strong>{progress}% lesson package left</strong></div>
          <DataTable columns={homeworkColumns} data={studentDashboard.homework} />
        </div>
        <aside className="dashboard-panel">
          <div className="panel-heading"><span>Recordings</span><strong>Archive</strong></div>
          <div className="recording-list">
            {studentDashboard.recordings.map((recording) => (
              <article key={recording.title}>
                <PlayCircle size={20} />
                <div><strong>{recording.title}</strong><span>{recording.length} / {recording.focus}</span></div>
              </article>
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}
