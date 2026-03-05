const bcrypt = require('bcryptjs');
const JWTUtils = require('../utils/jwt');
const { query, queryOne } = require('../config/db.config.js');
const config = require('../config/index.js');
const { generateOTP, getOTPExpiry } = require('../utils/otp.js');
const { sendOTPEmail } = require('../utils/mailer.js');

const SALT_ROUNDS = 10;

exports.signUp = async function (req, res) {
  try {
    const {
      role,
      fullname,
      username,
      email,
      phone,
      company_name,
      contact_name,
      contact_email,
      password,
      password_confirmation,
      terms,
      privacy,
      marketing
    } = req.body;

    if (!role || !['developer', 'organization'].includes(role)) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Invalid role'
      });
    }

    if (!password || password !== password_confirmation) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Passwords do not match'
      });
    }

    if (!terms || !privacy) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'You must accept terms and privacy policy'
      });
    }

    let emailToUse = null;
    let phoneToUse = null;

    // =============================
    // Developer Validation
    // =============================
    if (role === 'developer') {
      if (
        !fullname?.trim() ||
        !username?.trim() ||
        !email?.trim() ||
        !phone?.trim()
      ) {
        return res.status(400).json({
          error: 'Bad request',
          message: 'Fullname, username, email and phone are required'
        });
      }

      emailToUse = email.trim().toLowerCase();
      phoneToUse = phone.trim();

      const existing = await queryOne(
        'SELECT id FROM users WHERE email = ? OR username = ?',
        [emailToUse, username.trim()]
      );

      if (existing) {
        return res.status(409).json({
          error: 'Conflict',
          message: 'Email or username already registered'
        });
      }
    }

    // =============================
    // Organization Validation
    // =============================
    if (role === 'organization') {
      if (
        !company_name?.trim() ||
        !contact_name?.trim() ||
        !contact_email?.trim()
      ) {
        return res.status(400).json({
          error: 'Bad request',
          message: 'Company name, contact name and contact email required'
        });
      }

      emailToUse = contact_email.trim().toLowerCase();

      const existing = await queryOne('SELECT id FROM users WHERE email = ?', [
        emailToUse
      ]);

      if (existing) {
        return res.status(409).json({
          error: 'Conflict',
          message: 'Email already registered'
        });
      }
    }

    // =============================
    // Create User
    // =============================
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const result = await query(
      `INSERT INTO users 
      (email, phone, password_hash, role, 
       fullname, username, 
       company_name, contact_name, 
       terms_accepted, privacy_accepted, marketing_opt_in)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        emailToUse,
        phoneToUse,
        passwordHash,
        role,
        fullname?.trim() || null,
        username?.trim() || null,
        company_name?.trim() || null,
        contact_name?.trim() || null,
        1,
        1,
        marketing ? 1 : 0
      ]
    );

    const userId = result.insertId;

    // =============================
    // Generate OTP
    // =============================
    const code = generateOTP(config.otp.length);
    const expiresAt = getOTPExpiry(config.otp.expiryMinutes);

    await query(
      `INSERT INTO verification_tokens 
      (user_id, token, type, expires_at)
      VALUES (?, ?, ?, ?)`,
      [userId, code, 'email', expiresAt]
    );

    // Send OTP

    await sendOTPEmail(emailToUse, code, 'signup');

    return res.status(201).json({
      message: 'OTP sent successfully',
      userId
    });
  } catch (err) {
    console.error('signUp error:', err);
    return res.status(500).json({
      error: 'Internal server error'
    });
  }
};

exports.resendSignUpOTP = async function (req, res) {
  try {
    const { email, contact_email, role } = req.body;

    const currentEmail = role === 'developer' ? email : contact_email;

    if (!currentEmail?.trim()) {
      return res
        .status(400)
        .json({ error: 'Bad request', message: 'Email required' });
    }
    const normalizedEmail = currentEmail.trim().toLowerCase();
    const user = await queryOne(
      'SELECT id, is_email_verified FROM users WHERE email = ?',
      [normalizedEmail]
    );
    if (!user) {
      return res
        .status(404)
        .json({ error: 'Not found', message: 'No account with this email' });
    }
    if (user.is_email_verified) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Account already verified. Please sign in.'
      });
    }

    const userId = user.id;
    const code = generateOTP(config.otp.length);
    const expiresAt = getOTPExpiry(config.otp.expiryMinutes);
    await query(
      'INSERT INTO verification_tokens  (user_id, token, type, expires_at) VALUES (?, ?, ?, ?)',
      [userId, code, 'email', expiresAt]
    );
    await sendOTPEmail(normalizedEmail, code, 'signup');
    res.json({ message: 'Verification code sent', email: normalizedEmail });
  } catch (err) {
    console.error('resendSignUpOTP', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.verifySignUpOTP = async function (req, res) {
  try {
    const { email, contact_email, code, role } = req.body;

    const currentEmail = role === 'developer' ? email : contact_email;

    if (!currentEmail?.trim() || !code) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Email and code are required'
      });
    }

    const normalizedEmail = currentEmail.trim().toLowerCase();
    const tokenCode = String(code).trim();

    // 1️⃣ Find user
    const user = await queryOne(
      `SELECT id, email, role, is_email_verified
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [normalizedEmail]
    );

    if (!user) {
      return res.status(404).json({
        error: 'Not found',
        message: 'User not found'
      });
    }

    if (user.is_email_verified) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Email already verified'
      });
    }

    // 2️⃣ Validate token
    const tokenRow = await queryOne(
      `SELECT id
       FROM verification_tokens
       WHERE user_id = ?
       AND token = ?
       AND type = 'email'
       AND expires_at > NOW()
       AND used_at IS NULL
       ORDER BY id DESC
       LIMIT 1`,
      [user.id, tokenCode]
    );

    if (!tokenRow) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Invalid or expired code'
      });
    }

    // 3️⃣ Mark token used
    await query(
      `UPDATE verification_tokens
       SET used_at = NOW()
       WHERE id = ?`,
      [tokenRow.id]
    );

    // 4️⃣ Mark email verified
    await query(
      `UPDATE users
       SET is_email_verified = 1,
           updated_at = NOW()
       WHERE id = ?`,
      [user.id]
    );

    // 5️⃣ Generate JWT (USING JWTUtils)
    const token = JWTUtils.generateAccessToken(user);

    return res.json({
      message: 'Account verified successfully',
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      },
      token
    });
  } catch (err) {
    console.error('verifySignUpOTP error:', err);
    return res.status(500).json({
      error: 'Internal server error'
    });
  }
};

