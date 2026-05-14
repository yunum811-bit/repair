const serverless = require('serverless-http');
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const flash = require('connect-flash');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');

const { initDatabaseAsync, getDb } = require('../../src/database/init');
const { configurePassport } = require('../../src/config/passport');

const app = express();

let initialized = false;

async function ensureInit() {
  if (!initialized) {
    await initDatabaseAsync();
    configurePassport(passport);
    initialized = true;
  }
}

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../../src/views'));
app.use(expressLayouts);
app.set('layout', 'layouts/main');
app.use(express.static(path.join(__dirname, '../../src/public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session
app.use(session({
  secret: process.env.SESSION_SECRET || 'netlify-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Passport
app.use(passport.initialize());
app.use(passport.session());

// Flash messages
app.use(flash());

// Ensure DB is ready before handling requests
app.use(async (req, res, next) => {
  try {
    await ensureInit();
    res.locals.success_msg = req.flash('success_msg');
    res.locals.error_msg = req.flash('error_msg');
    res.locals.error = req.flash('error');
    res.locals.user = req.user || null;
    res.locals.active = '';
    next();
  } catch (err) {
    console.error('Init error:', err);
    res.status(500).send('Server initialization error');
  }
});

// Routes
app.use('/', require('../../src/routes/index'));
app.use('/auth', require('../../src/routes/auth'));
app.use('/tickets', require('../../src/routes/tickets'));
app.use('/admin', require('../../src/routes/admin'));
app.use('/api', require('../../src/routes/api'));

// 404
app.use((req, res) => {
  res.status(404).render('errors/404', { layout: false });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).render('errors/500', { layout: false });
});

// Export as serverless function
module.exports.handler = serverless(app);
