import { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from './lib/api.js';
import { getSession, saveSession } from './lib/session.js';
import CandidateRoute, {
  CandidateApplications,
  CandidateDashboardHome,
  CandidateProfile,
} from './pages/CandidateDashboard.jsx';
import RecruiterRoute, {
  RecruiterApplications,
  RecruiterDashboardHome,
  RecruiterJobs,
  RecruiterJobEditor,
} from './pages/RecruiterDashboard.jsx';
import AdminRoute, { AdminContactMessages } from './pages/AdminDashboard.jsx';

const categories = [
  { name: 'Design', search: 'design', mark: '✳', color: 'lavender' },
  { name: 'Engineering', search: 'engineer', mark: '⌘', color: 'mint' },
  { name: 'Marketing', search: 'marketing', mark: '↗', color: 'peach' },
  { name: 'Data & analytics', search: 'data', mark: '▦', color: 'blue' },
];

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const session = getSession();
  const dashboardPath = session?.user?.role === 'admin'
    ? '/admin/contact-messages'
    : session?.user?.role === 'recruiter'
      ? '/recruiter'
      : '/candidate';
  return (
    <header className="site-header">
      <div className="nav-wrap container">
        <Link className="brand" to="/" aria-label="HireSphere home"><span className="brand-mark">H</span>HireSphere</Link>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen}>☰</button>
        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          <Link to="/jobs" onClick={() => setMenuOpen(false)}>Find jobs</Link>
          <Link to="/about" onClick={() => setMenuOpen(false)}>About us</Link>
          <Link to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>
        </nav>
        <div className="nav-actions">
          {session ? <Link className="nav-login" to={dashboardPath}>Dashboard</Link> : <Link className="nav-login" to="/login">Log in</Link>}
          {!session && <Link className="button button-small" to="/register">Get started <span aria-hidden="true">→</span></Link>}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div><Link className="brand footer-brand" to="/"><span className="brand-mark">H</span>HireSphere</Link><p>Good work starts with the right connection.</p></div>
        <div className="footer-links"><Link to="/jobs">Find a job</Link><Link to="/about">About us</Link><Link to="/contact">Contact</Link><Link to="/register">Create an account</Link></div>
        <div className="footer-note">Made for what’s next.<br /><span>© {new Date().getFullYear()} HireSphere</span></div>
      </div>
    </footer>
  );
}

function JobCard({ job }) {
  const colorOptions = ['lavender', 'mint', 'peach', 'blue', 'rose', 'yellow'];
  const color = colorOptions[(job._id?.charCodeAt(0) || 0) % colorOptions.length];
  const postedDays = Math.max(0, Math.floor((Date.now() - new Date(job.createdAt).getTime()) / 86400000));
  const posted = postedDays === 0 ? 'Today' : `${postedDays} day${postedDays === 1 ? '' : 's'} ago`;
  const initials = job.company?.trim().slice(0, 1).toUpperCase() || 'H';

  return (
    <article className="job-card">
      <div className="job-card-top"><div className={`company-logo ${color}`}>{initials}</div><span className="job-posted">{posted}</span></div>
      <Link to={`/jobs/${job._id}`} className="job-title-link"><h3>{job.title}</h3></Link>
      <p className="company-name">{job.company} <span>·</span> {job.location}</p>
      <p className="job-salary">{job.salary || 'Salary not listed'}</p>
      <div className="job-card-bottom"><span className="tag">{job.jobType}</span><Link className="text-link" to={`/jobs/${job._id}`}>View role <span>→</span></Link></div>
    </article>
  );
}

