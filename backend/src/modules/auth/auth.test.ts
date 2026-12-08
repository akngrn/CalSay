import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth.schema';

describe('auth schemas', () => {
  it('validates a valid registration payload and normalizes email', () => {
    const result = registerSchema.safeParse({
      name: '  Ali Veli  ',
      email: 'ALI@Example.com',
      password: 'password123',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('Ali Veli');
      expect(result.data.email).toBe('ali@example.com');
    }
  });

  it('rejects short passwords on registration', () => {
    const result = registerSchema.safeParse({
      name: 'Ali',
      email: 'ali@example.com',
      password: '123',
    });
    expect(result.success).toBe(false);
  });

  it('validates login payload', () => {
    const result = loginSchema.safeParse({
      email: 'ali@example.com',
      password: 'password123',
    });
    expect(result.success).toBe(true);
  });
});
