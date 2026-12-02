import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../lib/api.js';
import { downloadBlob } from '../lib/download.js';
import { clearSession, getSession } from '../lib/session.js';

function RecruiterRoute() {
  const session = getSession();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (session.user.role !== 'recruiter') {
    return <Navigate to="/" replace />;
  }

  return <RecruiterLayout />;
}

function RecruiterLayout() {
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
        <p className="sidebar-label">RECRUITER SPACE</p>
        <nav className="dashboard-nav" aria-label="Recruiter dashboard">
          <NavLink end to="/recruiter"><span>▦</span>Overview</NavLink>
          <NavLink to="/recruiter/jobs/new"><span>＋</span>Post a job</NavLink>
          <NavLink to="/recruiter/jobs"><span>▤</span>My jobs</NavLink>
          <NavLink to="/recruiter/applications"><span>◎</span>Applications</NavLink>
          <NavLink to="/recruiter/profile"><span>◉</span>My profile</NavLink>
        </nav>
        <div className="sidebar-bottom"><Link to="/">← Back to HireSphere</Link><button onClick={logout}>↪ Log out</button></div>
      </aside>
      <main className="dashboard-main">
        <header className="dashboard-topbar"><div><span>Recruiter workspace</span><strong>Welcome, {session?.user?.name || 'there'}</strong></div><Link className="button button-small" to="/recruiter/jobs/new">Post a job <span>＋</span></Link></header>
        {logoutError && <div className="dashboard-content"><div className="dashboard-error" role="alert">{logoutError}</div></div>}
        <div className="dashboard-content"><Outlet /></div>
      </main>
    </div>
  );
}

function LoadingMessage() {
  return <div className="dashboard-message" role="status">Loading your workspace…</div>;
}

function ErrorMessage({ children }) {
  return <div className="dashboard-error" role="alert">{children}</div>;
}

export function RecruiterDashboardHome() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/dashboard/recruiter')
      .then(({ data: response }) => { if (active) setData(response); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Dashboard load nahi ho paya. Please try again.'); });
    return () => { active = false; };
  }, []);

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!data) return <LoadingMessage />;

  const stats = [
    { label: 'Posted jobs', value: data.stats.totalJobs, color: 'stat-purple', mark: '▤' },
    { label: 'Total applications', value: data.stats.totalApplications, color: 'stat-blue', mark: '↗' },
    { label: 'Awaiting review', value: data.stats.pendingApplications, color: 'stat-orange', mark: '◷' },
    { label: 'Accepted', value: data.stats.acceptedApplications, color: 'stat-green', mark: '✓' },
  ];

  return (
    <section>
      <div className="dashboard-heading"><div><p className="eyebrow">YOUR HIRING AT A GLANCE</p><h1>Dashboard</h1><p>Find great people for the work that matters.</p></div><Link className="button" to="/recruiter/jobs/new">Post a job <span>＋</span></Link></div>
      <div className="dashboard-stats">{stats.map((stat) => <article className="dashboard-stat" key={stat.label}><div><span>{stat.label}</span><strong>{stat.value}</strong></div><span className={`stat-icon ${stat.color}`}>{stat.mark}</span></article>)}</div>
      <section className="dashboard-panel"><div className="panel-heading"><div><h2>Recently posted jobs</h2><p>Keep an eye on how each role is doing</p></div><Link to="/recruiter/jobs">Manage jobs <span>→</span></Link></div>{data.recentJobs.length ? <div className="recruiter-job-list">{data.recentJobs.map((job) => <article className="recruiter-job-row" key={job._id}><div className="recruiter-job-mark">{job.company.slice(0, 1)}</div><div className="recruiter-job-info"><strong>{job.title}</strong><span>{job.company} · {job.location}</span></div><span className="tag">{job.jobType}</span><Link to={`/recruiter/applications?jobId=${job._id}`} className="text-link">{job.applicationCount || 0} applicants →</Link></article>)}</div> : <div className="dashboard-empty"><span>＋</span><h3>Your next great hire starts with a role</h3><p>Post a job to help the right candidate find your team.</p><Link className="button button-outline" to="/recruiter/jobs/new">Post your first job</Link></div>}</section>
    </section>
  );
}

