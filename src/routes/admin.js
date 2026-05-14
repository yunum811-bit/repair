const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { getDb } = require('../database/init');
const { ensureAdmin } = require('../middleware/auth');

// Admin dashboard / User management
router.get('/users', ensureAdmin, (req, res) => {
  const db = getDb();
  const users = db.prepare(`
    SELECT u.*, 
      (SELECT COUNT(*) FROM tickets WHERE requester_id = u.id) as ticket_count,
      (SELECT COUNT(*) FROM tickets WHERE assigned_to = u.id) as assigned_count
    FROM users u
    ORDER BY u.created_at DESC
  `).all();

  res.render('admin/users', { users });
});

// Create user form
router.get('/users/new', ensureAdmin, (req, res) => {
  res.render('admin/user-form', { editUser: null });
});

// Create user
router.post('/users', ensureAdmin, (req, res) => {
  const db = getDb();
  const { employee_id, name, email, password, department, phone, role } = req.body;

  // Check if email exists
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    req.flash('error_msg', 'อีเมลนี้ถูกใช้งานแล้ว');
    return res.redirect('/admin/users/new');
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  db.prepare(`
    INSERT INTO users (employee_id, name, email, password, department, phone, role)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(employee_id, name, email, hashedPassword, department, phone, role || 'user');

  req.flash('success_msg', `สร้างผู้ใช้ ${name} เรียบร้อย`);
  res.redirect('/admin/users');
});

// Edit user form
router.get('/users/:id/edit', ensureAdmin, (req, res) => {
  const db = getDb();
  const editUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);

  if (!editUser) {
    req.flash('error_msg', 'ไม่พบผู้ใช้');
    return res.redirect('/admin/users');
  }

  res.render('admin/user-form', { editUser });
});

// Update user
router.post('/users/:id', ensureAdmin, (req, res) => {
  const db = getDb();
  const { employee_id, name, email, password, department, phone, role, is_active } = req.body;

  let query = 'UPDATE users SET employee_id = ?, name = ?, email = ?, department = ?, phone = ?, role = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
  let params = [employee_id, name, email, department, phone, role, is_active ? 1 : 0, req.params.id];

  if (password) {
    query = 'UPDATE users SET employee_id = ?, name = ?, email = ?, password = ?, department = ?, phone = ?, role = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
    const hashedPassword = bcrypt.hashSync(password, 10);
    params = [employee_id, name, email, hashedPassword, department, phone, role, is_active ? 1 : 0, req.params.id];
  }

  db.prepare(query).run(...params);

  req.flash('success_msg', 'อัปเดตข้อมูลผู้ใช้เรียบร้อย');
  res.redirect('/admin/users');
});

// Delete user (soft delete)
router.post('/users/:id/delete', ensureAdmin, (req, res) => {
  const db = getDb();

  // Don't allow deleting yourself
  if (parseInt(req.params.id) === req.user.id) {
    req.flash('error_msg', 'ไม่สามารถลบบัญชีตัวเองได้');
    return res.redirect('/admin/users');
  }

  db.prepare('UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.id);

  req.flash('success_msg', 'ปิดการใช้งานผู้ใช้เรียบร้อย');
  res.redirect('/admin/users');
});

// Statistics page
router.get('/statistics', ensureAdmin, (req, res) => {
  const db = getDb();

  const stats = {
    // Overall stats
    totalTickets: db.prepare('SELECT COUNT(*) as count FROM tickets').get().count,
    openTickets: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status = 'open'").get().count,
    inProgressTickets: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status = 'in_progress'").get().count,
    resolvedTickets: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status IN ('resolved', 'closed')").get().count,
    cancelledTickets: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status = 'cancelled'").get().count,

    // Average resolution time (in hours)
    avgResolutionTime: db.prepare(`
      SELECT AVG((julianday(resolved_at) - julianday(created_at)) * 24) as avg_hours
      FROM tickets WHERE resolved_at IS NOT NULL
    `).get().avg_hours || 0,

    // By category
    byCategory: db.prepare(`
      SELECT category, COUNT(*) as count,
        SUM(CASE WHEN status IN ('resolved', 'closed') THEN 1 ELSE 0 END) as resolved
      FROM tickets GROUP BY category ORDER BY count DESC
    `).all(),

    // By priority
    byPriority: db.prepare(`
      SELECT priority, COUNT(*) as count
      FROM tickets GROUP BY priority
    `).all(),

    // By status
    byStatus: db.prepare(`
      SELECT status, COUNT(*) as count
      FROM tickets GROUP BY status
    `).all(),

    // Monthly trend (last 12 months)
    monthlyTrend: db.prepare(`
      SELECT strftime('%Y-%m', created_at) as month,
        COUNT(*) as created,
        SUM(CASE WHEN status IN ('resolved', 'closed') THEN 1 ELSE 0 END) as resolved
      FROM tickets
      WHERE created_at >= date('now', '-12 months')
      GROUP BY month ORDER BY month
    `).all(),

    // Top technicians
    topTechnicians: db.prepare(`
      SELECT u.name, COUNT(t.id) as total_assigned,
        SUM(CASE WHEN t.status IN ('resolved', 'closed') THEN 1 ELSE 0 END) as resolved,
        AVG(CASE WHEN t.resolved_at IS NOT NULL 
          THEN (julianday(t.resolved_at) - julianday(t.created_at)) * 24 
          ELSE NULL END) as avg_hours
      FROM users u
      LEFT JOIN tickets t ON t.assigned_to = u.id
      WHERE u.role IN ('technician', 'admin')
      GROUP BY u.id
      ORDER BY resolved DESC
    `).all(),

    // By department
    byDepartment: db.prepare(`
      SELECT u.department, COUNT(t.id) as count
      FROM tickets t
      LEFT JOIN users u ON t.requester_id = u.id
      WHERE u.department IS NOT NULL
      GROUP BY u.department
      ORDER BY count DESC
    `).all(),

    // Recent activity
    recentActivity: db.prepare(`
      SELECT al.*, u.name as user_name, t.ticket_number
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      LEFT JOIN tickets t ON al.ticket_id = t.id
      ORDER BY al.created_at DESC LIMIT 20
    `).all(),

    // Email stats
    emailStats: {
      total: db.prepare('SELECT COUNT(*) as count FROM email_logs').get().count,
      sent: db.prepare("SELECT COUNT(*) as count FROM email_logs WHERE status = 'sent'").get().count,
      failed: db.prepare("SELECT COUNT(*) as count FROM email_logs WHERE status = 'failed'").get().count,
      simulated: db.prepare("SELECT COUNT(*) as count FROM email_logs WHERE status = 'simulated'").get().count
    }
  };

  res.render('admin/statistics', { stats });
});

// Reports
router.get('/reports', ensureAdmin, (req, res) => {
  const db = getDb();
  const { from, to, category, status } = req.query;

  let query = `
    SELECT t.*, u.name as requester_name, u.department, a.name as assigned_name
    FROM tickets t
    LEFT JOIN users u ON t.requester_id = u.id
    LEFT JOIN users a ON t.assigned_to = a.id
    WHERE 1=1
  `;
  const params = [];

  if (from) { query += ' AND DATE(t.created_at) >= ?'; params.push(from); }
  if (to) { query += ' AND DATE(t.created_at) <= ?'; params.push(to); }
  if (category) { query += ' AND t.category = ?'; params.push(category); }
  if (status) { query += ' AND t.status = ?'; params.push(status); }

  query += ' ORDER BY t.created_at DESC';

  const tickets = db.prepare(query).all(...params);
  res.render('admin/reports', { tickets, filters: { from, to, category, status } });
});

module.exports = router;
