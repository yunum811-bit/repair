function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  req.flash('error_msg', 'กรุณาเข้าสู่ระบบก่อน');
  res.redirect('/auth/login');
}

function ensureAdmin(req, res, next) {
  if (req.isAuthenticated() && req.user.role === 'admin') {
    return next();
  }
  req.flash('error_msg', 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
  res.redirect('/');
}

function ensureTechnician(req, res, next) {
  if (req.isAuthenticated() && (req.user.role === 'technician' || req.user.role === 'admin')) {
    return next();
  }
  req.flash('error_msg', 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
  res.redirect('/');
}

module.exports = { ensureAuthenticated, ensureAdmin, ensureTechnician };
