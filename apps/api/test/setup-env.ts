// Tests run against the real test database (nexus_test).
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://nexus@127.0.0.1:5544/nexus_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-customer-secret';
process.env.ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'test-admin-secret';
delete process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_WEBHOOK_SECRET;
