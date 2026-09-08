import { BarChart3, BookOpenCheck, Clock3, MessageSquareText, UploadCloud } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { teacherDashboard } from '../../data/mockDashboard.js';

const studentColumns = [
  { accessorKey: 'name', header: 'Student' },
  { accessorKey: 'level', header: 'Level' },
  { accessorKey: 'nextLesson', header: 'Next lesson' },
  { accessorKey: 'homework', header: 'Homework' },
  { accessorKey: 'recordings', header: 'Recordings' },
];

export function TeacherDashboardPage() {
  return (
    <main className="dashboard-page teacher-page">
      <header className="dashboard-topbar">
        <Link className="landing-brand dark" to="/"><span>SQ</span> SpeakQuick</Link>
        <nav>
          <Link to="/student">Student</Link>
          <Link to="/login">Log in</Link>
        </nav>
      </header>

      <section className="dashboard-hero teacher-hero">
        <div>
          <p className="eyebrow">Teacher console</p>
          <h1>Manage the whole learning flow.</h1>
          <p>Students, homework, comments, materials, and recordings stay visible in one calm dashboard.</p>
        </div>
        <div className="teacher-actions">
          <button className="button button-dark"><UploadCloud size={18} /> Upload material</button>
          <button className="button button-soft"><MessageSquareText size={18} /> Send feedback</button>
        </div>
      </section>

      <section className="metric-grid">
        <article><BarChart3 size={22} /><span>Active students</span><strong>24</strong></article>
        <article><BookOpenCheck size={22} /><span>Homework queue</span><strong>7</strong></article>
        <article><Clock3 size={22} /><span>Lessons today</span><strong>5</strong></article>
        <article><MessageSquareText size={22} /><span>Unread notes</span><strong>12</strong></article>
      </section>

      <section className="dashboard-grid">
        <div className="dashboard-panel wide">
          <div className="panel-heading"><span>Students</span><strong>Live overview</strong></div>
          <DataTable columns={studentColumns} data={teacherDashboard.students} />
        </div>
        <aside className="dashboard-panel">
          <div className="panel-heading"><span>Priority queue</span><strong>Today</strong></div>
          <div className="task-stack">
            {teacherDashboard.queue.map((item, index) => <p key={item}><span>{index + 1}</span>{item}</p>)}
          </div>
        </aside>
      </section>
    </main>
  );
}