function Home() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [featuredJobs, setFeaturedJobs] = useState(null);
  const [jobsError, setJobsError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api.get('/jobs', { params: { limit: 3 } })
      .then(({ data }) => { if (active) setFeaturedJobs(data.jobs); })
      .catch((requestError) => { if (active) setJobsError(requestError.response?.data?.message || 'Job listings are temporarily unavailable.'); });
    return () => { active = false; };
  }, []);

  function search(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('search', query.trim());
    if (location.trim()) params.set('location', location.trim());
    navigate(`/jobs${params.size ? `?${params.toString()}` : ''}`);
  }

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> A better kind of job search</div>
            <h1>Find work that<br /> <span>moves you forward.</span></h1>
            <p className="hero-description">The next chapter of your career starts with a role that fits. Meet thoughtful teams building things that matter.</p>
            <form className="hero-search" onSubmit={search}>
              <label className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Job title or keyword" placeholder="Job title or keyword" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
              <span className="search-divider" />
              <label className="search-field location-field"><span aria-hidden="true">⌖</span><input aria-label="Location" placeholder="City or remote" value={location} onChange={(event) => setLocation(event.target.value)} /></label>
              <button className="button search-button" type="submit">Search jobs <span>→</span></button>
            </form>
            <p className="popular-searches">Popular: <Link to="/jobs?search=Design">Design</Link><Link to="/jobs?search=Engineering">Engineering</Link><Link to="/jobs?search=Remote">Remote</Link></p>
            <div className="hero-proof"><span className="float-spark">✦</span><p><strong>Good work starts with a good fit.</strong></p></div>
          </div>
          <div className="hero-art" aria-label="Illustration of a career path">
            <div className="art-glow" />
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="art-card art-card-main"><span className="art-icon">✳</span><span className="art-card-label">YOUR NEXT CHAPTER</span><strong>It’s closer<br />than you think.</strong><span className="art-card-arrow">↗</span></div>
            <div className="art-float float-one"><span className="float-check">✓</span><span><strong>Great fit!</strong><small>Product Designer</small></span></div>
            <div className="art-float float-two"><span className="float-spark">✦</span><span><strong>New possibilities</strong><small>Start exploring today</small></span></div>
            <span className="art-star star-one">✳</span><span className="art-star star-two">✦</span>
          </div>
        </div>
        <div className="container hero-stat-row"><span>Your next move, your way</span><div className="company-wordmarks"><strong>Explore open roles</strong><strong>Meet thoughtful teams</strong><strong>Take your next step</strong></div></div>
      </section>

      <section className="section container category-section">
        <div className="section-heading"><div><p className="eyebrow">WHERE WILL YOU THRIVE?</p><h2>Explore by category</h2></div><Link className="text-link" to="/jobs">All categories <span>→</span></Link></div>
        <div className="category-grid">{categories.map((category) => <Link className="category-card" to={`/jobs?search=${encodeURIComponent(category.search)}`} key={category.name}><span className={`category-icon ${category.color}`}>{category.mark}</span><span><strong>{category.name}</strong><small>Explore open roles</small></span><span className="category-arrow">↗</span></Link>)}</div>
      </section>

      <section className="section featured-section"><div className="container"><div className="section-heading"><div><p className="eyebrow">RECENTLY POSTED</p><h2>Roles worth a closer look</h2><p className="section-subtitle">Explore real opportunities posted by hiring teams.</p></div><Link className="text-link" to="/jobs">Explore all jobs <span>→</span></Link></div>{jobsError ? <div className="dashboard-error" role="alert">{jobsError}</div> : featuredJobs === null ? <div className="dashboard-message" role="status">Loading recent opportunities…</div> : featuredJobs.length ? <div className="job-grid">{featuredJobs.map((job) => <JobCard key={job._id} job={job} />)}</div> : <div className="empty-state"><h3>No open roles yet</h3><p>Check back soon for new opportunities.</p><Link className="button button-outline" to="/jobs">Browse jobs</Link></div>}</div></section>

      <section className="section container closing-cta"><div><p className="eyebrow">YOUR NEXT MOVE STARTS HERE</p><h2>A good fit changes<br />everything.</h2><p>Make space for a role that feels right.</p></div><Link className="button button-light" to="/jobs">Find your next role <span>→</span></Link><span className="cta-decoration">✳</span></section>
    </>
  );
}

