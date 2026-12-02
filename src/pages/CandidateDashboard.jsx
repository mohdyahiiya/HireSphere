import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../lib/api.js';
import { downloadBlob } from '../lib/download.js';
import { clearSession, getSession } from '../lib/session.js';

function CandidateRoute() {
  const session = getSession();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (session.user.role !== 'candidate') {
    return <Navigate to="/" replace />;
  }

  return <CandidateLayout />;
}

function CandidateLayout() {
  const navigate = useNavigate();
  const session = getSession();
  const [logoutError, setLogoutError] = useState('');
  async function logout() {
    setLogoutError('');
    try {
      await api.post('/auth/logout');
      clearSession();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setLogoutError(requestError.response?.data?.message || 'Logout nahi ho paya. Please try again.');
    }
  }

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <Link className="brand dashboard-brand" to="/"><span className="brand-mark">H</span>HireSphere</Link>
        <p className="sidebar-label">CANDIDATE SPACE</p>
        <nav className="dashboard-nav" aria-label="Candidate dashboard">
          <NavLink end to="/candidate"><span>▦</span>Overview</NavLink>
          <NavLink to="/jobs"><span>⌕</span>Browse jobs</NavLink>
          <NavLink to="/candidate/applications"><span>▤</span>My applications</NavLink>
          <NavLink to="/candidate/profile"><span>◉</span>My profile</NavLink>
        </nav>
        <div className="sidebar-bottom"><Link to="/">← Back to HireSphere</Link><button onClick={logout}>↪ Log out</button></div>
      </aside>
      <main className="dashboard-main">
        <header className="dashboard-topbar"><div><span>Candidate workspace</span><strong>Welcome, {session?.user?.name || 'there'}</strong></div><Link className="button button-small" to="/jobs">Explore jobs <span>→</span></Link></header>
        {logoutError && <div className="dashboard-content"><div className="dashboard-error" role="alert">{logoutError}</div></div>}
        <div className="dashboard-content"><Outlet /></div>
      </main>
    </div>
  );
}

function DashboardLoading() {
  return <div className="dashboard-message" role="status">Loading your workspace…</div>;
}

function DashboardError({ message }) {
  return <div className="dashboard-error" role="alert">{message}</div>;
}

export function CandidateDashboardHome() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/dashboard/candidate')
      .then(({ data: response }) => { if (active) setData(response); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Dashboard load nahi ho paya. Please try again.'); });
    return () => { active = false; };
  }, []);

  if (error) return <DashboardError message={error} />;
  if (!data) return <DashboardLoading />;

  const stats = [
    { label: 'Total applications', value: data.stats.totalApplications, color: 'stat-purple', mark: '↗' },
    { label: 'In review', value: data.stats.pendingApplications, color: 'stat-blue', mark: '◷' },
    { label: 'Accepted', value: data.stats.acceptedApplications, color: 'stat-green', mark: '✓' },
    { label: 'Not selected', value: data.stats.rejectedApplications, color: 'stat-orange', mark: '↗' },
  ];

  return (
    <section>
      <div className="dashboard-heading"><div><p className="eyebrow">YOUR CAREER AT A GLANCE</p><h1>Dashboard</h1><p>Keep track of your next move, all in one place.</p></div><Link className="button" to="/jobs">Find a job <span>→</span></Link></div>
      <div className="dashboard-stats">{stats.map((stat) => <article className="dashboard-stat" key={stat.label}><div><span>{stat.label}</span><strong>{stat.value}</strong></div><span className={`stat-icon ${stat.color}`}>{stat.mark}</span></article>)}</div>
      <section className="dashboard-panel"><div className="panel-heading"><div><h2>Recent applications</h2><p>Your latest career moves</p></div><Link to="/candidate/applications">View all <span>→</span></Link></div>{data.recentApplications.length ? <div className="application-list">{data.recentApplications.map((application) => <ApplicationRow application={application} key={application._id} />)}</div> : <div className="dashboard-empty"><span>↗</span><h3>Your next opportunity is out there</h3><p>Once you apply to a role, you’ll see its progress here.</p><Link className="button button-outline" to="/jobs">Browse open jobs</Link></div>}</section>
      <section className="dashboard-tip"><span>✦</span><div><strong>Make your profile work for you</strong><p>Add your skills and a private PDF resume so recruiters can learn more about you.</p></div><Link to="/candidate/profile">Update profile →</Link></section>
    </section>
  );
}

function ApplicationRow({ application }) {
  const job = application.job;
  return (
    <article className="application-row">
      <div className="application-company">{job?.company?.slice(0, 1) || 'H'}</div>
      <div className="application-role"><Link to={`/jobs/${job?._id}`}>{job?.title || 'Job no longer available'}</Link><span>{job?.company || 'HireSphere'} · {job?.location || 'Location unavailable'}</span></div>
      <span className={`status-pill status-${application.status.toLowerCase()}`}>{application.status}</span>
      <time>{new Date(application.appliedAt).toLocaleDateString()}</time>
    </article>
  );
}