exports.sendLoginOTP = async function (req, res) {
  try {
    const { email, contact_email, password, role } = req.body;

    if (!role || !['developer', 'organization', 'admin'].includes(role)) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Invalid role'
      });
    }

    const currentEmail =
      role === 'developer' || role === 'admin' ? email : contact_email;

    if (!currentEmail?.trim() || !password?.trim()) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Email and password are required'
      });
    }

    const normalizedEmail = currentEmail.trim().toLowerCase();

    // 🔥 Dynamic column selection
    const emailColumn = 'email';

    // 1️⃣ Find user
    const user = await queryOne(
      `SELECT id, ${emailColumn} AS email, password_hash, is_email_verified
       FROM users
       WHERE ${emailColumn} = ?
       AND role = ?
       AND deleted_at IS NULL
       LIMIT 1`,
      [normalizedEmail, role]
    );

    if (!user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid credentials'
      });
    }

    if (!user.is_email_verified) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Please verify your email first'
      });
    }

    // 2️⃣ Compare password
    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid credentials'
      });
    }

    // 3️⃣ Invalidate old login OTPs
    await query(
      `UPDATE verification_tokens
       SET used_at = NOW()
       WHERE user_id = ?
       AND type = 'email'
       AND used_at IS NULL`,
      [user.id]
    );

    // 4️⃣ Generate OTP
    const code = generateOTP(config.otp.length);
    const expiresAt = getOTPExpiry(config.otp.expiryMinutes);

    await query(
      `INSERT INTO verification_tokens
       (user_id, token, type, expires_at)
       VALUES (?, ?, 'email', ?)`,
      [user.id, String(code), expiresAt]
    );

    await sendOTPEmail(normalizedEmail, code, 'login');

    return res.json({
      message: 'OTP sent to your email'
    });
  } catch (err) {
    console.error('sendLoginOTP error:', err);
    return res.status(500).json({
      error: 'Internal server error'
    });
  }
};

