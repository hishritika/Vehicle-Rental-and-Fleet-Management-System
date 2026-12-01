/**
 * FleetDrive — Admin Login Page (js/admin/login.js)
 */

import { login, getSession } from '../auth.js';
import { showToast, refreshIcons } from '../ui.js';

const existing = getSession('admin');
if (existing && existing.role === 'admin') {
  window.location.replace('dashboard.html');
}

document.getElementById('toggleAdminPw')?.addEventListener('click', () => {
  const pw = document.getElementById('adminPassword');
  pw.type = pw.type === 'password' ? 'text' : 'password';
});

document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const emailEl = document.getElementById('adminEmail');
  const pwEl = document.getElementById('adminPassword');
  const emailErr = document.getElementById('adminEmailErr');
  const pwErr = document.getElementById('adminPasswordErr');
  const formErr = document.getElementById('adminFormErr');
  const btn = document.getElementById('adminLoginBtn');

  emailErr.textContent = '';
  pwErr.textContent = '';
  formErr.textContent = '';

  const email = emailEl.value.trim();
  const pw = pwEl.value;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailErr.textContent = 'Enter a valid staff email.';
    return;
  }
  if (pw.length < 6) {
    pwErr.textContent = 'Password must be at least 6 characters.';
    return;
  }

  btn.classList.add('is-loading');
  const res = await login(email, pw, 'admin');
  btn.classList.remove('is-loading');

  if (!res.ok) {
    formErr.textContent = res.error;
    return;
  }

  showToast('Signed in to FleetDrive Admin.', 'success');
  const redir = new URLSearchParams(window.location.search).get('redirect');
  if (redir && !redir.startsWith('http') && !redir.startsWith('//') && redir.includes('/admin/')) {
    window.location.href = redir;
  } else {
    window.location.href = 'dashboard.html';
  }
});

refreshIcons();

