const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// In production, store admins in DB. For now, env-based single admin.
const getAdminUser = () => ({
  email: process.env.ADMIN_EMAIL,
  // bcrypt hash of ADMIN_PASSWORD generated at startup (or compare plaintext)
  password: process.env.ADMIN_PASSWORD,
  role: 'admin',
});

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Returns: { success: true, token }
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const admin = getAdminUser();

    // Case-insensitive email match
    if (email.toLowerCase() !== admin.email.toLowerCase()) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Support both plain-text (env) and bcrypt hash comparison
    let passwordMatch = false;
    if (admin.password.startsWith('$2')) {
      // It's a bcrypt hash
      passwordMatch = await bcrypt.compare(password, admin.password);
    } else {
      // Plain-text comparison (env-based)
      passwordMatch = password === admin.password;
    }

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const payload = { email: admin.email, role: admin.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    return res.status(200).json({
      success: true,
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
      user: { email: admin.email, role: admin.role },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during login.',
      error: error.message,
    });
  }
};

/**
 * GET /api/auth/me   (protected)
 * Returns the current logged-in admin's info from the JWT payload.
 */
const me = (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
};

module.exports = { login, me };