exports.verifyLoginOTP = async function (req, res) {
  try {
    const { role, email, contact_email, code } = req.body;

    if (!role || !['developer', 'organization', 'admin'].includes(role)) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Invalid role'
      });
    }

    const currentEmail =
      role === 'developer' || role === 'admin' ? email : contact_email;

    if (!currentEmail?.trim() || !code) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Email and code required'
      });
    }

    const normalizedEmail = currentEmail.trim().toLowerCase();
    const tokenCode = String(code).trim();

    // 1️⃣ Find user
    const user = await queryOne(
      `SELECT id, email, role, profile_completed
       FROM users
       WHERE email = ?
       AND role = ?
       AND is_email_verified = 1
       AND deleted_at IS NULL
       LIMIT 1`,
      [normalizedEmail, role]
    );

    if (!user) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Account not active or invalid'
      });
    }

    // 2️⃣ Validate OTP
    const tokenRow = await queryOne(
      `SELECT id
       FROM verification_tokens
       WHERE user_id = ?
       AND token = ?
       AND type = 'email'
       AND expires_at > NOW()
       AND used_at IS NULL
       ORDER BY id DESC
       LIMIT 1`,
      [user.id, tokenCode]
    );

    if (!tokenRow) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Invalid or expired code'
      });
    }

    // 3️⃣ Mark OTP used
    await query(
      `UPDATE verification_tokens
       SET used_at = NOW()
       WHERE id = ?`,
      [tokenRow.id]
    );

    // 4️⃣ Generate JWT (USING JWTUtils)
    const token = JWTUtils.generateAccessToken(user);

    // chack if account is approved by admin. use profiles tables (developer_profiles, organization_profiles) and check if verification_status = 'approved'. if not approved, return 403 with message 'Account pending approval. Please wait for admin approval.'

    let isComplete = false;

    if (user.role === 'developer') {
      const profile = await queryOne(
        `SELECT verification_status FROM developer_profiles WHERE user_id = ?`,
        [user.id]
      );
      isComplete = profile?.verification_status === 'approved';
    } else if (user.role === 'organization') {
      const profile = await queryOne(
        `SELECT verification_status FROM organization_profiles WHERE user_id = ?`,
        [user.id]
      );
      isComplete = profile?.verification_status === 'approved';
    }

    return res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        role: user.role,
        email: user.email,
        profile_completed: user.profile_completed,
        is_approved: isComplete
      },
      token
    });
  } catch (err) {
    console.error('verifyLoginOTP error:', err);
    return res.status(500).json({
      error: 'Internal server error'
    });
  }
};

/** POST /auth/forgot-password – send OTP to email for password reset. User will sign in with this code then set new password in Settings. */
exports.forgotPassword = async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email?.trim()) {
      return res
        .status(400)
        .json({ error: 'Bad request', message: 'Email required' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if user exists and is email verified
    const user = await queryOne(
      'SELECT id, email FROM users WHERE email = ? AND is_email_verified = 1 AND deleted_at IS NULL',
      [normalizedEmail]
    );

    if (!user) {
      return res.status(404).json({
        error: 'Not found',
        message: 'No active account with this email'
      });
    }

    // Generate OTP code
    const code = generateOTP(config.otp.length);
    const expiresAt = getOTPExpiry(config.otp.expiryMinutes);

    // Store in verification_tokens table with type 'email' (purpose inferred from context)
    await query(
      `INSERT INTO verification_tokens
       (user_id, token, type, expires_at)
       VALUES (?, ?, 'email', ?)`,
      [user.id, String(code), expiresAt]
    );

    // Send email with password reset context
    await sendOTPEmail(user.email, code, 'password_reset');

    res.json({
      message:
        'Check your email for a verification code. Use it to reset your password.',
      email: user.email
    });
  } catch (err) {
    console.error('forgotPassword error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

/** POST /auth/forgot-password/verify – verify reset code, issue token */
exports.verifyForgotPassword = async function verifyForgotPassword(req, res) {
  try {
    const { email, code } = req.body;

    if (!email?.trim() || !code?.trim()) {
      return res
        .status(400)
        .json({ error: 'Bad request', message: 'Email and code required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const tokenCode = String(code).trim();

    // First get the user to get their ID
    const user = await queryOne(
      `SELECT id, email, fullname, username
       FROM users 
       WHERE email = ? 
       AND is_email_verified = 1 
       AND deleted_at IS NULL`,
      [normalizedEmail]
    );

    if (!user) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Account not found or not verified'
      });
    }

    // Verify the token from verification_tokens table
    const tokenRow = await queryOne(
      `SELECT id 
       FROM verification_tokens 
       WHERE user_id = ? 
       AND token = ? 
       AND type = 'email' 
       AND expires_at > NOW() 
       AND used_at IS NULL 
       ORDER BY id DESC 
       LIMIT 1`,
      [user.id, tokenCode]
    );

    if (!tokenRow) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Invalid or expired code'
      });
    }

    // Mark token as used
    await query(
      `UPDATE verification_tokens 
       SET used_at = NOW() 
       WHERE id = ?`,
      [tokenRow.id]
    );

    // Generate JWT token for password reset session
    const token = JWTUtils.generateAccessToken(user);

    res.json({
      user: {
        id: user.id,
        fullName: user.fullname || '',
        email: user.email,
        username: user.username || ''
      },
      token
    });
  } catch (err) {
    console.error('verifyForgotPassword error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Additional function to reset password after verification
exports.resetPassword = async function resetPassword(req, res) {
  try {
    const { password } = req.body;
    const userId = req.user.id; // From auth middleware

    if (!password || password.length < 8) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Password must be at least 8 characters long'
      });
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update password and clear any temporary flags
    await query(
      `UPDATE users 
       SET password_hash = ?, 
           updated_at = NOW() 
       WHERE id = ?`,
      [hashedPassword, userId]
    );

    res.json({
      message:
        'Password reset successful. You can now login with your new password.'
    });
  } catch (err) {
    console.error('resetPassword error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};
