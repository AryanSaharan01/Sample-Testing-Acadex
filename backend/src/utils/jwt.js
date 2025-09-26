import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export const generateToken = (userId) => {
  return jwt.sign(
    { 
      userId,
      timestamp: Date.now()
    }, 
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
      issuer: 'acadex-backend',
      audience: 'acadex-frontend'
    }
  );
};

export const verifyToken = (token) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'acadex-backend',
      audience: 'acadex-frontend'
    });
    return {
      success: true,
      decoded
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
};

export const decodeToken = (token) => {
  try {
    return jwt.decode(token);
  } catch (error) {
    return null;
  }
};