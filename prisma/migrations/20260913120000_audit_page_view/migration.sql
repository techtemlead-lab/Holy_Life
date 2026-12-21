-- Additive AuditAction enum value for user page visit audit tracking
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PAGE_VIEW';