function Jobs() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [location, setLocation] = useState(params.get('location') || '');
  const [type, setType] = useState(params.get('jobType') || '');
  const [sort, setSort] = useState(params.get('sort') || 'recentlyAdded');
  const [page, setPage] = useState(Number(params.get('page')) || 1);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSearch(params.get('search') || '');
    setLocation(params.get('location') || '');
    setType(params.get('jobType') || '');
    setSort(params.get('sort') || 'recentlyAdded');
    setPage(Number(params.get('page')) || 1);
  }, [params]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      api.get('/jobs', { params: { search: search.trim(), location: location.trim(), jobType: type || undefined, sort, page, limit: 12 } })
        .then(({ data }) => { if (active) setResults(data); })
        .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Jobs load nahi ho payin. Please try again.'); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, location, type, sort, page]);

  function submit(event) {
    event.preventDefault();
    setPage(1);
    const nextParams = {};
    if (search.trim()) nextParams.search = search.trim();
    if (location.trim()) nextParams.location = location.trim();
    if (type) nextParams.jobType = type;
    nextParams.sort = sort;
    setParams(nextParams);
  }

  function clearFilters() {
    setSearch('');
    setLocation('');
    setType('');
    setPage(1);
    setParams(sort === 'recentlyAdded' ? {} : { sort });
  }

  function changePage(nextPage) {
    setPage(nextPage);
    const nextParams = {};
    if (search.trim()) nextParams.search = search.trim();
    if (location.trim()) nextParams.location = location.trim();
    if (type) nextParams.jobType = type;
    nextParams.sort = sort;
    if (nextPage > 1) nextParams.page = String(nextPage);
    setParams(nextParams);
  }

  function changeSort(nextSort) {
    setSort(nextSort);
    setPage(1);
    const nextParams = {};
    if (search.trim()) nextParams.search = search.trim();
    if (location.trim()) nextParams.location = location.trim();
    if (type) nextParams.jobType = type;
    nextParams.sort = nextSort;
    setParams(nextParams);
  }

  const jobs = results?.jobs || [];

  return (
    <main className="page-main">
      <section className="page-banner"><div className="container"><p className="eyebrow">THE RIGHT ROLE IS OUT THERE</p><h1>Find your next opportunity.</h1><p>Explore roles from teams that care about the work and the people behind it.</p><form className="jobs-search" onSubmit={submit}><label><span>⌕</span><input aria-label="Search jobs" placeholder="Role, company, or keyword" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label><label><span>⌖</span><input aria-label="Filter by location" placeholder="Location" value={location} onChange={(event) => { setLocation(event.target.value); setPage(1); }} /></label><button className="button" type="submit">Search jobs</button></form></div></section>
      <section className="container jobs-layout"><aside className="filters"><h3>Filters</h3><label className="filter-label" htmlFor="job-type">Job type</label><select id="job-type" value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}><option value="">All job types</option><option>Full-time</option><option>Contract</option><option>Part-time</option><option>Internship</option><option>Temporary</option></select><label className="filter-label" htmlFor="job-location">Location</label><input id="job-location" className="filter-input" placeholder="Try Remote or Austin" value={location} onChange={(event) => { setLocation(event.target.value); setPage(1); }} /><button className="clear-filters" onClick={clearFilters}>Clear filters</button></aside><div className="results"><div className="results-heading"><div><h2>Open positions</h2><p>{results?.pagination?.total ?? 0} opportunities to explore</p></div><label className="sort-label" htmlFor="job-sort">Sort by<select id="job-sort" value={sort} onChange={(event) => changeSort(event.target.value)}><option value="recentlyAdded">Recently added</option><option value="oldestFirst">Oldest first</option></select></label></div>{error ? <div className="dashboard-error" role="alert">{error}</div> : loading ? <div className="dashboard-message" role="status">Loading jobs…</div> : jobs.length ? <><div className="job-grid">{jobs.map((job) => <JobCard key={job._id} job={job} />)}</div>{results.pagination.pages > 1 && <div className="pagination-controls"><button className="button button-outline" disabled={page <= 1} onClick={() => changePage(page - 1)}>← Previous</button><span>Page {results.pagination.page} of {results.pagination.pages}</span><button className="button button-outline" disabled={page >= results.pagination.pages} onClick={() => changePage(page + 1)}>Next →</button></div>}</> : <div className="empty-state"><span>⌕</span><h3>No matching roles just yet</h3><p>Try a different title, location, or job type.</p><button className="button button-outline" onClick={clearFilters}>Clear your search</button></div>}</div></section>
    </main>
  );
}

