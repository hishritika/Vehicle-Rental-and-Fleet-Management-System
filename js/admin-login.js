/**
 * FleetDrive — Admin Login Page (js/admin-login.js)
 */
// Admin login form handlers
  window.FleetNav.renderUnifiedNav({ active: 'admin' });

  var Auth = window.FleetAuth;
  var UI = window.FleetUI;

  document.getElementById('toggleAdminPw').addEventListener('click', function () {
    var pw = document.getElementById('adminPassword');
    var isPw = pw.type === 'password';
    pw.type = isPw ? 'text' : 'password';
    this.textContent = isPw ? 'Hide' : 'Show';
  });

  document.getElementById('adminLoginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = document.getElementById('adminEmail').value.trim();
    var pw = document.getElementById('adminPassword').value;
    document.getElementById('adminEmailErr').textContent = '';
    document.getElementById('adminPasswordErr').textContent = '';
    document.getElementById('adminFormErr').textContent = '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById('adminEmailErr').textContent = 'Enter a valid staff email.';
      return;
    }
    if (pw.length < 6) {
      document.getElementById('adminPasswordErr').textContent = 'Password must be at least 6 characters.';
      return;
    }

    var res = Auth.login(email, pw, 'admin');
    if (!res.ok) {
      document.getElementById('adminFormErr').textContent = res.error;
      return;
    }
    UI.showToast('Signed in to FleetDrive Admin.', 'success');
    window.location.href = 'dashboard.html';
  });