export function RecruiterJobs() {
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingDelete, setPendingDelete] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/jobs/mine')
      .then(({ data }) => { if (active) setJobs(data.jobs); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Jobs load nahi ho payin. Please try again.'); });
    return () => { active = false; };
  }, []);

  async function deleteJob(jobId) {
    setError('');
    setNotice('');
    try {
      await api.delete(`/jobs/${jobId}`);
      setJobs((current) => current.filter((job) => job._id !== jobId));
      setPendingDelete('');
      setNotice('Job deleted successfully.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Job delete nahi ho paya. Please try again.');
      setPendingDelete('');
    }
  }

  if (error && !jobs) return <ErrorMessage>{error}</ErrorMessage>;
  if (!jobs) return <LoadingMessage />;

  return (
    <section>
      <div className="dashboard-heading"><div><p className="eyebrow">YOUR OPEN OPPORTUNITIES</p><h1>My jobs</h1><p>Manage your postings and see candidate interest.</p></div><Link className="button" to="/recruiter/jobs/new">Post a job <span>＋</span></Link></div>
      {notice && <p className="form-success" role="status">{notice}</p>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="dashboard-panel">{jobs.length ? <div className="recruiter-jobs-table"><div className="recruiter-table-head"><span>JOB</span><span>TYPE</span><span>APPLICANTS</span><span>ACTIONS</span></div>{jobs.map((job) => <article className="recruiter-table-row" key={job._id}><div className="recruiter-job-info"><strong>{job.title}</strong><span>{job.company} · {job.location}</span></div><span className="tag">{job.jobType}</span><Link className="applicant-count" to={`/recruiter/applications?jobId=${job._id}`}>{job.applicationCount} applicants</Link><div className="job-actions">{pendingDelete === job._id ? <><button className="action-confirm" onClick={() => deleteJob(job._id)}>Confirm</button><button className="action-cancel" onClick={() => setPendingDelete('')}>Cancel</button></> : <><Link to={`/recruiter/jobs/${job._id}/edit`}>Edit</Link><button onClick={() => setPendingDelete(job._id)}>Delete</button></>}</div></article>)}</div> : <div className="dashboard-empty"><h3>No jobs posted yet</h3><p>Create a job posting to start meeting candidates.</p><Link className="button button-outline" to="/recruiter/jobs/new">Post your first job</Link></div>}</div>
    </section>
  );
}

