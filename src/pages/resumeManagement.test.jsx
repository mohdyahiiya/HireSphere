import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../lib/api.js';
import { downloadBlob } from '../lib/download.js';
import { CandidateProfile } from './CandidateDashboard.jsx';
import { RecruiterApplications } from './RecruiterDashboard.jsx';

vi.mock('../lib/api.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../lib/download.js', () => ({
  downloadBlob: vi.fn(),
}));

const profile = {
  id: 'candidate-1',
  name: 'Synthetic Candidate',
  email: 'candidate@example.test',
  role: 'candidate',
  skills: ['React'],
  resumeFile: null,
};

beforeEach(() => {
  api.get.mockImplementation((path) => {
    if (path === '/profile') return Promise.resolve({ data: { user: profile } });
    if (path === '/applications/recruiter') {
      return Promise.resolve({
        data: {
          applications: [{
            _id: 'application-1',
            status: 'Pending',
            appliedAt: '2026-01-01T00:00:00.000Z',
            candidate: {
              name: 'Synthetic Candidate',
              email: 'candidate@example.test',
              skills: ['React'],
              resumeFile: {
                filename: 'candidate-resume.pdf',
                size: 1024,
                uploadedAt: '2026-01-01T00:00:00.000Z',
              },
            },
            job: { title: 'Engineer', company: 'Synthetic Co' },
          }],
          pagination: { page: 1, limit: 12, total: 1, pages: 1 },
        },
      });
    }
    return Promise.resolve({ data: new Blob(['synthetic PDF']) });
  });
  api.post.mockResolvedValue({
    data: {
      message: 'Resume uploaded successfully.',
      resume: {
        filename: 'candidate-resume.pdf',
        mimeType: 'application/pdf',
        size: 1024,
        uploadedAt: '2026-01-01T00:00:00.000Z',
      },
    },
  });
  api.put.mockResolvedValue({ data: { user: profile, message: 'Profile updated.' } });
});

describe('candidate resume management', () => {
  it('uploads a PDF, displays its metadata and downloads it through the protected API', async () => {
    const user = userEvent.setup();
    render(<CandidateProfile />);

    expect(await screen.findByText('No resume uploaded yet')).toBeInTheDocument();
    const file = new File(['%PDF-1.4 synthetic'], 'candidate-resume.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText('Upload or replace PDF resume'), file);
    await user.click(screen.getByRole('button', { name: 'Upload resume' }));

    expect(await screen.findByText('Resume uploaded successfully.')).toBeInTheDocument();
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/profile/resume', expect.any(FormData), { timeout: 30000 });
    });
    expect(api.post.mock.calls[0][1].get('resume')).toBe(file);
    expect(screen.getByText('candidate-resume.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Download resume' }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/profile/resume/download', {
        responseType: 'blob',
        timeout: 30000,
      });
    });
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'candidate-resume.pdf');
  });
});

describe('recruiter resume access', () => {
  it('requests the application-scoped protected download instead of using a public URL', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RecruiterApplications />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Download candidate-resume.pdf' }));

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/applications/application-1/resume', {
        responseType: 'blob',
        timeout: 30000,
      });
    });
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'candidate-resume.pdf');
  });
});
