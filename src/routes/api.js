const express = require('express');
const router = express.Router();
const { getDb } = require('../database/init');
const { ensureAuthenticated } = require('../middleware/auth');

// API: Get dashboard stats (for charts)
router.get('/stats', ensureAuthenticated, (req, res) => {
  const db = getDb();

  const stats = {
    byStatus: db.prepare(`
      SELECT status, COUNT(*) as count FROM tickets GROUP BY status
    `).all(),
    byPriority: db.prepare(`
      SELECT priority, COUNT(*) as count FROM tickets GROUP BY priority
    `).all(),
    byCategory: db.prepare(`
      SELECT category, COUNT(*) as count FROM tickets GROUP BY category
    `).all(),
    monthly: db.prepare(`
      SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
      FROM tickets
      WHERE created_at >= date('now', '-6 months')
      GROUP BY month ORDER BY month
    `).all()
  };

  res.json(stats);
});

// API: Get ticket counts for notifications
router.get('/notifications', ensureAuthenticated, (req, res) => {
  const db = getDb();
  const userId = req.user.id;
  const role = req.user.role;

  let notifications = {};

  if (role === 'admin' || role === 'technician') {
    notifications = {
      newTickets: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE status = 'open'").get().count,
      critical: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE priority = 'critical' AND status NOT IN ('resolved', 'closed', 'cancelled')").get().count,
      assignedToMe: role === 'technician' ?
        db.prepare("SELECT COUNT(*) as count FROM tickets WHERE assigned_to = ? AND status NOT IN ('resolved', 'closed', 'cancelled')").get(userId).count : 0
    };
  } else {
    notifications = {
      myOpen: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE requester_id = ? AND status NOT IN ('resolved', 'closed', 'cancelled')").get(userId).count,
      myResolved: db.prepare("SELECT COUNT(*) as count FROM tickets WHERE requester_id = ? AND status = 'resolved'").get(userId).count
    };
  }

  res.json(notifications);
});

module.exports = router;