function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const session = getSession();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get(`/jobs/${id}`)
      .then(({ data }) => { if (active) setJob(data.job); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Job details load nahi huye.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function applyForJob() {
    if (!session) {
      navigate('/login', { state: { from: location }, replace: false });
      return;
    }
    if (session.user.role !== 'candidate') {
      setError('Recruiter accounts cannot apply for jobs.');
      return;
    }

    setApplying(true);
    setError('');
    setNotice('');
    try {
      await api.post('/applications', { jobId: id });
      setNotice('Application submitted successfully.');
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/login', { state: { from: location }, replace: false });
      } else {
        setError(requestError.response?.data?.message || 'Application submit nahi ho payi. Please try again.');
      }
    } finally {
      setApplying(false);
    }
  }

  if (loading) return <main className="container not-found" role="status">Loading job details…</main>;
  if (error && !job) return <main className="container not-found"><h1>Role not found</h1><p>{error}</p><Link className="button" to="/jobs">Browse open roles</Link></main>;
  if (!job) return <main className="container not-found"><h1>Role not found</h1><Link className="button" to="/jobs">Browse open roles</Link></main>;

  const requirements = job.requirements?.length ? job.requirements : job.skills || [];
  const colorOptions = ['lavender', 'mint', 'peach', 'blue', 'rose', 'yellow'];
  const color = colorOptions[(job._id?.charCodeAt(0) || 0) % colorOptions.length];

  return <main className="container details-layout"><div className="details-content"><Link className="back-link" to="/jobs">← Back to jobs</Link><div className="details-company"><div className={`company-logo logo-large ${color}`}>{job.company?.slice(0, 1).toUpperCase() || 'H'}</div><span>{job.company}</span></div><h1>{job.title}</h1><p className="details-meta">{job.location} <span>·</span> {job.jobType} <span>·</span> {job.salary || 'Salary not listed'}</p><div className="details-tags">{job.skills?.map((skill) => <span className="tag" key={skill}>{skill}</span>)}</div><hr /><h2>About the role</h2><p>{job.description}</p><h2>What you’ll bring</h2>{requirements.length ? <ul className="requirements-list">{requirements.map((requirement) => <li key={requirement}>{requirement}</li>)}</ul> : <p>Specific requirements were not provided for this role.</p>}</div><aside className="apply-card"><p className="eyebrow">READY FOR WHAT’S NEXT?</p><h3>Make your move.</h3><p>{session?.user?.role === 'candidate' ? 'Take the next step and send your application to the hiring team.' : session?.user?.role === 'recruiter' ? 'Recruiter accounts cannot apply for jobs.' : 'Log in or create a candidate account to apply for this role.'}</p>{notice && <p className="form-success" role="status">{notice}</p>}{error && <p className="form-notice" role="alert">{error}</p>}{session?.user?.role === 'recruiter' ? <Link className="button apply-button" to="/recruiter">Open recruiter dashboard <span>→</span></Link> : <button className="button apply-button" onClick={applyForJob} disabled={applying}>{applying ? 'Submitting…' : session ? 'Apply for this job' : 'Log in to apply'} <span>→</span></button>}<p className="apply-footnote">Your application status will appear in your dashboard.</p></aside></main>;
}

