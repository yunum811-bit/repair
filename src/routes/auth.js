const express = require('express');
const router = express.Router();
const passport = require('passport');
const bcrypt = require('bcryptjs');
const { getDb } = require('../database/init');
const { ensureAuthenticated } = require('../middleware/auth');

// Login page
router.get('/login', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.render('auth/login');
});

// Login process
router.post('/login', (req, res, next) => {
  passport.authenticate('local', {
    successRedirect: '/dashboard',
    failureRedirect: '/auth/login',
    failureFlash: true
  })(req, res, next);
});

// Logout
router.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) console.error(err);
    req.flash('success_msg', 'ออกจากระบบเรียบร้อย');
    res.redirect('/auth/login');
  });
});

// Profile page
router.get('/profile', ensureAuthenticated, (req, res) => {
  const db = getDb();
  const ticketCount = db.prepare('SELECT COUNT(*) as count FROM tickets WHERE requester_id = ?').get(req.user.id).count;
  res.render('auth/profile', { ticketCount });
});

// Update profile
router.post('/profile', ensureAuthenticated, (req, res) => {
  const db = getDb();
  const { name, phone, department } = req.body;

  db.prepare('UPDATE users SET name = ?, phone = ?, department = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(name, phone, department, req.user.id);

  req.flash('success_msg', 'อัปเดตข้อมูลเรียบร้อย');
  res.redirect('/auth/profile');
});

// Change password
router.post('/change-password', ensureAuthenticated, (req, res) => {
  const db = getDb();
  const { current_password, new_password, confirm_password } = req.body;

  if (!bcrypt.compareSync(current_password, req.user.password)) {
    req.flash('error_msg', 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
    return res.redirect('/auth/profile');
  }

  if (new_password !== confirm_password) {
    req.flash('error_msg', 'รหัสผ่านใหม่ไม่ตรงกัน');
    return res.redirect('/auth/profile');
  }

  if (new_password.length < 6) {
    req.flash('error_msg', 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
    return res.redirect('/auth/profile');
  }

  const hashedPassword = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(hashedPassword, req.user.id);

  req.flash('success_msg', 'เปลี่ยนรหัสผ่านเรียบร้อย');
  res.redirect('/auth/profile');
});

module.exports = router;
