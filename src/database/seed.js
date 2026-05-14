require('dotenv').config();
const bcrypt = require('bcryptjs');

async function seed() {
  const { initDatabaseAsync, getDb } = require('./init');
  await initDatabaseAsync();
  const db = getDb();

  console.log('🌱 Seeding database...');

  // Create sample users
  const users = [
    { employee_id: 'EMP002', name: 'สมชาย เทคนิค', email: 'technician@company.com', password: 'tech123', department: 'IT Department', phone: '081-111-1111', role: 'technician' },
    { employee_id: 'EMP003', name: 'สมหญิง ช่างซ่อม', email: 'tech2@company.com', password: 'tech123', department: 'IT Department', phone: '081-222-2222', role: 'technician' },
    { employee_id: 'EMP004', name: 'วิชัย การเงิน', email: 'user1@company.com', password: 'user123', department: 'Finance', phone: '081-333-3333', role: 'user' },
    { employee_id: 'EMP005', name: 'สุดา บัญชี', email: 'user2@company.com', password: 'user123', department: 'Accounting', phone: '081-444-4444', role: 'user' },
    { employee_id: 'EMP006', name: 'ประเสริฐ ขาย', email: 'user3@company.com', password: 'user123', department: 'Sales', phone: '081-555-5555', role: 'user' },
    { employee_id: 'EMP007', name: 'นภา ทรัพยากร', email: 'user4@company.com', password: 'user123', department: 'HR', phone: '081-666-6666', role: 'user' },
    { employee_id: 'EMP008', name: 'กิตติ การตลาด', email: 'user5@company.com', password: 'user123', department: 'Marketing', phone: '081-777-7777', role: 'user' },
  ];

  users.forEach(u => {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(u.email);
    if (!existing) {
      const hashed = bcrypt.hashSync(u.password, 10);
      db.prepare(`
        INSERT INTO users (employee_id, name, email, password, department, phone, role)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(u.employee_id, u.name, u.email, hashed, u.department, u.phone, u.role);
    }
  });
  console.log('✅ Users created');

  // Create sample tickets
  const tickets = [
    { title: 'คอมพิวเตอร์เปิดไม่ติด', description: 'กดปุ่มเปิดแล้วไม่มีอะไรเกิดขึ้น ไฟไม่ติดเลย ลองเปลี่ยนปลั๊กแล้วก็ยังไม่ได้', category: 'คอมพิวเตอร์', priority: 'high', location: 'ชั้น 3 ห้อง 301', requester_id: 4, status: 'open' },
    { title: 'อินเทอร์เน็ตช้ามาก', description: 'ใช้อินเทอร์เน็ตช้ามากตั้งแต่เช้า โหลดเว็บนานมาก Speed test ได้แค่ 2 Mbps', category: 'เครือข่าย', priority: 'medium', location: 'ชั้น 2 ห้อง 205', requester_id: 5, status: 'in_progress', assigned_to: 2 },
    { title: 'เครื่องพิมพ์กระดาษติด', description: 'เครื่องพิมพ์ HP LaserJet กระดาษติดบ่อยมาก เปิดฝาดึงกระดาษออกแล้วก็ยังติดอีก', category: 'เครื่องพิมพ์', priority: 'medium', location: 'ชั้น 1 ห้องสำเนา', requester_id: 6, status: 'resolved', assigned_to: 3 },
    { title: 'ติดตั้ง Microsoft Office', description: 'ต้องการติดตั้ง Microsoft Office 365 บนเครื่องใหม่', category: 'ซอฟต์แวร์', priority: 'low', location: 'ชั้น 4 ห้อง 402', requester_id: 7, status: 'open' },
    { title: 'อีเมลส่งไม่ได้', description: 'ส่งอีเมลไม่ได้ตั้งแต่เมื่อวาน ขึ้น error Connection timeout ทุกครั้ง', category: 'อีเมล', priority: 'high', location: 'ชั้น 3 ห้อง 305', requester_id: 4, status: 'in_progress', assigned_to: 2 },
    { title: 'จอคอมพิวเตอร์กระพริบ', description: 'จอมอนิเตอร์กระพริบเป็นระยะ ทำให้ปวดตา ลองเปลี่ยนสาย HDMI แล้วก็ยังเป็น', category: 'คอมพิวเตอร์', priority: 'medium', location: 'ชั้น 2 ห้อง 201', requester_id: 5, status: 'waiting_parts', assigned_to: 3 },
    { title: 'VPN เชื่อมต่อไม่ได้', description: 'ต้องการใช้ VPN ทำงานจากบ้าน แต่เชื่อมต่อไม่ได้ ขึ้น Authentication failed', category: 'เครือข่าย', priority: 'high', location: 'Work from home', requester_id: 8, status: 'open' },
    { title: 'เครื่องสแกนเนอร์ไม่ทำงาน', description: 'สแกนเนอร์ Epson ไม่ทำงาน กดปุ่มสแกนแล้วไม่มีอะไรเกิดขึ้น', category: 'เครื่องพิมพ์', priority: 'low', location: 'ชั้น 1 ห้องธุรการ', requester_id: 6, status: 'closed', assigned_to: 2 },
    { title: 'ลืมรหัสผ่าน Windows', description: 'ลืมรหัสผ่านเข้า Windows ต้องการ reset', category: 'ซอฟต์แวร์', priority: 'critical', location: 'ชั้น 3 ห้อง 310', requester_id: 7, status: 'resolved', assigned_to: 2 },
    { title: 'WiFi ห้องประชุมใช้ไม่ได้', description: 'WiFi ในห้องประชุมใหญ่ชั้น 5 ใช้ไม่ได้ ต้องใช้ประชุมพรุ่งนี้เช้า', category: 'เครือข่าย', priority: 'critical', location: 'ชั้น 5 ห้องประชุมใหญ่', requester_id: 8, status: 'in_progress', assigned_to: 3 },
  ];

  function generateTicketNumber(index) {
    const month = (index % 12 + 1).toString().padStart(2, '0');
    const num = (1000 + index).toString();
    return `IT24${month}-${num}`;
  }

  tickets.forEach((t, i) => {
    const ticketNum = generateTicketNumber(i);
    const existing = db.prepare('SELECT id FROM tickets WHERE ticket_number = ?').get(ticketNum);
    if (!existing) {
      db.prepare(`
        INSERT INTO tickets (ticket_number, title, description, category, priority, location, requester_id, status, assigned_to)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(ticketNum, t.title, t.description, t.category, t.priority, t.location, t.requester_id, t.status, t.assigned_to || null);
    }
  });
  console.log('✅ Tickets created');

  // Create sample comments
  const commentCount = db.prepare('SELECT COUNT(*) as count FROM comments').get().count;
  if (commentCount === 0) {
    db.prepare('INSERT INTO comments (ticket_id, user_id, content, is_internal) VALUES (?, ?, ?, ?)').run(2, 2, 'ตรวจสอบแล้ว พบว่า switch ชั้น 2 มีปัญหา กำลังดำเนินการแก้ไข', 0);
    db.prepare('INSERT INTO comments (ticket_id, user_id, content, is_internal) VALUES (?, ?, ?, ?)').run(2, 2, 'สั่งอุปกรณ์ทดแทนแล้ว รอ 1-2 วัน', 1);
    db.prepare('INSERT INTO comments (ticket_id, user_id, content, is_internal) VALUES (?, ?, ?, ?)').run(3, 3, 'เปลี่ยน roller ใหม่แล้ว ทดสอบพิมพ์ 50 แผ่นไม่มีปัญหา', 0);
    db.prepare('INSERT INTO comments (ticket_id, user_id, content, is_internal) VALUES (?, ?, ?, ?)').run(5, 2, 'ตรวจสอบ mail server แล้ว พบว่า port ถูก block กำลังแก้ไข', 0);
    db.prepare('INSERT INTO comments (ticket_id, user_id, content, is_internal) VALUES (?, ?, ?, ?)').run(6, 3, 'ต้องเปลี่ยนสาย display port ใหม่ สั่งของแล้ว', 0);
    console.log('✅ Comments created');
  }

  // Create activity logs
  const activityCount = db.prepare('SELECT COUNT(*) as count FROM activity_logs').get().count;
  if (activityCount === 0) {
    db.prepare('INSERT INTO activity_logs (ticket_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(1, 4, 'created', 'สร้างใบแจ้งซ่อม: คอมพิวเตอร์เปิดไม่ติด');
    db.prepare('INSERT INTO activity_logs (ticket_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(2, 5, 'created', 'สร้างใบแจ้งซ่อม: อินเทอร์เน็ตช้ามาก');
    db.prepare('INSERT INTO activity_logs (ticket_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(2, 1, 'assigned', 'มอบหมายให้: สมชาย เทคนิค');
    db.prepare('INSERT INTO activity_logs (ticket_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(2, 2, 'status_changed', 'เปลี่ยนสถานะเป็น: กำลังดำเนินการ');
    db.prepare('INSERT INTO activity_logs (ticket_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(3, 6, 'created', 'สร้างใบแจ้งซ่อม: เครื่องพิมพ์กระดาษติด');
    db.prepare('INSERT INTO activity_logs (ticket_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(3, 1, 'assigned', 'มอบหมายให้: สมหญิง ช่างซ่อม');
    db.prepare('INSERT INTO activity_logs (ticket_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(3, 3, 'status_changed', 'เปลี่ยนสถานะเป็น: แก้ไขแล้ว');
    console.log('✅ Activity logs created');
  }

  console.log('');
  console.log('🎉 Seed completed! You can now login with:');
  console.log('   Admin:      admin@company.com / admin123');
  console.log('   Technician: technician@company.com / tech123');
  console.log('   User:       user1@company.com / user123');
}

seed().catch(err => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