function AuthPage({ register = false }) {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [role, setRole] = useState('candidate');
  const navigate = useNavigate();
  const location = useLocation();

  async function submit(event) {
    event.preventDefault();
    setError('');
    const formData = new FormData(event.currentTarget);
    const password = formData.get('password');
    if (register && password !== formData.get('confirmPassword')) {
      setError('Passwords do not match.');
      return;
    }

    const payload = {
      email: formData.get('email'),
      password,
    };
    if (register) {
      payload.name = formData.get('name');
      payload.role = role;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post(register ? '/auth/register' : '/auth/login', payload);
      saveSession(data);
      const requestedPath = location.state?.from?.pathname;
      const roleHome = data.user.role === 'admin'
        ? '/admin/contact-messages'
        : data.user.role === 'recruiter'
          ? '/recruiter'
          : '/candidate';
      const requestedPathAllowed = requestedPath
        && (data.user.role === 'admin'
          ? requestedPath.startsWith('/admin')
          : data.user.role === 'recruiter'
            ? !requestedPath.startsWith('/candidate') && !requestedPath.startsWith('/admin')
            : !requestedPath.startsWith('/recruiter') && !requestedPath.startsWith('/admin'));
      navigate(requestedPathAllowed ? requestedPath : roleHome, { replace: true });
    } catch (requestError) {
      const validationMessage = requestError.response?.data?.errors?.[0]?.message;
      setError(validationMessage || requestError.response?.data?.message || 'Account request failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }
  return <main className="auth-page"><section className="auth-card"><Link className="brand auth-brand" to="/"><span className="brand-mark">H</span>HireSphere</Link><p className="eyebrow">{register ? 'A FRESH START' : 'WELCOME BACK'}</p><h1>{register ? 'Find your next thing.' : 'Good to see you again.'}</h1><p className="auth-intro">{register ? 'Create an account and open the door to what’s next.' : 'Log in to pick up right where you left off.'}</p><form onSubmit={submit} className="auth-form">{register && <label>Full name<input name="name" required autoComplete="name" minLength="2" maxLength="80" placeholder="Your name" /></label>}<label>Email address<input name="email" required type="email" autoComplete="email" maxLength="254" placeholder="you@example.com" /></label><label>Password<span className="password-wrap"><input name="password" required type={showPassword ? 'text' : 'password'} minLength="8" maxLength="72" autoComplete={register ? 'new-password' : 'current-password'} placeholder="At least 8 characters" /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></span></label>{register && <><label>Confirm password<input name="confirmPassword" required type="password" minLength="8" maxLength="72" autoComplete="new-password" placeholder="Enter your password again" /></label><label>I&apos;m joining as<select value={role} onChange={(event) => setRole(event.target.value)}><option value="candidate">Candidate — looking for a role</option><option value="recruiter">Recruiter — hiring talent</option></select></label></>}{error && <p className="form-notice" role="alert">{error}</p>}<button className="button auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : register ? 'Create your account' : 'Log in'} <span>→</span></button></form><p className="auth-switch">{register ? 'Already have an account?' : 'New to HireSphere?'} <Link to={register ? '/login' : '/register'}>{register ? 'Log in' : 'Create an account'}</Link></p><p className="auth-terms">By continuing, you agree to our <Link to="/about">Terms</Link> and <Link to="/about">Privacy Policy</Link>.</p></section><aside className="auth-aside"><div className="auth-aside-mark">✳</div><p className="eyebrow">CAREERS, WITH MORE POSSIBILITY</p><h2>Find a place<br />to do your best work.</h2><p>Good opportunities aren’t just about a title. They’re about finding the people, purpose, and pace that bring out your best.</p><div className="auth-quote"><span>YOUR CAREER SPACE</span><p>Keep opportunities, applications, and hiring updates together.</p><small>Candidate and recruiter dashboards</small></div></aside></main>;
}

function About() {
  return <main className="info-page container"><p className="eyebrow">A LITTLE ABOUT US</p><h1>Work is better when<br /><span>the fit is right.</span></h1><p className="info-lead">HireSphere brings people and thoughtful teams together, making it easier to find work that feels meaningful and companies that value the humans behind the resumes.</p><div className="values-grid"><article><span>01</span><h2>People first</h2><p>Every career journey is personal. We build with care for the people behind every profile.</p></article><article><span>02</span><h2>Good work, clearly</h2><p>Useful information and straightforward tools make better decisions possible.</p></article><article><span>03</span><h2>Room to grow</h2><p>The right opportunity should help people and teams move forward together.</p></article></div><section className="info-cta"><h2>Ready to find your next chapter?</h2><Link className="button" to="/jobs">Explore open roles <span>→</span></Link></section></main>;
}

function Contact() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError('');
    setSubmitting(true);
    try {
      await api.post('/contact', {
        name: formData.get('name'),
        email: formData.get('email'), 
        topic: formData.get('topic'),
        message: formData.get('message'),
      });
      setSent(true);
      form.reset();
    } catch (requestError) {
      setError(requestError.response?.data?.errors?.[0]?.message || requestError.response?.data?.message || 'Message send nahi ho paya. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }
  return <main className="contact-page container"><section><p className="eyebrow">WE’RE HERE TO HELP</p><h1>Let’s talk.</h1><p className="info-lead">Have a question, feedback, or just want to say hello? Send us a note and our team will be in touch.</p><div className="contact-detail"><span>✉</span><div><strong>Email us</strong><p>hello@hiresphere.com</p></div></div><div className="contact-detail"><span>◷</span><div><strong>Response time</strong><p>Usually within one business day</p></div></div></section><form className="contact-form" onSubmit={submit}><h2>Send us a message</h2><label>Your name<input name="name" required minLength="2" maxLength="80" placeholder="Name" /></label><label>Email address<input name="email" required type="email" maxLength="254" placeholder="you@example.com" /></label><label>What can we help with?<select name="topic" defaultValue="" required><option value="" disabled>Select a topic</option><option>Finding a job</option><option>Hiring talent</option><option>Something else</option></select></label><label>Your message<textarea name="message" required minLength="10" maxLength="5000" rows="5" placeholder="Tell us a little more..." /></label>{sent && <p className="form-success" role="status">Thanks for reaching out. Your message has been received.</p>}{error && <p className="form-notice" role="alert">{error}</p>}<button className="button" type="submit" disabled={submitting}>{submitting ? 'Sending…' : 'Send message'} <span>→</span></button></form></main>;
}

function NotFound() {
  return <main className="container not-found"><p className="eyebrow">404 · PAGE NOT FOUND</p><h1>Looks like this page took another route.</h1><Link className="button" to="/">Back to home</Link></main>;
}

export default function App() {
  const location = useLocation();
  const isDashboardWorkspace = location.pathname.startsWith('/candidate')
    || location.pathname.startsWith('/recruiter')
    || location.pathname.startsWith('/admin');

  return (
    <>
      {!isDashboardWorkspace && <Header />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:id" element={<JobDetails />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage register />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/candidate" element={<CandidateRoute />}>
          <Route index element={<CandidateDashboardHome />} />
          <Route path="applications" element={<CandidateApplications />} />
          <Route path="profile" element={<CandidateProfile />} />
        </Route>
        <Route path="/recruiter" element={<RecruiterRoute />}>
          <Route index element={<RecruiterDashboardHome />} />
          <Route path="jobs" element={<RecruiterJobs />} />
          <Route path="jobs/new" element={<RecruiterJobEditor />} />
          <Route path="jobs/:jobId/edit" element={<RecruiterJobEditor />} />
          <Route path="applications" element={<RecruiterApplications />} />
          <Route path="profile" element={<CandidateProfile />} />
        </Route>
        <Route path="/admin" element={<AdminRoute />}>
          <Route path="contact-messages" element={<AdminContactMessages />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      {!isDashboardWorkspace && <Footer />}
    </>
  );
}   