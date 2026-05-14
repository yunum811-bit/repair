# 🔧 ระบบแจ้งซ่อม IT (IT Repair Ticket System)

ระบบจัดการใบแจ้งซ่อมสำหรับฝ่าย IT พร้อมระบบหลังบ้าน, แจ้งเตือนอีเมล, จัดการผู้ใช้ และ Dashboard สถิติ

## ✨ Features

- **ระบบแจ้งซ่อม**: สร้าง/ติดตาม/จัดการใบแจ้งซ่อม
- **ระบบผู้ใช้ 3 ระดับ**: User, Technician, Admin
- **Dashboard**: แสดงสถิติภาพรวม พร้อมกราฟ
- **แจ้งเตือนอีเมล**: แจ้งเตือนอัตโนมัติเมื่อมีการสร้าง/อัปเดต ticket
- **จัดการผู้ใช้**: สร้าง/แก้ไข/ปิดการใช้งานผู้ใช้
- **สถิติ**: ข้อมูลเชิงลึก, ประสิทธิภาพช่าง, แนวโน้มรายเดือน
- **รายงาน**: ออกรายงานตามเงื่อนไข พร้อม Export CSV
- **แนบไฟล์**: รองรับการแนบรูปภาพ/เอกสาร
- **Responsive**: ใช้งานได้ทั้ง Desktop และ Mobile

## 🚀 Installation

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file
cp .env.example .env

# 3. Edit .env (configure email settings)

# 4. Seed sample data (optional)
npm run seed

# 5. Start server
npm start
```

## 🔑 Default Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@company.com | admin123 |
| Technician | technician@company.com | tech123 |
| User | user1@company.com | user123 |

## 📧 Email Configuration

แก้ไขไฟล์ `.env` สำหรับตั้งค่า SMTP:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

> หากไม่ตั้งค่า SMTP ระบบจะทำงานในโหมด simulation (บันทึก log แต่ไม่ส่งอีเมลจริง)

## 🏗️ Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: SQLite (better-sqlite3)
- **Frontend**: EJS, Bootstrap 5, Chart.js
- **Auth**: Passport.js (Local Strategy)
- **Email**: Nodemailer

## 📁 Project Structure

```
├── src/
│   ├── server.js          # Entry point
│   ├── config/
│   │   ├── passport.js    # Authentication config
│   │   └── email.js       # Email service
│   ├── database/
│   │   ├── init.js        # Database initialization
│   │   └── seed.js        # Sample data
│   ├── middleware/
│   │   └── auth.js        # Auth middleware
│   ├── routes/
│   │   ├── index.js       # Dashboard
│   │   ├── auth.js        # Login/Profile
│   │   ├── tickets.js     # Ticket CRUD
│   │   ├── admin.js       # Admin panel
│   │   └── api.js         # REST API
│   ├── views/             # EJS templates
│   └── public/            # Static files
├── data/                  # SQLite database
└── package.json
```
"# MA-System" 
"# MA-System" 
