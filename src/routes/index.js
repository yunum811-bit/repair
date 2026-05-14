const express = require('express');
const router = express.Router();
const { ensureAuthenticated } = require('../middleware/auth');
const { getDb } = require('../database/init');

// Home - redirect to dashboard or login
router.get('/', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.redirect('/auth/login');
});

// Dashboard
router.get('/dashboard', ensureAuthenticated, (req, res) => {
  const db = getDb();
  const userId = req.user.id;
  const role = req.user.role;

  let stats = {};
  let recentTickets = [];
  let myTickets = [];

  if (role === 'admin' || role === 'technician') {
    // Admin/Technician dashboard
    stats = {
      total: db.prepare('SELECT COUNT(*) as count FROM tickets').get().count,
      open: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status = 'open'").get().count,
      in_progress: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status = 'in_progress'").get().count,
      resolved: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status IN ('resolved', 'closed')").get().count,
      critical: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE priority = 'critical' AND status NOT IN ('resolved', 'closed', 'cancelled')").get().count,
      today: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE DATE(created_at) = DATE('now')").get().count
    };

    recentTickets = db.prepare(`
      SELECT t.*, u.name as requester_name, a.name as assigned_name
      FROM tickets t
      LEFT JOIN users u ON t.requester_id = u.id
      LEFT JOIN users a ON t.assigned_to = a.id
      ORDER BY t.created_at DESC LIMIT 10
    `).all();

    // Category stats
    stats.categories = db.prepare(`
      SELECT category, COUNT(*) as count
      FROM tickets
      WHERE status NOT IN ('closed', 'cancelled')
      GROUP BY category
    `).all();

    // Monthly stats
    stats.monthly = db.prepare(`
      SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
      FROM tickets
      GROUP BY month
      ORDER BY month DESC LIMIT 6
    `).all().reverse();

    // Assigned to me (technician)
    if (role === 'technician') {
      myTickets = db.prepare(`
        SELECT t.*, u.name as requester_name
        FROM tickets t
        LEFT JOIN users u ON t.requester_id = u.id
        WHERE t.assigned_to = ? AND t.status NOT IN ('closed', 'cancelled')
        ORDER BY 
          CASE t.priority 
            WHEN 'critical' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            ELSE 4 
          END,
          t.created_at DESC
      `).all(userId);
    }
  } else {
    // User dashboard
    stats = {
      total: db.prepare('SELECT COUNT(*) as count FROM tickets WHERE requester_id = ?').get(userId).count,
      open: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE requester_id = ? AND status = 'open'").get(userId).count,
      in_progress: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE requester_id = ? AND status = 'in_progress'").get(userId).count,
      resolved: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE requester_id = ? AND status IN ('resolved', 'closed')").get(userId).count
    };

    recentTickets = db.prepare(`
      SELECT t.*, a.name as assigned_name
      FROM tickets t
      LEFT JOIN users a ON t.assigned_to = a.id
      WHERE t.requester_id = ?
      ORDER BY t.created_at DESC LIMIT 10
    `).all(userId);
  }

  res.render('dashboard', { stats, recentTickets, myTickets });
});

module.exports = router;