export function RecruiterJobEditor() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', company: '', location: '', jobType: 'Full-time', salary: '', description: '', requirements: '', skills: '' });
  const [loading, setLoading] = useState(Boolean(jobId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!jobId) return undefined;
    let active = true;
    api.get(`/jobs/${jobId}`)
      .then(({ data }) => {
        if (active) {
          setForm({
            title: data.job.title,
            company: data.job.company,
            location: data.job.location,
            jobType: data.job.jobType,
            salary: data.job.salary || '',
            description: data.job.description,
            requirements: (data.job.requirements || []).join(', '),
            skills: (data.job.skills || []).join(', '),
          });
          setLoading(false);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Job details load nahi huye.');
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, [jobId]);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      ...form,
      requirements: form.requirements.split(',').map((item) => item.trim()).filter(Boolean),
      skills: form.skills.split(',').map((item) => item.trim()).filter(Boolean),
    };
    try {
      if (jobId) {
        await api.put(`/jobs/${jobId}`, payload);
      } else {
        await api.post('/jobs', payload);
      }
      navigate('/recruiter/jobs', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Job save nahi ho paya. Please check the fields and try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingMessage />;

  return (
    <section>
      <div className="dashboard-heading"><div><p className="eyebrow">BUILD YOUR TEAM</p><h1>{jobId ? 'Edit job' : 'Post a job'}</h1><p>Clear details help the right people find you.</p></div></div>
      <form className="job-editor dashboard-panel" onSubmit={submit}>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <div className="job-editor-grid"><label>Job title<input name="title" value={form.title} onChange={updateField} required minLength="2" maxLength="120" placeholder="e.g. Product Designer" /></label><label>Company name<input name="company" value={form.company} onChange={updateField} required maxLength="120" placeholder="Your company" /></label><label>Location<input name="location" value={form.location} onChange={updateField} required maxLength="120" placeholder="Remote, New York..." /></label><label>Job type<select name="jobType" value={form.jobType} onChange={updateField}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option><option>Temporary</option></select></label><label>Salary range<input name="salary" value={form.salary} onChange={updateField} maxLength="120" placeholder="e.g. $90k – $120k" /></label><label>Required skills <span>Comma-separated list</span><input name="skills" value={form.skills} onChange={updateField} placeholder="React, UX research, SQL" /></label><label className="job-editor-wide">Job description<textarea name="description" value={form.description} onChange={updateField} required minLength="20" maxLength="10000" rows="6" placeholder="What will this person work on?" /></label><label className="job-editor-wide">Requirements <span>Comma-separated list</span><textarea name="requirements" value={form.requirements} onChange={updateField} rows="3" placeholder="Relevant experience, communication..." /></label></div>
        <div className="job-editor-footer"><Link to="/recruiter/jobs">Cancel</Link><button className="button" type="submit" disabled={saving}>{saving ? 'Saving…' : jobId ? 'Save changes' : 'Publish job'} <span>→</span></button></div>
      </form>
    </section>
  );
}

export function RecruiterApplications() {
  const [applications, setApplications] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [updatingApplicationId, setUpdatingApplicationId] = useState('');
  const [downloadingResumeId, setDownloadingResumeId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const jobId = searchParams.get('jobId') || '';
  const pageParam = searchParams.get('page');
  const page = pageParam === null ? 1 : Number(pageParam);

  useEffect(() => {
    let active = true;
    const params = { page, limit: 12 };
    if (statusFilter) params.status = statusFilter;
    if (jobId) params.jobId = jobId;
    setApplications(null);
    setPagination(null);
    setError('');
    api.get('/applications/recruiter', { params })
      .then(({ data }) => {
        if (active) {
          setApplications(data.applications);
          setPagination(data.pagination);
        }
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Applications load nahi ho payin.'); });
    return () => { active = false; };
  }, [statusFilter, jobId, page, refreshKey]);

  function changePage(nextPage) {
    const nextParams = new URLSearchParams();
    if (jobId) nextParams.set('jobId', jobId);
    if (nextPage > 1) nextParams.set('page', String(nextPage));
    setSearchParams(nextParams);
  }

  async function setApplicationStatus(applicationId, status) {
    setError('');
    setNotice('');
    setUpdatingApplicationId(applicationId);
    try {
      const { data } = await api.patch(`/applications/${applicationId}/status`, { status });
      setApplications((current) => {
        if (statusFilter && data.application.status !== statusFilter) {
          return current.filter((application) => application._id !== applicationId);
        }
        return current.map((application) => application._id === applicationId ? data.application : application);
      });
      setNotice(`Application status updated to ${data.application.status}.`);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Application status update nahi ho paya.');
    } finally {
      setUpdatingApplicationId('');
    }
  }

  async function downloadApplicantResume(applicationId, filename) {
    setError('');
    setDownloadingResumeId(applicationId);
    try {
      const { data } = await api.get(`/applications/${applicationId}/resume`, { responseType: 'blob', timeout: 30000 });
      downloadBlob(data, filename);
    } catch {
      setError('Candidate resume download nahi ho paya. Please try again.');
    } finally {
      setDownloadingResumeId('');
    }
  }

  return (
    <section>
      <div className="dashboard-heading"><div><p className="eyebrow">MEET YOUR NEXT TEAMMATE</p><h1>Applications</h1><p>Review candidates and keep every decision up to date.</p></div><label className="application-filter">Status<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); changePage(1); }}><option value="">All statuses</option><option>Pending</option><option>Accepted</option><option>Rejected</option></select></label></div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {!applications ? (error ? null : <LoadingMessage />) : applications.length ? (
        <div className="candidate-application-grid">
          {applications.map((application) => (
            <article className="candidate-application-card" key={application._id}>
              <div className="candidate-card-heading">
                <div className="candidate-avatar">{application.candidate?.name?.slice(0, 1) || '?'}</div>
                <div>
                  <h2>{application.candidate?.name || 'Candidate'}</h2>
                  <span>{application.candidate?.email || 'Email unavailable'}</span>
                </div>
                <span className={`status-pill status-${application.status.toLowerCase()}`}>{application.status}</span>
              </div>
              <div className="candidate-applied-role">
                <strong>{application.job?.title || 'Job'}</strong>
                <span>{application.job?.company || 'Company'} · Applied {new Date(application.appliedAt).toLocaleDateString()}</span>
              </div>
              <div className="candidate-details">
                {application.candidate?.phone && <span>☎ {application.candidate.phone}</span>}
                {application.candidate?.skills?.length > 0 && <span>Skills: {application.candidate.skills.join(', ')}</span>}
                {application.candidate?.resumeFile?.filename
                  ? <button className="resume-download-link" type="button" disabled={Boolean(downloadingResumeId)} onClick={() => downloadApplicantResume(application._id, application.candidate.resumeFile.filename)}>{downloadingResumeId === application._id ? 'Downloading resume…' : `Download ${application.candidate.resumeFile.filename}`}</button>
                  : <span>No resume uploaded</span>}
              </div>
              <div className="application-filter">
                <label htmlFor={`application-status-${application._id}`}>Update status</label>
                <select
                  id={`application-status-${application._id}`}
                  value={application.status}
                  disabled={Boolean(updatingApplicationId)}
                  onChange={(event) => setApplicationStatus(application._id, event.target.value)}
                >
                  <option>Pending</option>
                  <option>Accepted</option>
                  <option>Rejected</option>
                </select>
                {updatingApplicationId === application._id && <span role="status">Saving…</span>}
              </div>
              {application.status === 'Pending' && (
                <div className="candidate-actions">
                  <button disabled={Boolean(updatingApplicationId)} onClick={() => setApplicationStatus(application._id, 'Accepted')}>✓ Accept</button>
                  <button disabled={Boolean(updatingApplicationId)} onClick={() => setApplicationStatus(application._id, 'Rejected')}>Decline</button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : pagination?.total > 0 ? (
        <div className="dashboard-panel dashboard-empty">
          <h3>No applications on this page</h3>
          <p>There are {pagination.total} matching applications across {pagination.pages} pages.</p>
          <button className="button button-outline" onClick={() => changePage(pagination.pages)}>View the last page</button>
        </div>
      ) : (
        <div className="dashboard-panel dashboard-empty">
          <h3>No applications found</h3>
          <p>Applications for your job postings will show here.</p>
          <Link className="button button-outline" to="/recruiter/jobs">View your jobs</Link>
        </div>
      )}
      {pagination?.pages > 1 && (
        <div className="pagination-controls" aria-label="Recruiter application pages">
          <button className="button button-outline" disabled={page <= 1} onClick={() => changePage(page - 1)}>← Previous</button>
          <span>Page {page} of {pagination.pages} · {pagination.total} applications</span>
          <button className="button button-outline" disabled={page >= pagination.pages} onClick={() => changePage(page + 1)}>Next →</button>
        </div>
      )}
    </section>
  );
}

export default RecruiterRoute;
