const { query, queryOne } = require('../config/db.config');
const sendProfileStatusEmail = require('../utils/mailer');

exports.getDevelopers = async (req, res) => {
  try {
    const developers = await query(`
      SELECT 
        dp.id AS profile_id,
        u.id AS user_id,
        u.fullname,
        u.username,
        u.email,
        u.phone,
        dp.verification_status,
        dp.reason,
        dp.created_at
      FROM developer_profiles dp
      JOIN users u ON dp.user_id = u.id
      ORDER BY dp.created_at DESC
    `);

    res.json(developers);
  } catch (err) {
    console.error('getDevelopers error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getOrganizations = async (req, res) => {
  try {
    const organizations = await query(`
      SELECT 
        op.id AS profile_id,
        u.id AS user_id,
        u.company_name,
        u.email,
        u.phone,
        op.verification_status,
        op.reason,
        op.created_at
      FROM organization_profiles op
      JOIN users u ON op.user_id = u.id
      ORDER BY op.created_at DESC
    `);

    res.json(organizations);
  } catch (err) {
    console.error('getOrganizations error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getVerifications = async (req, res) => {
  try {
    const status = req.query.status; // pending | approved | rejected

    let condition = '';
    let params = [];

    if (status) {
      condition = 'WHERE verification_status = ?';
      params.push(status);
    }

    const results = await query(
      `
      SELECT 
        dp.id,
        u.id AS user_id,
        u.fullname AS name,
        u.email,
        u.phone,
        'developer' AS type,
        dp.verification_status,
        dp.reason,
        dp.created_at
      FROM developer_profiles dp
      JOIN users u ON dp.user_id = u.id
      ${condition}

      UNION ALL

      SELECT 
        op.id,
        u.id AS user_id,
        u.company_name AS name,
        u.email,
        u.phone,
        'organization' AS type,
        op.verification_status,
        op.reason,
        op.created_at
      FROM organization_profiles op
      JOIN users u ON op.user_id = u.id
      ${condition}

      ORDER BY created_at DESC
      `,
      [...params, ...params]
    );

    res.json(results);
  } catch (err) {
    console.error('getVerifications error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.approveProfile = async (req, res) => {
  try {
    const { type, id } = req.params;

    if (!['developer', 'organization'].includes(type)) {
      return res.status(400).json({ error: 'Invalid profile type' });
    }

    const table =
      type === 'developer' ? 'developer_profiles' : 'organization_profiles';

    const result = await query(
      `UPDATE ${table}
       SET verification_status = 'approved',
           reason = NULL
       WHERE user_id = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    const user = await queryOne(
      'SELECT email, fullname FROM users WHERE id = ?',
      [id]
    );
    const email = user.email;
    const name = user.fullname;

    await sendProfileStatusEmail(email, name, type, 'suspended', reason);

    res.json({ message: `${type} approved successfully` });
  } catch (err) {
    console.error('approveProfile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.suspendProfile = async (req, res) => {
  try {
    const { type, id } = req.params;

    if (!['developer', 'organization'].includes(type)) {
      return res.status(400).json({ error: 'Invalid profile type' });
    }

    const table =
      type === 'developer' ? 'developer_profiles' : 'organization_profiles';

    const result = await query(
      `UPDATE ${table}
       SET verification_status = 'suspended',
           reason = NULL
       WHERE user_id = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    const user = await queryOne(
      'SELECT email, fullname FROM users WHERE id = ?',
      [id]
    );
    const email = user.email;
    const name = user.fullname;

    await sendProfileStatusEmail(email, name, type, 'suspended', reason);

    res.json({ message: `${type} suspended successfully` });
  } catch (err) {
    console.error('suspendProfile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.rejectProfile = async (req, res) => {
  try {
    const { type, id } = req.params;
    const { reason } = req.body;

    if (!reason)
      return res.status(400).json({ error: 'Rejection reason is required' });

    if (!['developer', 'organization'].includes(type)) {
      return res.status(400).json({ error: 'Invalid profile type' });
    }

    const table =
      type === 'developer' ? 'developer_profiles' : 'organization_profiles';

    const result = await query(
      `UPDATE ${table}
       SET verification_status = 'rejected',
           reason = ?
       WHERE user_id = ?`,
      [reason, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    const user = await queryOne(
      'SELECT email, fullname FROM users WHERE id = ?',
      [id]
    );
    const email = user.email;
    const name = user.fullname;

    await sendProfileStatusEmail(email, name, type, 'suspended', reason);

    res.json({ message: `${type} rejected successfully` });
  } catch (err) {
    console.error('rejectProfile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};
