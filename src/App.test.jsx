import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import api from './lib/api.js';
import { getSession } from './lib/session.js';

vi.mock('./lib/api.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const syntheticJob = {
  _id: 'synthetic-job-1',
  title: 'Product Designer',
  company: 'Synthetic Studio',
  location: 'Remote',
  jobType: 'Full-time',
  salary: '$100k',
  createdAt: new Date().toISOString(),
};

beforeEach(() => {
  api.get.mockImplementation((path, { params } = {}) => {
    if (path === '/admin/contact-messages') {
      return Promise.resolve({
        data: { messages: [], pagination: { page: 1, limit: 10, total: 0, pages: 0 } },
      });
    }

    return Promise.resolve({
      data: {
        jobs: path === '/jobs' ? [syntheticJob] : [],
        pagination: {
          page: params?.page || 1,
          limit: params?.limit || 12,
          total: 25,
          pages: 3,
        },
      },
    });
  });
  api.post.mockResolvedValue({
    data: {
      csrfToken: 'csrf-test-value',
      user: { id: 'admin-1', name: 'Test Admin', role: 'admin' },
    },
  });
});

describe('authentication UI', () => {
  it('toggles password visibility and redirects an admin login to the inbox', async () => {
    const user = userEvent.setup();
    renderApp('/login');

    const password = screen.getByPlaceholderText('At least 8 characters');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide' }));
    expect(password).toHaveAttribute('type', 'password');

    await user.type(screen.getByLabelText('Email address'), 'admin@example.test');
    await user.type(password, 'test-only-password');
    await user.click(screen.getByRole('button', { name: /Log in/ }));

    expect(await screen.findByRole('heading', { name: 'Contact inbox' })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/login', {
      email: 'admin@example.test',
      password: 'test-only-password',
    });
    expect(getSession().user.role).toBe('admin');
  });
});

describe('job search, sorting, and pagination UI', () => {
  it('sends search and location values to the jobs API', async () => {
    const user = userEvent.setup();
    renderApp('/jobs');

    await user.type(screen.getByRole('textbox', { name: 'Search jobs' }), 'Platform engineer');
    await user.type(screen.getByRole('textbox', { name: 'Filter by location' }), 'Remote');
    await user.click(screen.getByRole('button', { name: 'Search jobs' }));

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/jobs', {
        params: {
          search: 'Platform engineer',
          location: 'Remote',
          jobType: undefined,
          sort: 'recentlyAdded',
          page: 1,
          limit: 12,
        },
      });
    });
  });

  it('changes sort, resets the page, and preserves filters when moving pages', async () => {
    const user = userEvent.setup();
    renderApp('/jobs?search=designer&location=Remote&jobType=Full-time&sort=recentlyAdded&page=2');

    expect(await screen.findByRole('heading', { name: 'Product Designer' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Sort by'), 'oldestFirst');

    const pageOneRequest = {
      search: 'designer',
      location: 'Remote',
      jobType: 'Full-time',
      sort: 'oldestFirst',
      page: 1,
      limit: 12,
    };
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/jobs', { params: pageOneRequest });
    });

    await screen.findByText('Page 1 of 3');
    await user.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/jobs', {
        params: { ...pageOneRequest, page: 2 },
      });
    });
  });
});
