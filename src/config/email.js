const nodemailer = require('nodemailer');
const { getDb } = require('../database/init');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

async function sendEmail(to, subject, html, ticketId = null) {
  const db = getDb();

  try {
    if (!process.env.SMTP_USER || process.env.SMTP_USER === 'your-email@gmail.com') {
      console.log(`📧 [Email Simulation] To: ${to}, Subject: ${subject}`);
      db.prepare(`
        INSERT INTO email_logs (ticket_id, recipient, subject, status)
        VALUES (?, ?, ?, 'simulated')
      `).run(ticketId, to, subject);
      return { simulated: true };
    }

    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || '"IT Support" <it@company.com>',
      to,
      subject,
      html
    });

    db.prepare(`
      INSERT INTO email_logs (ticket_id, recipient, subject, status)
      VALUES (?, ?, ?, 'sent')
    `).run(ticketId, to, subject);

    console.log(`📧 Email sent: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error('❌ Email error:', error.message);
    db.prepare(`
      INSERT INTO email_logs (ticket_id, recipient, subject, status, error)
      VALUES (?, ?, ?, 'failed', ?)
    `).run(ticketId, to, subject, error.message);
    return null;
  }
}

function getTicketCreatedEmail(ticket, requester) {
  return {
    subject: `[Ticket #${ticket.ticket_number}] แจ้งซ่อมใหม่: ${ticket.title}`,
    html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1a73e8; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">🔧 ระบบแจ้งซ่อม IT</h2>
        </div>
        <div style="padding: 20px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 8px 8px;">
          <h3>แจ้งซ่อมใหม่ #${ticket.ticket_number}</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 8px; font-weight: bold;">หัวข้อ:</td><td style="padding: 8px;">${ticket.title}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold;">ผู้แจ้ง:</td><td style="padding: 8px;">${requester.name}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold;">หมวดหมู่:</td><td style="padding: 8px;">${ticket.category}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold;">ความเร่งด่วน:</td><td style="padding: 8px;">${ticket.priority}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold;">สถานที่:</td><td style="padding: 8px;">${ticket.location || '-'}</td></tr>
          </table>
          <p><strong>รายละเอียด:</strong></p>
          <p style="background: #f5f5f5; padding: 12px; border-radius: 4px;">${ticket.description}</p>
        </div>
      </div>
    `
  };
}

function getTicketUpdatedEmail(ticket, updater, newStatus) {
  const statusMap = {
    'open': '📋 เปิด',
    'in_progress': '🔄 กำลังดำเนินการ',
    'waiting_parts': '⏳ รออะไหล่',
    'resolved': '✅ แก้ไขแล้ว',
    'closed': '🔒 ปิดงาน',
    'cancelled': '❌ ยกเลิก'
  };

  return {
    subject: `[Ticket #${ticket.ticket_number}] อัปเดตสถานะ: ${statusMap[newStatus] || newStatus}`,
    html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1a73e8; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">🔧 ระบบแจ้งซ่อม IT</h2>
        </div>
        <div style="padding: 20px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 8px 8px;">
          <h3>อัปเดต Ticket #${ticket.ticket_number}</h3>
          <p>สถานะใหม่: <strong>${statusMap[newStatus] || newStatus}</strong></p>
          <p>อัปเดตโดย: ${updater.name}</p>
          <p>หัวข้อ: ${ticket.title}</p>
        </div>
      </div>
    `
  };
}

function getTicketAssignedEmail(ticket, technician) {
  return {
    subject: `[Ticket #${ticket.ticket_number}] มอบหมายงานให้คุณ: ${ticket.title}`,
    html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #f57c00; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">🔧 งานใหม่สำหรับคุณ</h2>
        </div>
        <div style="padding: 20px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 8px 8px;">
          <h3>Ticket #${ticket.ticket_number}: ${ticket.title}</h3>
          <p>คุณ ${technician.name} ได้รับมอบหมายงานซ่อมใหม่</p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 8px; font-weight: bold;">หมวดหมู่:</td><td style="padding: 8px;">${ticket.category}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold;">ความเร่งด่วน:</td><td style="padding: 8px;">${ticket.priority}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold;">สถานที่:</td><td style="padding: 8px;">${ticket.location || '-'}</td></tr>
          </table>
          <p><strong>รายละเอียด:</strong></p>
          <p style="background: #f5f5f5; padding: 12px; border-radius: 4px;">${ticket.description}</p>
        </div>
      </div>
    `
  };
}

module.exports = { sendEmail, getTicketCreatedEmail, getTicketUpdatedEmail, getTicketAssignedEmail };
