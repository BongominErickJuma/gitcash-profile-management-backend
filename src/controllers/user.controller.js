const bcrypt = require('bcryptjs');
const { query, queryOne } = require('../config/db.config');

const SALT_ROUNDS = 10;

// ============================
// GET PROFILE
// ============================

exports.getProfile = async (req, res) => {
  try {
    const user = await queryOne(
      'SELECT id,email,role,phone,fullname, username, company_name, contact_name, profile_completed,created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (!user) return res.status(404).json({ error: 'User not found' });

    // delete fields company_name and contact_name if role is developer
    // delete fields fullname and username if role is organization
    if (user.role === 'developer') {
      delete user.company_name;
      delete user.contact_name;
    }

    if (user.role === 'organization') {
      delete user.fullname;
      delete user.username;
    }

    let profile = null;

    if (user.role === 'developer') {
      profile = await queryOne(
        'SELECT * FROM developer_profiles WHERE user_id = ?',
        [req.user.id]
      );

      // FETCH SKILLS
      if (profile) {
        const skills = await query(
          `SELECT 
            s.id,
            s.name,
            s.category,
            ds.is_primary
           FROM developer_skills ds
           JOIN skills s ON s.id = ds.skill_id
           WHERE ds.developer_profile_id = ?`,
          [profile.id]
        );

        profile.skills = skills;
      }
    }

    if (user.role === 'organization') {
      profile = await queryOne(
        'SELECT * FROM organization_profiles WHERE user_id = ?',
        [req.user.id]
      );
    }

    res.json({ ...user, profile });
  } catch (err) {
    console.error('getProfile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================
// UPDATE PROFILE
// ============================

exports.updateProfile = async (req, res) => {
  try {
    const user = await queryOne(
      `SELECT id, role, phone, fullname, username, company_name, contact_name, email
       FROM users WHERE id = ?`,
      [req.user.id]
    );

    if (!user) return res.status(404).json({ error: 'User not found' });

    /* =====================================================
       DEVELOPER
    ====================================================== */
    if (user.role === 'developer') {
      await query(
        `INSERT IGNORE INTO developer_profiles (user_id) VALUES (?)`,
        [user.id]
      );

      const allowed = [
        'gender',
        'profile_image',
        'street_address',
        'city',
        'state',
        'zip_code',
        'country',
        'experience_level',
        'bio',
        'portfolio_url',
        'national_id_file'
      ];

      const updates = [];
      const params = [];

      for (const field of allowed) {
        if (req.body[field] !== undefined) {
          updates.push(`${field} = ?`);
          params.push(req.body[field]);
        }
      }

      if (updates.length) {
        params.push(user.id);

        await query(
          `UPDATE developer_profiles 
           SET ${updates.join(', ')} 
           WHERE user_id = ?`,
          params
        );
      }

      /* ==========================
         SKILLS UPDATE
      ========================== */

      let skills = req.body.skills;

      if (typeof skills === 'string') {
        try {
          skills = JSON.parse(skills);
        } catch (err) {
          console.log('Skills JSON parse failed');
          skills = null;
        }
      }

      if (Array.isArray(skills)) {
        const profile = await queryOne(
          `SELECT id FROM developer_profiles WHERE user_id = ?`,
          [user.id]
        );

        if (profile) {
          await query(
            `DELETE FROM developer_skills WHERE developer_profile_id = ?`,
            [profile.id]
          );

          for (const skill of skills) {
            if (!skill.name || !skill.category) continue;

            await query(
              `INSERT IGNORE INTO skills (name, category) VALUES (?, ?)`,
              [skill.name, skill.category]
            );

            const skillRow = await queryOne(
              `SELECT id FROM skills WHERE name = ?`,
              [skill.name]
            );

            if (skillRow) {
              await query(
                `INSERT INTO developer_skills
                 (developer_profile_id, skill_id, is_primary)
                 VALUES (?, ?, ?)`,
                [profile.id, skillRow.id, skill.is_primary ? 1 : 0]
              );
            }
          }
        }
      }

      if (!updates.length && (!skills || !skills.length)) {
        return res.status(400).json({ error: 'No fields to update' });
      }
    }

    /* =====================================================
       ORGANIZATION
    ====================================================== */

    if (user.role === 'organization') {
      await query(
        `INSERT IGNORE INTO organization_profiles (user_id) VALUES (?)`,
        [user.id]
      );

      const allowed = [
        'company_logo',
        'registration_number',
        'tin',
        'incorporation_date',
        'business_type',
        'industry',
        'company_email',
        'company_phone',
        'website',
        'company_description',
        'street_address',
        'city',
        'state_region',
        'country',
        'postal_code',
        'contact_title',
        'contact_email',
        'contact_phone',
        'verification_document'
      ];

      const updates = [];
      const params = [];

      for (const field of allowed) {
        if (req.body[field] !== undefined) {
          updates.push(`${field} = ?`);
          params.push(req.body[field]);
        }
      }

      if (!updates.length)
        return res.status(400).json({ error: 'No fields to update' });

      params.push(user.id);

      await query(
        `UPDATE organization_profiles
         SET ${updates.join(', ')}
         WHERE user_id = ?`,
        params
      );
    }

    /* =====================================================
       PROFILE COMPLETION
    ====================================================== */

    let isComplete = false;

    if (user.role === 'developer') {
      const profile = await queryOne(
        `SELECT * FROM developer_profiles WHERE user_id = ?`,
        [user.id]
      );

      if (profile) {
        const userFieldsValid =
          user.fullname &&
          user.fullname.trim() !== '' &&
          user.username &&
          user.username.trim() !== '' &&
          user.email;

        const profileFields = [
          'gender',
          'profile_image',
          'street_address',
          'city',
          'state',
          'country',
          'experience_level',
          'bio'
        ];

        const profileFieldsValid = profileFields.every(
          field => profile[field] && profile[field].toString().trim() !== ''
        );

        const skillsCount = await queryOne(
          `SELECT COUNT(*) AS count 
           FROM developer_skills ds
           JOIN developer_profiles dp 
           ON ds.developer_profile_id = dp.id
           WHERE dp.user_id = ?`,
          [user.id]
        );

        const hasSkills = skillsCount && skillsCount.count > 0;

        isComplete = userFieldsValid && profileFieldsValid && hasSkills;
      }
    }

    if (user.role === 'organization') {
      const profile = await queryOne(
        `SELECT * FROM organization_profiles WHERE user_id = ?`,
        [user.id]
      );

      if (profile) {
        const userFieldsValid =
          user.company_name && user.contact_name && user.email;

        const profileFields = [
          'company_logo',
          'registration_number',
          'tin',
          'business_type',
          'industry',
          'company_email',
          'company_phone',
          'street_address',
          'city',
          'country',
          'contact_title',
          'contact_email',
          'contact_phone',
          'verification_document'
        ];

        const profileFieldsValid = profileFields.every(
          field => profile[field] && profile[field].toString().trim() !== ''
        );

        isComplete = userFieldsValid && profileFieldsValid;
      }
    }

    await query(`UPDATE users SET profile_completed = ? WHERE id = ?`, [
      isComplete ? 1 : 0,
      user.id
    ]);

    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    console.error('updateProfile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ============================
// CHANGE PASSWORD
// ============================
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 8)
      return res.status(400).json({ error: 'Password must be 8+ chars' });

    const user = await queryOne(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.user.id]
    );

    const match = await bcrypt.compare(currentPassword, user.password_hash);

    if (!match)
      return res.status(401).json({ error: 'Current password incorrect' });

    const hash = await bcrypt.hash(newPassword, SALT_ROUNDS);

    await query('UPDATE users SET password_hash = ? WHERE id = ?', [
      hash,
      req.user.id
    ]);

    res.json({ message: 'Password updated' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
};
