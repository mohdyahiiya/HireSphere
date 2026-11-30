import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  Application,
  ContactMessage,
  Job,
  User,
  connectToE2EDatabase,
  disconnectFromE2EDatabase,
} from '../server/e2e/database.js';

const apiUrl = process.env.E2E_API_URL;
const apiPath = new URL(apiUrl).pathname;

test.beforeAll(connectToE2EDatabase);
test.afterAll(disconnectFromE2EDatabase);

function createAccount(role) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 16);
  const password = process.env[`E2E_${role.toUpperCase()}_PASSWORD`];
  if (!password) {
    throw new Error(`Missing generated E2E ${role} password.`);
  }

  return {
    email: `${role}-${process.env.E2E_RUN_ID}-${suffix}@example.com`,
    name: `E2E ${role} ${suffix.slice(0, 8)}`,
    password,
    role,
  };
}

function waitForApiResponse(page, path, method) {
  const expectedPath = `${apiPath}${path}`;
  return page.waitForResponse((response) => (
    new URL(response.url()).pathname === expectedPath
    && response.request().method() === method
  ));
}

async function expectApiStatus(response, expectedStatus) {
  if (response.status() === expectedStatus) {
    return;
  }

  const body = await response.json().catch(() => ({}));
  const validationErrors = Array.isArray(body.errors)
    ? body.errors.map(({ field, message }) => `${field}: ${message}`).join('; ')
    : '';
  throw new Error(
    `Expected API status ${expectedStatus}, received ${response.status()}${validationErrors ? ` (${validationErrors})` : ''}.`,
  );
}

async function registerAccount(page, account) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(account.name);
  await page.getByLabel('Email address').fill(account.email);
  await page.locator('input[name="password"]').fill(account.password);
  await page.locator('input[name="confirmPassword"]').fill(account.password);
  await page.getByLabel("I'm joining as").selectOption(account.role);

  const responsePromise = waitForApiResponse(page, '/auth/register', 'POST');
  await page.getByRole('button', { name: /Create your account/ }).click();
  const response = await responsePromise;
  await expectApiStatus(response, 201);
  const { user } = await response.json();
  expect(user.role).toBe(account.role);
  await page.waitForURL((url) => url.pathname === `/${account.role}`);
}

async function loginAccount(page, account) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(account.email);
  await page.locator('input[name="password"]').fill(account.password);

  const responsePromise = waitForApiResponse(page, '/auth/login', 'POST');
  await page.getByRole('button', { name: 'Log in' }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const destination = account.role === 'admin'
    ? '/admin/contact-messages'
    : `/${account.role}`;
  await page.waitForURL((url) => url.pathname === destination);
}

async function clearBrowserSession(page) {
  await page.context().clearCookies();
  await page.evaluate(() => globalThis.sessionStorage.clear());
}

