/**
 * FleetDrive — Customer Login & Register Controller (js/auth-pages.js)
 */
// Customer login and registration page handlers
  window.FleetNav.renderUnifiedNav();

  var Auth = window.FleetAuth;
  var UI = window.FleetUI;

  function getRedirectTarget() {
    var p = new URLSearchParams(window.location.search);
    var redir = p.get('redirect');
    if (redir && redir.indexOf('http') !== 0 && redir.indexOf('//') !== 0) {
      return redir;
    }
    return '../user/dashboard.html';
  }

  // Password show/hide toggles
  var toggles = document.querySelectorAll('[data-toggle-pw]');
  for (var i = 0; i < toggles.length; i++) {
    toggles[i].addEventListener('click', function () {
      var input = document.getElementById(this.getAttribute('data-toggle-pw'));
      if (!input) return;
      var isPw = input.type === 'password';
      input.type = isPw ? 'text' : 'password';
      this.textContent = isPw ? 'Hide' : 'Show';
    });
  }

  // Customer Login Form
  var loginForm = document.getElementById('customerLoginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = document.getElementById('loginEmail').value.trim();
      var pw = document.getElementById('loginPassword').value;
      var emailErr = document.getElementById('loginEmailErr');
      var pwErr = document.getElementById('loginPasswordErr');
      var formErr = document.getElementById('loginFormErr');
      emailErr.textContent = '';
      pwErr.textContent = '';
      formErr.textContent = '';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        emailErr.textContent = 'Please enter a valid email address.';
        return;
      }
      if (pw.length < 6) {
        pwErr.textContent = 'Password must be at least 6 characters.';
        return;
      }

      var res = Auth.login(email, pw, 'user');
      if (!res.ok) {
        formErr.textContent = res.error;
        return;
      }
      UI.showToast('Welcome, ' + res.session.name + '!', 'success');
      window.location.href = getRedirectTarget();
    });
  }

  // Customer Register Form
  var regForm = document.getElementById('customerRegisterForm');
  if (regForm) {
    regForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('regName').value.trim();
      var email = document.getElementById('regEmail').value.trim();
      var phone = document.getElementById('regPhone').value.trim();
      var pw = document.getElementById('regPassword').value;
      var confirm = document.getElementById('regConfirm').value;

      var errs = {
        name: document.getElementById('regNameErr'),
        email: document.getElementById('regEmailErr'),
        phone: document.getElementById('regPhoneErr'),
        pw: document.getElementById('regPasswordErr'),
        confirm: document.getElementById('regConfirmErr'),
        form: document.getElementById('regFormErr'),
      };
      Object.keys(errs).forEach(function (k) { errs[k].textContent = ''; });

      var valid = true;
      if (name.length < 2) { errs.name.textContent = 'Enter your full name.'; valid = false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { errs.email.textContent = 'Enter a valid email.'; valid = false; }
      if (phone.replace(/\D/g, '').length < 10) { errs.phone.textContent = 'Enter a valid 10-digit mobile number.'; valid = false; }
      if (pw.length < 6) { errs.pw.textContent = 'Password must be at least 6 characters.'; valid = false; }
      if (pw !== confirm) { errs.confirm.textContent = 'Passwords do not match.'; valid = false; }
      if (!valid) return;

      var res = Auth.registerCustomer({ name: name, email: email, phone: phone, password: pw });
      if (!res.ok) {
        errs.form.textContent = res.error;
        return;
      }
      UI.showToast('Account created! Welcome to FleetDrive.', 'success');
      window.location.href = getRedirectTarget();
    });
  }
