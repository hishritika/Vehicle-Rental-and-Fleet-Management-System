/**
 * FleetDrive — Customer Login & Registration Scripts (js/user/auth-pages.js)
 */

import { login, registerCustomer, getSession } from '../auth.js';
import { showToast, refreshIcons } from '../ui.js';
import { initCustomerLayout } from './layout.js';

initCustomerLayout();

// Redirect if already logged in as user
const existing = getSession('user');
if (existing && existing.role === 'user') {
  window.location.replace('../user/dashboard.html');
}

function getRedirectTarget() {
  const p = new URLSearchParams(window.location.search);
  const redir = p.get('redirect');
  if (redir && !redir.startsWith('http') && !redir.startsWith('//')) {
    return redir;
  }
  return '../user/dashboard.html';
}

// Show/hide password toggles
document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.getAttribute('data-toggle-pw'));
    if (!input) return;
    const isPw = input.type === 'password';
    input.type = isPw ? 'text' : 'password';
    btn.setAttribute('aria-label', isPw ? 'Hide password' : 'Show password');
  });
});

// Login form
const loginForm = document.getElementById('customerLoginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailEl = document.getElementById('loginEmail');
    const pwEl = document.getElementById('loginPassword');
    const emailErr = document.getElementById('loginEmailErr');
    const pwErr = document.getElementById('loginPasswordErr');
    const formErr = document.getElementById('loginFormErr');
    const btn = document.getElementById('loginSubmitBtn');

    emailErr.textContent = '';
    pwErr.textContent = '';
    formErr.textContent = '';

    const email = emailEl.value.trim();
    const pw = pwEl.value;
    let valid = true;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailErr.textContent = 'Please enter a valid email address.';
      valid = false;
    }
    if (pw.length < 6) {
      pwErr.textContent = 'Password must be at least 6 characters.';
      valid = false;
    }
    if (!valid) return;

    btn.classList.add('is-loading');
    const res = await login(email, pw, 'user');
    btn.classList.remove('is-loading');

    if (!res.ok) {
      formErr.textContent = res.error;
      return;
    }

    showToast(`Welcome back, ${res.session.name}!`, 'success');
    window.location.href = getRedirectTarget();
  });
}

// Register form
const regForm = document.getElementById('customerRegisterForm');
if (regForm) {
  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('regName');
    const emailEl = document.getElementById('regEmail');
    const phoneEl = document.getElementById('regPhone');
    const pwEl = document.getElementById('regPassword');
    const confirmEl = document.getElementById('regConfirm');

    const errs = {
      name: document.getElementById('regNameErr'),
      email: document.getElementById('regEmailErr'),
      phone: document.getElementById('regPhoneErr'),
      pw: document.getElementById('regPasswordErr'),
      confirm: document.getElementById('regConfirmErr'),
      form: document.getElementById('regFormErr'),
    };
    Object.values(errs).forEach((el) => (el.textContent = ''));

    const name = nameEl.value.trim();
    const email = emailEl.value.trim();
    const phone = phoneEl.value.trim();
    const pw = pwEl.value;
    const confirm = confirmEl.value;
    let valid = true;

    if (name.length < 2) {
      errs.name.textContent = 'Please enter your full name.';
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email.textContent = 'Please enter a valid email address.';
      valid = false;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      errs.phone.textContent = 'Please enter a valid 10-digit mobile number.';
      valid = false;
    }
    if (pw.length < 6) {
      errs.pw.textContent = 'Password must be at least 6 characters.';
      valid = false;
    }
    if (pw !== confirm) {
      errs.confirm.textContent = 'Passwords do not match.';
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById('regSubmitBtn');
    btn.classList.add('is-loading');
    const res = await registerCustomer({ name, email, phone, password: pw });
    btn.classList.remove('is-loading');

    if (!res.ok) {
      errs.form.textContent = res.error;
      return;
    }

    showToast('Account created! Welcome to FleetDrive.', 'success');
    window.location.href = getRedirectTarget();
  });
}

refreshIcons();

