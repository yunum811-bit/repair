require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const flash = require('connect-flash');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');

const { initDatabaseAsync } = require('./database/init');
const { configurePassport } = require('./config/passport');

const app = express();
const PORT = process.env.PORT || 3000;

async function startServer() {
  // Initialize database (async for sql.js)
  await initDatabaseAsync();

  // Configure passport
  configurePassport(passport);

  // Middleware
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.use(expressLayouts);
  app.set('layout', 'layouts/main');
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  // Session
  app.use(session({
    secret: process.env.SESSION_SECRET || 'default-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
  }));

  // Passport
  app.use(passport.initialize());
  app.use(passport.session());

  // Flash messages
  app.use(flash());

  // Global variables
  app.use((req, res, next) => {
    res.locals.success_msg = req.flash('success_msg');
    res.locals.error_msg = req.flash('error_msg');
    res.locals.error = req.flash('error');
    res.locals.user = req.user || null;
    res.locals.active = '';
    next();
  });

  // Routes
  app.use('/', require('./routes/index'));
  app.use('/auth', require('./routes/auth'));
  app.use('/tickets', require('./routes/tickets'));
  app.use('/admin', require('./routes/admin'));
  app.use('/api', require('./routes/api'));

  // 404 handler
  app.use((req, res) => {
    res.status(404).render('errors/404', { layout: false });
  });

  // Error handler
  app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('errors/500', { layout: false });
  });

  const HOST = process.env.HOST || '0.0.0.0';
  app.listen(PORT, HOST, () => {
    console.log(`🚀 IT Repair System running on http://${HOST}:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});

module.exports = app;
