export function notFound(req, res) {
  res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint not found' });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'EMAIL_IN_USE', message: 'An account with that email already exists' });
  }
  if (error?.code === 'ECONNREFUSED' || error?.code === 'PROTOCOL_CONNECTION_LOST') {
    return res.status(503).json({ error: 'DATABASE_UNAVAILABLE', message: 'Database is temporarily unavailable' });
  }
  if (error?.code === 'ER_BAD_FIELD_ERROR' || error?.code === 'ER_NO_SUCH_TABLE') {
    return res.status(503).json({
      error: 'MIGRATION_REQUIRED',
      message: 'The database schema is out of date. Apply pending database migrations.',
    });
  }
  const status = Number(error?.status) || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: error?.code || 'INTERNAL_ERROR',
    message: status >= 500 ? 'An unexpected error occurred' : error.message,
  });
}
