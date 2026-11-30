import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../lib/api.js';
import { clearSession, getSession } from '../lib/session.js';

function AdminRoute() {
  const session = getSession();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (session.user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <AdminLayout />;
}

function AdminLayout() {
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
        <p className="sidebar-label">ADMINISTRATION</p>
        <nav className="dashboard-nav" aria-label="Admin dashboard">
          <NavLink to="/admin/contact-messages"><span>✉</span>Contact inbox</NavLink>
        </nav>
        <div className="sidebar-bottom"><Link to="/">← Back to HireSphere</Link><button onClick={logout}>↪ Log out</button></div>
      </aside>
      <main className="dashboard-main">
        <header className="dashboard-topbar"><div><span>Admin workspace</span><strong>Welcome, {session?.user?.name || 'Admin'}</strong></div></header>
        {logoutError && <div className="dashboard-content"><div className="dashboard-error" role="alert">{logoutError}</div></div>}
        <div className="dashboard-content"><Outlet /></div>
      </main>
    </div>
  );
}

export function AdminContactMessages() {
  const [messages, setMessages] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const limit = 10;

  useEffect(() => {
    let active = true;
    setMessages(null);
    setError('');
    api.get('/admin/contact-messages', { params: { page, limit } })
      .then(({ data }) => {
        if (active) {
          setMessages(data.messages);
          setPagination(data.pagination);
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Contact messages load nahi ho paye. Please try again.');
      });
    return () => { active = false; };
  }, [page]);

  async function updateReadStatus(message) {
    setUpdatingId(message._id);
    setError('');
    setNotice('');
    try {
      const { data } = await api.patch(`/admin/contact-messages/${message._id}/read-status`, {
        isRead: !message.isRead,
      });
      setMessages((current) => current.map((item) => (
        item._id === data.contactMessage._id ? data.contactMessage : item
      )));
      setNotice(data.contactMessage.isRead ? 'Message marked as read.' : 'Message marked as unread.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Read status update nahi ho paya. Please try again.');
    } finally {
      setUpdatingId('');
    }
  }

  return (
    <section>
      <div className="dashboard-heading">
        <div><p className="eyebrow">SUPPORT MESSAGES</p><h1>Contact inbox</h1><p>Review and track messages submitted through the contact form.</p></div>
      </div>
      {notice && <p className="form-success" role="status">{notice}</p>}
      {error && <div className="dashboard-error" role="alert">{error}</div>}
      {!messages ? <div className="dashboard-message" role="status">Loading contact messages…</div> : messages.length ? (
        <div className="admin-message-list">
          {messages.map((message) => (
            <article className={`admin-message-card${message.isRead ? ' is-read' : ''}`} key={message._id}>
              <div className="admin-message-heading">
                <div>
                  <h2>{message.subject}</h2>
                  <span className={`admin-message-status${message.isRead ? ' is-read' : ''}`}>{message.isRead ? 'Read' : 'Unread'}</span>
                </div>
                <time dateTime={message.submittedAt}>{new Date(message.submittedAt).toLocaleString()}</time>
              </div>
              <div className="admin-message-sender"><strong>{message.name}</strong><a href={`mailto:${message.email}`}>{message.email}</a></div>
              <p className="admin-message-body">{message.message}</p>
              <button
                className="button button-outline admin-message-toggle"
                type="button"
                onClick={() => updateReadStatus(message)}
                disabled={updatingId === message._id}
              >
                {updatingId === message._id ? 'Saving…' : message.isRead ? 'Mark unread' : 'Mark read'}
              </button>
            </article>
          ))}
          {pagination?.pages > 1 && (
            <div className="pagination-controls">
              <button className="button button-outline" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>← Previous</button>
              <span>Page {pagination.page} of {pagination.pages} · {pagination.total} messages</span>
              <button className="button button-outline" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next →</button>
            </div>
          )}
        </div>
      ) : (
        <div className="dashboard-panel dashboard-empty">
          <h3>No contact messages yet</h3>
          <p>Messages submitted through the public contact form will appear here.</p>
        </div>
      )}
    </section>
  );
}

export default AdminRoute;
