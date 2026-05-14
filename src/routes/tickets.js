const express = require('express');
const router = express.Router();
const { getDb } = require('../database/init');
const { ensureAuthenticated, ensureTechnician } = require('../middleware/auth');
const { sendEmail, getTicketCreatedEmail, getTicketUpdatedEmail, getTicketAssignedEmail } = require('../config/email');
const multer = require('multer');
const path = require('path');

// File upload config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../public/uploads')),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Generate ticket number
function generateTicketNumber() {
  const now = new Date();
  const year = now.getFullYear().toString().slice(-2);
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  const random = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
  return `IT${year}${month}-${random}`;
}

// List all tickets
router.get('/', ensureAuthenticated, (req, res) => {
  const db = getDb();
  const { status, priority, category, search } = req.query;
  const userId = req.user.id;
  const role = req.user.role;

  let query = `
    SELECT t.*, u.name as requester_name, a.name as assigned_name
    FROM tickets t
    LEFT JOIN users u ON t.requester_id = u.id
    LEFT JOIN users a ON t.assigned_to = a.id
    WHERE 1=1
  `;
  const params = [];

  // Users can only see their own tickets
  if (role === 'user') {
    query += ' AND t.requester_id = ?';
    params.push(userId);
  }

  if (status) {
    query += ' AND t.status = ?';
    params.push(status);
  }
  if (priority) {
    query += ' AND t.priority = ?';
    params.push(priority);
  }
  if (category) {
    query += ' AND t.category = ?';
    params.push(category);
  }
  if (search) {
    query += ' AND (t.title LIKE ? OR t.ticket_number LIKE ? OR t.description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  query += ' ORDER BY t.created_at DESC';

  const tickets = db.prepare(query).all(...params);
  res.render('tickets/list', { tickets, filters: { status, priority, category, search } });
});

// New ticket form
router.get('/new', ensureAuthenticated, (req, res) => {
  res.render('tickets/new');
});

// Create ticket
router.post('/', ensureAuthenticated, upload.single('attachment'), (req, res) => {
  const db = getDb();
  const { title, description, category, priority, location, asset_tag } = req.body;
  const ticketNumber = generateTicketNumber();
  const attachment = req.file ? req.file.filename : null;

  const result = db.prepare(`
    INSERT INTO tickets (ticket_number, title, description, category, priority, location, asset_tag, attachment, requester_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(ticketNumber, title, description, category, priority || 'medium', location, asset_tag, attachment, req.user.id);

  // Log activity
  db.prepare(`
    INSERT INTO activity_logs (ticket_id, user_id, action, details)
    VALUES (?, ?, 'created', ?)
  `).run(result.lastInsertRowid, req.user.id, `สร้างใบแจ้งซ่อม: ${title}`);

  // Send email notification to admins/technicians
  const admins = db.prepare("SELECT email FROM users WHERE role IN ('admin', 'technician') AND is_active = 1").all();
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(result.lastInsertRowid);
  const emailContent = getTicketCreatedEmail(ticket, req.user);

  admins.forEach(admin => {
    sendEmail(admin.email, emailContent.subject, emailContent.html, ticket.id);
  });

  req.flash('success_msg', `แจ้งซ่อมสำเร็จ! หมายเลข: ${ticketNumber}`);
  res.redirect('/tickets');
});

// View ticket detail
router.get('/:id', ensureAuthenticated, (req, res) => {
  const db = getDb();
  const ticket = db.prepare(`
    SELECT t.*, u.name as requester_name, u.email as requester_email, u.department as requester_dept,
           a.name as assigned_name
    FROM tickets t
    LEFT JOIN users u ON t.requester_id = u.id
    LEFT JOIN users a ON t.assigned_to = a.id
    WHERE t.id = ?
  `).get(req.params.id);

  if (!ticket) {
    req.flash('error_msg', 'ไม่พบใบแจ้งซ่อม');
    return res.redirect('/tickets');
  }

  // Check permission
  if (req.user.role === 'user' && ticket.requester_id !== req.user.id) {
    req.flash('error_msg', 'คุณไม่มีสิทธิ์ดูใบแจ้งซ่อมนี้');
    return res.redirect('/tickets');
  }

  const comments = db.prepare(`
    SELECT c.*, u.name as user_name, u.role as user_role
    FROM comments c
    LEFT JOIN users u ON c.user_id = u.id
    WHERE c.ticket_id = ?
    ORDER BY c.created_at ASC
  `).all(req.params.id);

  const activities = db.prepare(`
    SELECT al.*, u.name as user_name
    FROM activity_logs al
    LEFT JOIN users u ON al.user_id = u.id
    WHERE al.ticket_id = ?
    ORDER BY al.created_at DESC
  `).all(req.params.id);

  const technicians = db.prepare("SELECT id, name FROM users WHERE role IN ('technician', 'admin') AND is_active = 1").all();

  res.render('tickets/detail', { ticket, comments, activities, technicians });
});

// Add comment
router.post('/:id/comment', ensureAuthenticated, upload.single('attachment'), (req, res) => {
  const db = getDb();
  const { content, is_internal } = req.body;
  const attachment = req.file ? req.file.filename : null;

  db.prepare(`
    INSERT INTO comments (ticket_id, user_id, content, is_internal, attachment)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.params.id, req.user.id, content, is_internal ? 1 : 0, attachment);

  // Log activity
  db.prepare(`
    INSERT INTO activity_logs (ticket_id, user_id, action, details)
    VALUES (?, ?, 'commented', 'เพิ่มความคิดเห็น')
  `).run(req.params.id, req.user.id);

  req.flash('success_msg', 'เพิ่มความคิดเห็นเรียบร้อย');
  res.redirect(`/tickets/${req.params.id}`);
});

// Update ticket status
router.post('/:id/status', ensureTechnician, (req, res) => {
  const db = getDb();
  const { status } = req.body;
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(req.params.id);

  if (!ticket) {
    req.flash('error_msg', 'ไม่พบใบแจ้งซ่อม');
    return res.redirect('/tickets');
  }

  let updateQuery = 'UPDATE tickets SET status = ?, updated_at = CURRENT_TIMESTAMP';
  const params = [status];

  if (status === 'resolved') {
    updateQuery += ', resolved_at = CURRENT_TIMESTAMP';
  } else if (status === 'closed') {
    updateQuery += ', closed_at = CURRENT_TIMESTAMP';
  }

  updateQuery += ' WHERE id = ?';
  params.push(req.params.id);

  db.prepare(updateQuery).run(...params);

  // Log activity
  const statusNames = {
    'open': 'เปิด', 'in_progress': 'กำลังดำเนินการ', 'waiting_parts': 'รออะไหล่',
    'resolved': 'แก้ไขแล้ว', 'closed': 'ปิดงาน', 'cancelled': 'ยกเลิก'
  };
  db.prepare(`
    INSERT INTO activity_logs (ticket_id, user_id, action, details)
    VALUES (?, ?, 'status_changed', ?)
  `).run(req.params.id, req.user.id, `เปลี่ยนสถานะเป็น: ${statusNames[status]}`);

  // Send email to requester
  const requester = db.prepare('SELECT * FROM users WHERE id = ?').get(ticket.requester_id);
  const emailContent = getTicketUpdatedEmail(ticket, req.user, status);
  sendEmail(requester.email, emailContent.subject, emailContent.html, ticket.id);

  req.flash('success_msg', 'อัปเดตสถานะเรียบร้อย');
  res.redirect(`/tickets/${req.params.id}`);
});

// Assign ticket
router.post('/:id/assign', ensureTechnician, (req, res) => {
  const db = getDb();
  const { assigned_to } = req.body;

  db.prepare('UPDATE tickets SET assigned_to = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(assigned_to, 'in_progress', req.params.id);

  // Log activity
  const technician = db.prepare('SELECT * FROM users WHERE id = ?').get(assigned_to);
  db.prepare(`
    INSERT INTO activity_logs (ticket_id, user_id, action, details)
    VALUES (?, ?, 'assigned', ?)
  `).run(req.params.id, req.user.id, `มอบหมายให้: ${technician.name}`);

  // Send email to assigned technician
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(req.params.id);
  const emailContent = getTicketAssignedEmail(ticket, technician);
  sendEmail(technician.email, emailContent.subject, emailContent.html, ticket.id);

  req.flash('success_msg', `มอบหมายงานให้ ${technician.name} เรียบร้อย`);
  res.redirect(`/tickets/${req.params.id}`);
});

module.exports = router;
