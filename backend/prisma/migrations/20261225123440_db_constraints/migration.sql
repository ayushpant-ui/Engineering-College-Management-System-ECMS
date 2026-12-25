-- Rules Prisma can't express. Run as a separate migration AFTER the schema migration:
--   npx prisma migrate dev --create-only --name db_constraints
--   (paste this file into the new migration.sql, then)
--   npx prisma migrate dev
-- Table and column names follow the @@map names in schema.prisma; columns keep their camelCase names.

-- ── Payments ──

-- Only ONE successful payment per application: a repeated callback can never credit twice
CREATE UNIQUE INDEX "payments_one_complete_per_application"
  ON "payments" ("applicationId")
  WHERE "status" = 'COMPLETE';

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "payments_refund_within_amount" CHECK ("refundedAmount" IS NULL OR ("refundedAmount" >= 0 AND "refundedAmount" <= "amount"));

-- ── Semesters ──

ALTER TABLE "students"
  ADD CONSTRAINT "students_semester_range" CHECK ("semester" BETWEEN 1 AND 8);

ALTER TABLE "curriculum_subjects"
  ADD CONSTRAINT "curriculum_subjects_semester_range" CHECK ("semester" BETWEEN 1 AND 8);

ALTER TABLE "exams"
  ADD CONSTRAINT "exams_semester_range" CHECK ("semester" BETWEEN 1 AND 8),
  ADD CONSTRAINT "exams_fees_not_negative" CHECK ("fee" >= 0 AND "backPaperFee" >= 0),
  ADD CONSTRAINT "exams_dates_in_order" CHECK ("formOpensAt" <= "formClosesAt" AND "formClosesAt" <= "examStartsAt");

-- ── Credit hours, timetable, fees ──

ALTER TABLE "curriculum_subject_components"
  ADD CONSTRAINT "credit_hours_range" CHECK ("creditHours" BETWEEN 1 AND 10);

ALTER TABLE "exam_schedules"
  ADD CONSTRAINT "exam_schedules_end_after_start" CHECK ("endsAt" > "startsAt");

ALTER TABLE "exam_applications"
  ADD CONSTRAINT "exam_applications_fees_not_negative"
  CHECK ("baseFee" >= 0 AND "backPaperUnitFee" >= 0 AND "totalFee" >= 0);

-- ── Case-insensitive uniqueness ("ce-2024-002" and "CE-2024-002" are the same student) ──

CREATE UNIQUE INDEX "students_registration_number_ci" ON "students" (lower("registrationNumber"));
CREATE UNIQUE INDEX "admins_email_ci" ON "admins" (lower("email"));
CREATE UNIQUE INDEX "subjects_code_ci" ON "subjects" (lower("code"));