const dotenv = require('dotenv');

dotenv.config();

const config = {
  otp: {
    expiryMinutes: parseInt(process.env.OTP_EXPIRY_MINUTES || '10', 10),
    length: parseInt(process.env.OTP_LENGTH || '6', 10)
  },

  jwt: {
    secret:
      process.env.JWT_SECRET ||
      '00472a904570c95b1e35a3699c2862381a382c13173606a9148bdf1763899ab623120cb3bb5b8b41d94fa8df32dbde37d2c31c24a65b03f8f170e244f792a137',
    expiresIn: process.env.JWT_EXPIRE || '7d'
  },

  smtp: process.env.SMTP_HOST
    ? {
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '465', 10),
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
        from: process.env.SMTP_FROM || 'noreply@nervous.example.com'
      }
    : null
};

module.exports = config;
