-- Add durable failed-login audit events for security monitoring.
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'LOGIN_FAILED';
