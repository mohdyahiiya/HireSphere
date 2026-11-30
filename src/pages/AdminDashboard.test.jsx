import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api.js';
import { saveSession } from '../lib/session.js';
import AdminRoute, { AdminContactMessages } from './AdminDashboard.jsx';

vi.mock('../lib/api.js', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
  },
}));

function renderAdminPath(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<h1>Public home</h1>} />
        <Route path="/login" element={<h1>Login page</h1>} />
        <Route path="/admin" element={<AdminRoute />}>
          <Route path="contact-messages" element={<AdminContactMessages />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

const unreadMessage = {
  _id: 'synthetic-message-1',
  name: 'Synthetic Sender',
  email: 'sender@example.test',
  subject: 'Finding a job',
  message: 'Please help me find a role.',
  submittedAt: '2026-11-20T14:30:00.000Z',
  isRead: false,
  readAt: null,
};

beforeEach(() => {
  api.get.mockImplementation((_path, { params } = {}) => Promise.resolve({
    data: {
      messages: [unreadMessage],
      pagination: { page: params?.page || 1, limit: 10, total: 11, pages: 2 },
    },
  }));
  api.patch.mockResolvedValue({
    data: {
      contactMessage: {
        ...unreadMessage,
        isRead: true,
        readAt: '2026-11-20T14:31:00.000Z',
      },
    },
  });
});

describe('admin route access', () => {
  it('redirects unauthenticated users to login', async () => {
    renderAdminPath('/admin/contact-messages');

    expect(await screen.findByRole('heading', { name: 'Login page' })).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it.each(['candidate', 'recruiter'])('denies the %s role access to the inbox', async (role) => {
    saveSession({
      csrfToken: 'csrf-test-value',
      user: { id: `${role}-1`, name: 'Non-admin User', role },
    });
    renderAdminPath('/admin/contact-messages');

    expect(await screen.findByRole('heading', { name: 'Public home' })).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('admin contact inbox', () => {
  it('renders messages, updates read status, and paginates', async () => {
    const user = userEvent.setup();
    saveSession({
      csrfToken: 'csrf-test-value',
      user: { id: 'admin-1', name: 'Test Admin', role: 'admin' },
    });
    renderAdminPath('/admin/contact-messages');

    expect(await screen.findByRole('heading', { name: 'Finding a job' })).toBeInTheDocument();
    expect(screen.getByText('sender@example.test')).toBeInTheDocument();
    expect(screen.getByText('Please help me find a role.')).toBeInTheDocument();
    expect(screen.getByText('Unread')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark read' }));
    expect(await screen.findByText('Message marked as read.')).toBeInTheDocument();
    expect(screen.getByText('Read')).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith(
      '/admin/contact-messages/synthetic-message-1/read-status',
      { isRead: true },
    );

    await user.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/admin/contact-messages', {
        params: { page: 2, limit: 10 },
      });
    });
  });
});
