const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const { getDb } = require('../database/init');

function configurePassport(passport) {
  passport.use(new LocalStrategy(
    { usernameField: 'email' },
    (email, password, done) => {
      const db = getDb();
      const user = db.prepare('SELECT * FROM users WHERE email = ? AND is_active = 1').get(email);

      if (!user) {
        return done(null, false, { message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
      }

      const isMatch = bcrypt.compareSync(password, user.password);
      if (!isMatch) {
        return done(null, false, { message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
      }

      return done(null, user);
    }
  ));

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser((id, done) => {
    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    done(null, user);
  });
}

module.exports = { configurePassport };
