// Authentication and role guard helpers (demo only - passwords stored in plain text)

var SESSION_KEYS = {
  user: 'fd_session_user',
  admin: 'fd_session_admin'
};

// Get relative path prefix back to project root
function getRootPrefix() {
  var path = window.location.pathname;
  if (path.indexOf('/auth/') !== -1 || path.indexOf('/user/') !== -1 || path.indexOf('/admin/') !== -1) {
    return '../';
  }
  return './';
}

// Read active session for a role ('user' or 'admin')
function getSession(role) {
  var targetRole = role || (window.location.pathname.indexOf('/admin/') !== -1 ? 'admin' : 'user');
  var key = SESSION_KEYS[targetRole] || SESSION_KEYS.user;
  try {
    var raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// Save session to localStorage
function saveSession(user) {
  var key = SESSION_KEYS[user.role] || SESSION_KEYS.user;
  var session = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    loginAt: todayDateStr()
  };
  localStorage.setItem(key, JSON.stringify(session));
  return session;
}

// Log out only the specified role
function logout(redirectTo, role) {
  var targetRole = role || (window.location.pathname.indexOf('/admin/') !== -1 ? 'admin' : 'user');
  var key = SESSION_KEYS[targetRole] || SESSION_KEYS.user;
  var session = getSession(targetRole);
  localStorage.removeItem(key);
  if (session) {
    logActivity(session.name + ' logged out', session.name, 'auth');
  }
  var prefix = getRootPrefix();
  window.location.href = redirectTo || (targetRole === 'admin' ? prefix + 'admin/login.html' : prefix + 'index.html');
}

// Sign in user or admin (demo only - plain text password comparison)
function login(email, password, expectedRole) {
  var normalized = (email || '').trim().toLowerCase();
  var users = getAll('users');
  var user = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].email.toLowerCase() === normalized) {
      user = users[i];
      break;
    }
  }
  if (!user) return { ok: false, error: 'No account found with that email address.' };
  if (expectedRole && user.role !== expectedRole) {
    return {
      ok: false,
      error: expectedRole === 'admin'
        ? 'This account does not have administrator privileges.'
        : 'Please use the Admin Login for staff accounts.'
    };
  }
  if (user.blocked) return { ok: false, error: 'Your account has been suspended.' };
  if (password !== user.passwordHash) return { ok: false, error: 'Incorrect password.' };

  var session = saveSession(user);
  logActivity(user.name + ' signed in (' + user.role + ')', user.name, 'auth');
  return { ok: true, session: session, user: user };
}

// Register a new customer (demo only - plain text password)
function registerCustomer(data) {
  var normalized = (data.email || '').trim().toLowerCase();
  var users = getAll('users');
  for (var i = 0; i < users.length; i++) {
    if (users[i].email.toLowerCase() === normalized) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
  }
  var newUser = {
    id: nextId('users', 'CUST-', 3),
    name: data.name.trim(),
    email: normalized,
    phone: data.phone.trim(),
    passwordHash: data.password,
    role: 'user',
    dlNumber: '',
    dlExpiry: '',
    kycStatus: 'pending',
    address: 'Mathura, Uttar Pradesh',
    preferredHub: 'Mathura Cantt',
    createdAt: todayDateStr(),
    blocked: false
  };
  insert('users', newUser);
  var session = saveSession(newUser);
  logActivity('New customer registered: ' + newUser.name, newUser.name, 'user');
  return { ok: true, session: session, user: newUser };
}

// Update customer password
function changePassword(userId, currentPassword, newPassword) {
  var user = getById('users', userId);
  if (!user) return { ok: false, error: 'User not found.' };
  if (currentPassword !== user.passwordHash) return { ok: false, error: 'Current password is incorrect.' };
  update('users', userId, { passwordHash: newPassword });
  return { ok: true };
}

// Redirect to customer login if no customer session exists
function requireUserSession() {
  var session = getSession('user');
  if (!session || session.role !== 'user') {
    var prefix = getRootPrefix();
    var currentUrl = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(prefix + 'auth/login.html?redirect=' + currentUrl);
    return null;
  }
  return session;
}

// Redirect to admin login if no admin session exists
function requireAdminSession() {
  var session = getSession('admin');
  if (!session || session.role !== 'admin') {
    var prefix = getRootPrefix();
    window.location.replace(prefix + 'admin/login.html');
    return null;
  }
  return session;
}

var FleetAuth = {
  getRootPrefix: getRootPrefix,
  getSession: getSession,
  login: login,
  logout: logout,
  registerCustomer: registerCustomer,
  changePassword: changePassword,
  requireUserSession: requireUserSession,
  requireAdminSession: requireAdminSession
};
