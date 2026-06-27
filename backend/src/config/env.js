function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} environment variable is not defined!`);
  }
  return value;
}

export const env = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  get isProd() {
    return this.nodeEnv === 'production';
  },
  get mongoUri() {
    return required('MONGO_URI');
  },
  get jwtSecret() {
    return required('JWT_SECRET');
  },
  corsOrigins: (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  maxUploadBytes: parseInt(process.env.MAX_UPLOAD_BYTES || `${2 * 1024 * 1024 * 1024}`, 10),
};
