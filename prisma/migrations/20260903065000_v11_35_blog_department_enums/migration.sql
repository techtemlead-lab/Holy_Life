-- V11.35: additive enum expansion only. Keep separate from data writes that use the new values.
ALTER TYPE "DepartmentCode" ADD VALUE IF NOT EXISTS 'BLOG';
ALTER TYPE "BlogPostStatus" ADD VALUE IF NOT EXISTS 'REVIEW' AFTER 'DRAFT';
