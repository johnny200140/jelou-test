const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(' ')[1];
  const envToken = process.env.SERVICE_TOKEN;

  if (token && token === envToken) {
    return next();
  } 
  
  return res.status(401).json({ error: 'Unauthorized internal access' });
};

module.exports = { authMiddleware };