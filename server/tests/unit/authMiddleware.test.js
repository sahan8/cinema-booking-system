const { requireAuth, requireAdmin } = require('../../src/middleware/auth');

// A fake Express response: jest.fn() records how it was called
function mockResponse() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

describe('requireAuth', () => {
  it('rejects a request without an Authorization header with 401', () => {
    const res = mockResponse();
    const next = jest.fn();

    requireAuth({ headers: {} }, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects an invalid token with 401', () => {
    const res = mockResponse();
    const next = jest.fn();

    requireAuth({ headers: { authorization: 'Bearer not-a-real-token' } }, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('requireAdmin', () => {
  it('blocks a customer with 403', () => {
    const res = mockResponse();
    const next = jest.fn();

    requireAdmin({ user: { role: 'customer' } }, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('lets an admin through', () => {
    const res = mockResponse();
    const next = jest.fn();

    requireAdmin({ user: { role: 'admin' } }, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});