export function CandidateApplications() {
  const [applications, setApplications] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/applications/my')
      .then(({ data }) => { if (active) setApplications(data.applications); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Applications load nahi ho payin. Please try again.'); });
    return () => { active = false; };
  }, []);

  if (error) return <DashboardError message={error} />;
  if (!applications) return <DashboardLoading />;

  return (
    <section>
      <div className="dashboard-heading"><div><p className="eyebrow">YOUR JOB SEARCH</p><h1>My applications</h1><p>See where every application stands.</p></div><Link className="button" to="/jobs">Find a job <span>→</span></Link></div>
      <div className="dashboard-panel">{applications.length ? <div className="application-list">{applications.map((application) => <ApplicationRow application={application} key={application._id} />)}</div> : <div className="dashboard-empty"><h3>No applications yet</h3><p>Find a role that feels right and make your first move.</p><Link className="button button-outline" to="/jobs">Browse open jobs</Link></div>}</div>
    </section>
  );
}

export function CandidateProfile() {
  const [profile, setProfile] = useState(null);
  const [skills, setSkills] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [selectedResume, setSelectedResume] = useState(null);
  const [resumeNotice, setResumeNotice] = useState('');
  const [resumeError, setResumeError] = useState('');
  const [uploadingResume, setUploadingResume] = useState(false);
  const [downloadingResume, setDownloadingResume] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/profile')
      .then(({ data }) => {
        if (active) {
          setProfile(data.user);
          setSkills((data.user.skills || []).join(', '));
        }
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Profile load nahi ho paya. Please try again.'); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    const formData = new FormData(event.currentTarget);
    const payload = {
      name: formData.get('name'),
      phone: formData.get('phone'),
      skills: skills.split(',').map((skill) => skill.trim()).filter(Boolean),
    };
    try {
      const { data } = await api.put('/profile', payload);
      setProfile(data.user);
      setSkills((data.user.skills || []).join(', '));
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Profile save nahi ho paya. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function uploadResume(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedResume) {
      setResumeError('Pehle PDF resume select karein.');
      return;
    }

    setUploadingResume(true);
    setResumeNotice('');
    setResumeError('');
    const formData = new FormData();
    formData.append('resume', selectedResume);
    try {
      const { data } = await api.post('/profile/resume', formData, { timeout: 30000 });
      setProfile((current) => ({ ...current, resumeFile: data.resume }));
      setSelectedResume(null);
      form.reset();
      setResumeNotice(data.message);
    } catch (requestError) {
      setResumeError(requestError.response?.data?.message || 'Resume upload nahi ho paya. Please try again.');
    } finally {
      setUploadingResume(false);
    }
  }

  async function downloadResume() {
    setDownloadingResume(true);
    setResumeError('');
    try {
      const { data } = await api.get('/profile/resume/download', { responseType: 'blob', timeout: 30000 });
      downloadBlob(data, profile.resumeFile.filename);
    } catch {
      setResumeError('Resume download nahi ho paya. Please try again.');
    } finally {
      setDownloadingResume(false);
    }
  }

  if (error && !profile) return <DashboardError message={error} />;
  if (!profile) return <DashboardLoading />;

  return (
    <section>
      <div className="dashboard-heading"><div><p className="eyebrow">MAKE A GREAT FIRST IMPRESSION</p><h1>My profile</h1><p>Keep your details up to date for the right opportunities.</p></div></div>
      <form className="profile-form dashboard-panel" onSubmit={submit}>
        {notice && <p className="form-success" role="status">{notice}</p>}
        {error && <DashboardError message={error} />}
        <div className="profile-form-grid"><label>Full name<input name="name" defaultValue={profile.name} required minLength="2" maxLength="80" /></label><label>Email address<input value={profile.email} disabled /></label><label>Phone<input name="phone" defaultValue={profile.phone || ''} maxLength="30" placeholder="Add a contact number" /></label><label className="profile-skills">Skills <span>Comma-separated list</span><input value={skills} onChange={(event) => setSkills(event.target.value)} placeholder="React, Product design, SQL" /></label></div>
        <div className="profile-form-footer"><p>Email and account type are managed securely.</p><button className="button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'} <span>→</span></button></div>
      </form>
      <section className="resume-management dashboard-panel" aria-labelledby="resume-management-title">
        <div className="resume-management-heading"><div><h2 id="resume-management-title">Resume management</h2><p>Private PDF only · Maximum size 5 MB</p></div></div>
        {resumeNotice && <p className="form-success" role="status">{resumeNotice}</p>}
        {resumeError && <DashboardError message={resumeError} />}
        <div className="resume-current">
          <div><strong>{profile.resumeFile?.filename || 'No resume uploaded yet'}</strong>
            {profile.resumeFile && <span>Uploaded {new Date(profile.resumeFile.uploadedAt).toLocaleDateString()} · {(profile.resumeFile.size / (1024 * 1024)).toFixed(2)} MB</span>}
          </div>
          {profile.resumeFile && <button className="button button-outline" type="button" onClick={downloadResume} disabled={downloadingResume}>{downloadingResume ? 'Downloading…' : 'Download resume'}</button>}
        </div>
        <form className="resume-upload-form" onSubmit={uploadResume}>
          <label>Upload or replace PDF resume<input type="file" accept=".pdf,application/pdf" onChange={(event) => setSelectedResume(event.target.files?.[0] || null)} /></label>
          <button className="button" type="submit" disabled={uploadingResume || !selectedResume}>{uploadingResume ? 'Uploading…' : profile.resumeFile ? 'Replace resume' : 'Upload resume'}</button>
        </form>
      </section>
    </section>
  );
}

export default CandidateRoute;