async function postJob(page, title) {
  await page.goto('/recruiter/jobs/new');
  await page.getByLabel('Job title').fill(title);
  await page.getByLabel('Company name').fill('E2E Synthetic Studio');
  await page.getByLabel('Location').fill('Remote');
  await page.getByLabel('Salary range').fill('$90k - $110k');
  await page.getByLabel('Required skills').fill('React, Testing');
  await page.getByLabel('Job description').fill('Build and maintain reliable products with a collaborative team.');
  await page.getByLabel('Requirements').fill('Experience building web applications');

  const responsePromise = waitForApiResponse(page, '/jobs', 'POST');
  await page.getByRole('button', { name: /Publish job/ }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(201);
  const { job } = await response.json();
  await expect(page.getByRole('heading', { name: 'My jobs' })).toBeVisible();
  return job;
}

function makeJobTitle(label) {
  return `E2E ${label} ${randomUUID().slice(0, 8)}`;
}

test('candidate and recruiter registration, job management, duplicate prevention, and status refresh persist', async ({ page }) => {
  const recruiter = createAccount('recruiter');
  await registerAccount(page, recruiter);

  const initialTitle = makeJobTitle('Product Designer');
  const createdJob = await postJob(page, initialTitle);
  const recruiterUser = await User.findOne({ email: recruiter.email });
  expect(recruiterUser?.role).toBe('recruiter');

  const updatedTitle = makeJobTitle('Senior Product Designer');
  const jobRow = page.locator('.recruiter-table-row').filter({ hasText: initialTitle });
  await jobRow.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Job title').fill(updatedTitle);
  const editResponsePromise = waitForApiResponse(page, `/jobs/${createdJob._id}`, 'PUT');
  await page.getByRole('button', { name: /Save changes/ }).click();
  const editResponse = await editResponsePromise;
  expect(editResponse.status()).toBe(200);
  await expect(page.getByText(updatedTitle)).toBeVisible();

  const jobDocument = await Job.findOne({ _id: createdJob._id, recruiter: recruiterUser._id });
  expect(jobDocument?.title).toBe(updatedTitle);

  const removableTitle = makeJobTitle('Temporary');
  const removableJob = await postJob(page, removableTitle);
  const removableRow = page.locator('.recruiter-table-row').filter({ hasText: removableTitle });
  await removableRow.getByRole('button', { name: 'Delete' }).click();
  const deleteResponsePromise = waitForApiResponse(page, `/jobs/${removableJob._id}`, 'DELETE');
  await removableRow.getByRole('button', { name: 'Confirm' }).click();
  const deleteResponse = await deleteResponsePromise;
  expect(deleteResponse.status()).toBe(200);
  expect(await Job.findById(removableJob._id)).toBeNull();

  const candidate = createAccount('candidate');
  await clearBrowserSession(page);
  await registerAccount(page, candidate);

  await page.goto('/jobs');
  await page.getByRole('textbox', { name: 'Search jobs' }).fill(updatedTitle);
  await page.getByRole('textbox', { name: 'Filter by location' }).fill('Remote');
  const searchResponsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === `${apiPath}/jobs`
      && response.request().method() === 'GET'
      && url.searchParams.get('search') === updatedTitle
      && url.searchParams.get('location') === 'Remote';
  });
  await page.getByRole('button', { name: 'Search jobs' }).click();
  const searchResponse = await searchResponsePromise;
  expect(searchResponse.status()).toBe(200);
  const detailResponsePromise = waitForApiResponse(page, `/jobs/${createdJob._id}`, 'GET');
  await page.getByRole('link', { name: updatedTitle }).first().click();

  const detailResponse = await detailResponsePromise;
  expect(detailResponse.status()).toBe(200);
  await expect(page.getByRole('heading', { name: updatedTitle })).toBeVisible();

  const applyResponsePromise = waitForApiResponse(page, '/applications', 'POST');
  await page.getByRole('button', { name: 'Apply for this job' }).click();
  const applyResponse = await applyResponsePromise;
  expect(applyResponse.status()).toBe(201);
  const { application: createdApplication } = await applyResponse.json();
  expect(createdApplication.status).toBe('Pending');
  await expect(page.getByText('Application submitted successfully.')).toBeVisible();

  const duplicateResponsePromise = waitForApiResponse(page, '/applications', 'POST');
  await page.getByRole('button', { name: 'Apply for this job' }).click();
  const duplicateResponse = await duplicateResponsePromise;
  expect(duplicateResponse.status()).toBe(409);
  await expect(page.getByRole('alert')).toContainText('already applied');

  const candidateUser = await User.findOne({ email: candidate.email });
  const application = await Application.findOne({
    candidate: candidateUser?._id,
    job: createdJob._id,
  });
  expect(application?.status).toBe('Pending');

  const recruiterApiResponse = await page.context().request.get(`${apiUrl}/jobs/mine`);
  expect(recruiterApiResponse.status()).toBe(403);
  const candidateAdminApiResponse = await page.context().request.get(`${apiUrl}/admin/contact-messages`);
  expect(candidateAdminApiResponse.status()).toBe(403);

  await page.goto('/candidate/applications');
  await expect(page.getByText('Pending', { exact: true })).toBeVisible();

  await clearBrowserSession(page);
  await loginAccount(page, recruiter);
  const recruiterCandidateApiResponse = await page.context().request.get(`${apiUrl}/applications/my`);
  expect(recruiterCandidateApiResponse.status()).toBe(403);
  const recruiterAdminApiResponse = await page.context().request.get(`${apiUrl}/admin/contact-messages`);
  expect(recruiterAdminApiResponse.status()).toBe(403);

  await page.goto(`/recruiter/applications?jobId=${createdJob._id}`);
  await expect(page.getByRole('heading', { name: candidate.name })).toBeVisible();
  const statusControl = page.getByLabel('Update status');
  const acceptedResponsePromise = waitForApiResponse(
    page,
    `/applications/${createdApplication._id}/status`,
    'PATCH',
  );
  await statusControl.selectOption('Accepted');
  const acceptedResponse = await acceptedResponsePromise;
  expect(acceptedResponse.status()).toBe(200);
  expect((await acceptedResponse.json()).application.status).toBe('Accepted');
  expect((await Application.findById(createdApplication._id))?.status).toBe('Accepted');
  await expect(page.getByLabel('Update status')).toHaveValue('Accepted');

  const rejectedResponsePromise = waitForApiResponse(
    page,
    `/applications/${createdApplication._id}/status`,
    'PATCH',
  );
  await page.getByLabel('Update status').selectOption('Rejected');
  const rejectedResponse = await rejectedResponsePromise;
  expect(rejectedResponse.status()).toBe(200);
  expect((await rejectedResponse.json()).application.status).toBe('Rejected');
  expect((await Application.findById(createdApplication._id))?.status).toBe('Rejected');

  await clearBrowserSession(page);
  await loginAccount(page, candidate);
  await page.goto('/candidate/applications');
  await expect(page.getByText('Rejected', { exact: true })).toBeVisible();
  await page.goto('/candidate');
  const acceptedStats = page.locator('.dashboard-stat').filter({ hasText: 'Accepted' });
  await expect(acceptedStats).toContainText('0');
  const rejectedStats = page.locator('.dashboard-stat').filter({ hasText: 'Not selected' });
  await expect(rejectedStats).toContainText('1');

  await page.goto('/recruiter/jobs');
  await expect(page).toHaveURL(/\/$/);
});

test('contact form submission and admin inbox persistence', async ({ page }, testInfo) => {
  const runSuffix = randomUUID().replaceAll('-', '').slice(0, 16);
  const contact = {
    name: `E2E Contact ${runSuffix.slice(0, 8)}`,
    email: `contact-${process.env.E2E_RUN_ID}-${runSuffix}@example.com`,
    message: `Synthetic contact message ${runSuffix}`,
  };

  await page.goto('/contact');
  await page.getByLabel('Your name').fill(contact.name);
  await page.getByLabel('Email address').fill(contact.email);
  await page.getByLabel('What can we help with?').selectOption('Something else');
  await page.getByLabel('Your message').fill(contact.message);

  const contactResponsePromise = waitForApiResponse(page, '/contact', 'POST');
  await page.getByRole('button', { name: /Send message/ }).click();
  const contactResponse = await contactResponsePromise;
  await expectApiStatus(contactResponse, 201);
  await expect(page.getByText('Your message has been received.')).toBeVisible();

  const persistedContact = await ContactMessage.findOne({ email: contact.email });
  expect(persistedContact?.message).toBe(contact.message);
  expect(persistedContact?.isRead).toBe(false);

  if (testInfo.project.name === 'mobile-chromium') {
    return;
  }

  const publicAdminRegistrationResponse = await page.context().request.post(
    `${apiUrl}/auth/register`,
    {
      data: {
        name: 'Synthetic Unprivileged Admin',
        email: `public-admin-${runSuffix}@example.com`,
        password: process.env.E2E_CANDIDATE_PASSWORD,
        role: 'admin',
      },
    },
  );
  expect(publicAdminRegistrationResponse.status()).toBe(400);

  await clearBrowserSession(page);
  const admin = {
    email: process.env.E2E_ADMIN_EMAIL,
    password: process.env.E2E_ADMIN_PASSWORD,
    role: 'admin',
  };
  await loginAccount(page, admin);
  await expect(page.getByRole('heading', { name: 'Contact inbox' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Something else' })).toBeVisible();
  await expect(page.getByText(contact.email)).toBeVisible();
  await expect(page.getByText(contact.message)).toBeVisible();

  const markReadResponsePromise = waitForApiResponse(
    page,
    `/admin/contact-messages/${persistedContact._id}/read-status`,
    'PATCH',
  );
  await page.getByRole('button', { name: 'Mark read' }).click();
  const markReadResponse = await markReadResponsePromise;
  expect(markReadResponse.status()).toBe(200);
  expect((await ContactMessage.findById(persistedContact._id))?.isRead).toBe(true);
});

test('desktop and mobile projects render the responsive navigation', async ({ page }, testInfo) => {
  const expectedViewport = testInfo.project.name === 'mobile-chromium'
    ? { width: 390, height: 844 }
    : { width: 1440, height: 1000 };
  expect(page.viewportSize()).toEqual(expectedViewport);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Find work that/ })).toBeVisible();

  if (testInfo.project.name === 'mobile-chromium') {
    await page.getByRole('button', { name: 'Toggle navigation' }).click();
  }
  await expect(page.getByRole('link', { name: 'Find jobs' })).toBeVisible();
});
