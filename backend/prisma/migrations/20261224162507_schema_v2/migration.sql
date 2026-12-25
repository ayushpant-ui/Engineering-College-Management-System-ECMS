/*
  schema_v2: DATA-PRESERVING version.

  What is different from the file Prisma generated:
   - Contact, Student, StudentAccount and result_audit are RENAMED (not dropped and recreated), so their rows survive.
   - New NOT NULL columns on tables that already have rows are added with a default or backfilled first.
   - The old marks columns are dropped (the college records grades), and exam_applications.backPapers / symbolNumber
     are dropped. If you already have REAL exam applications, their back papers would be lost.
   - Exams that already exist are given the first department. Review them afterwards.
*/

-- ======================================================
-- 1. ENUMS
-- ======================================================

CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS');
CREATE TYPE "StudentStatus" AS ENUM ('ACTIVE', 'GRADUATED', 'SUSPENDED', 'DROPPED');
CREATE TYPE "ResultField" AS ENUM ('FINAL', 'THEORY', 'PRACTICAL');

-- (PostgreSQL 12 or later can add enum values inside this migration)
ALTER TYPE "PaymentGateway" ADD VALUE 'CASH';
ALTER TYPE "PaymentGateway" ADD VALUE 'BANK';

-- ======================================================
-- 2. RENAME TABLES (keeps all rows, keys and foreign keys)
-- ======================================================

-- Contact -> contact_messages
ALTER TABLE "Contact" RENAME TO "contact_messages";
ALTER TABLE "contact_messages" RENAME CONSTRAINT "Contact_pkey" TO "contact_messages_pkey";
ALTER SEQUENCE IF EXISTS "Contact_id_seq" RENAME TO "contact_messages_id_seq";
ALTER TABLE "contact_messages" ADD COLUMN "isRead" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "contact_messages_isRead_createdAt_idx" ON "contact_messages"("isRead", "createdAt");

-- Student -> students
ALTER TABLE "Student" RENAME TO "students";
ALTER TABLE "students" RENAME CONSTRAINT "Student_pkey" TO "students_pkey";
ALTER SEQUENCE IF EXISTS "Student_id_seq" RENAME TO "students_id_seq";
ALTER INDEX "Student_registrationNumber_key" RENAME TO "students_registrationNumber_key";
ALTER INDEX "Student_departmentId_admissionYearId_idx" RENAME TO "students_departmentId_admissionYearId_idx";
ALTER TABLE "students" RENAME CONSTRAINT "Student_departmentId_fkey" TO "students_departmentId_fkey";
ALTER TABLE "students" RENAME CONSTRAINT "Student_admissionYearId_fkey" TO "students_admissionYearId_fkey";
ALTER TABLE "students"
  ADD COLUMN "email" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "status" "StudentStatus" NOT NULL DEFAULT 'ACTIVE';
CREATE INDEX "students_semester_idx" ON "students"("semester");
CREATE INDEX "students_status_idx" ON "students"("status");

-- StudentAccount -> student_accounts
ALTER TABLE "StudentAccount" RENAME TO "student_accounts";
ALTER TABLE "student_accounts" RENAME CONSTRAINT "StudentAccount_pkey" TO "student_accounts_pkey";
ALTER SEQUENCE IF EXISTS "StudentAccount_id_seq" RENAME TO "student_accounts_id_seq";
ALTER INDEX "StudentAccount_studentId_key" RENAME TO "student_accounts_studentId_key";
ALTER TABLE "student_accounts" RENAME CONSTRAINT "StudentAccount_studentId_fkey" TO "student_accounts_studentId_fkey";
ALTER TABLE "student_accounts"
  ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastLoginAt" TIMESTAMP(3),
  ADD COLUMN "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lockedUntil" TIMESTAMP(3),
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "student_accounts" ALTER COLUMN "updatedAt" DROP DEFAULT; -- Prisma sets it itself

-- result_audit -> result_audits (marks columns become grade columns)
ALTER TABLE "result_audit" RENAME TO "result_audits";
ALTER TABLE "result_audits" RENAME CONSTRAINT "result_audit_pkey" TO "result_audits_pkey";
ALTER SEQUENCE IF EXISTS "result_audit_id_seq" RENAME TO "result_audits_id_seq";
ALTER INDEX "result_audit_resultId_createdAt_idx" RENAME TO "result_audits_resultId_createdAt_idx";
ALTER TABLE "result_audits" RENAME CONSTRAINT "result_audit_resultId_fkey" TO "result_audits_resultId_fkey";
ALTER TABLE "result_audits" RENAME CONSTRAINT "result_audit_resultComponentId_fkey" TO "result_audits_resultComponentId_fkey";
ALTER TABLE "result_audits"
  DROP COLUMN "oldMarks",
  DROP COLUMN "newMarks",
  ADD COLUMN "field" "ResultField",
  ADD COLUMN "oldGrade" TEXT,
  ADD COLUMN "newGrade" TEXT;
-- adminId used to be a plain number: clear any value that isn't a real admin before adding the foreign key
UPDATE "result_audits" SET "adminId" = NULL WHERE "adminId" IS NOT NULL AND "adminId" NOT IN (SELECT "id" FROM "admins");

-- ======================================================
-- 3. ADD COLUMNS TO EXISTING TABLES (safe for tables that already have rows)
-- ======================================================

ALTER TABLE "admins"
  ADD COLUMN "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastLoginAt" TIMESTAMP(3),
  ADD COLUMN "lockedUntil" TIMESTAMP(3),
  ADD COLUMN "role" "AdminRole" NOT NULL DEFAULT 'ADMIN',
  ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- departments and curricula: updatedAt starts as "now" for rows that already exist
ALTER TABLE "departments"
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "departments" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "curricula"
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "curricula" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "subjects" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "curriculum_subject_components" ALTER COLUMN "fullMarks" DROP NOT NULL;

ALTER TABLE "grade_scales"
  ADD COLUMN "isPass" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0,
  ALTER COLUMN "minPercentage" DROP NOT NULL,
  ALTER COLUMN "maxPercentage" DROP NOT NULL;

-- exams: every exam now belongs to a department
ALTER TABLE "exams"
  ADD COLUMN "admitCardsReleasedAt" TIMESTAMP(3),
  ADD COLUMN "center" TEXT,
  ADD COLUMN "departmentId" INTEGER;
-- REVIEW: existing exams (if any) are assigned to the first department. Correct them afterwards.
UPDATE "exams" SET "departmentId" = (SELECT MIN("id") FROM "departments") WHERE "departmentId" IS NULL;
ALTER TABLE "exams" ALTER COLUMN "departmentId" SET NOT NULL;

-- exam_applications: copy the exam's fees into existing applications, then require them
ALTER TABLE "exam_applications"
  ADD COLUMN "baseFee" DECIMAL(10,2),
  ADD COLUMN "backPaperUnitFee" DECIMAL(10,2),
  ADD COLUMN "reviewedById" INTEGER,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "exam_applications" a
  SET "baseFee" = e."fee", "backPaperUnitFee" = e."backPaperFee"
  FROM "exams" e
  WHERE e."id" = a."examId";
ALTER TABLE "exam_applications"
  ALTER COLUMN "baseFee" SET NOT NULL,
  ALTER COLUMN "backPaperUnitFee" SET NOT NULL,
  ALTER COLUMN "updatedAt" DROP DEFAULT,
  DROP COLUMN "backPapers",
  DROP COLUMN "symbolNumber";

ALTER TABLE "exam_enrollments"
  ADD COLUMN "applicationId" TEXT,
  ADD COLUMN "symbolNumber" TEXT;

ALTER TABLE "payments"
  ADD COLUMN "note" TEXT,
  ADD COLUMN "rawResponse" JSONB,
  ADD COLUMN "receiptNumber" TEXT,
  ADD COLUMN "recordedById" INTEGER,
  ADD COLUMN "refundedAmount" DECIMAL(10,2),
  ALTER COLUMN "productCode" DROP NOT NULL;

-- results: the marks columns go, the final grade columns arrive
ALTER TABLE "result_components"
  DROP COLUMN "gradePoint",
  DROP COLUMN "gradeValue",
  DROP COLUMN "marksObtained";

ALTER TABLE "results"
  ADD COLUMN "finalGrade" TEXT,
  ADD COLUMN "gradePoint" DECIMAL(8,2),
  ADD COLUMN "gradeValue" DECIMAL(4,2);

-- publishedBy (a plain number) becomes publishedById (a real link to an admin)
ALTER TABLE "result_publications" RENAME COLUMN "publishedBy" TO "publishedById";
UPDATE "result_publications" SET "publishedById" = NULL WHERE "publishedById" IS NOT NULL AND "publishedById" NOT IN (SELECT "id" FROM "admins");

-- ======================================================
-- 4. NEW TABLES
-- ======================================================

CREATE TABLE "cohort_curricula" (
    "id" SERIAL NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "academicYearId" INTEGER NOT NULL,
    "curriculumId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cohort_curricula_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_schedules" (
    "id" SERIAL NOT NULL,
    "examId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "room" TEXT,

    CONSTRAINT "exam_schedules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_application_back_papers" (
    "id" SERIAL NOT NULL,
    "applicationId" TEXT NOT NULL,
    "subjectId" INTEGER NOT NULL,

    CONSTRAINT "exam_application_back_papers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "adminId" INTEGER,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- ======================================================
-- 5. INDEXES
-- ======================================================

DROP INDEX "exams_examPeriodId_semester_examType_idx";

CREATE UNIQUE INDEX "curricula_id_departmentId_key" ON "curricula"("id", "departmentId");
CREATE INDEX "curriculum_subject_components_componentId_idx" ON "curriculum_subject_components"("componentId");
CREATE INDEX "curriculum_subjects_subjectId_idx" ON "curriculum_subjects"("subjectId");

CREATE INDEX "cohort_curricula_curriculumId_idx" ON "cohort_curricula"("curriculumId");
CREATE UNIQUE INDEX "cohort_curricula_departmentId_academicYearId_key" ON "cohort_curricula"("departmentId", "academicYearId");

CREATE INDEX "exams_departmentId_semester_idx" ON "exams"("departmentId", "semester");
CREATE UNIQUE INDEX "exams_examPeriodId_departmentId_semester_examType_key" ON "exams"("examPeriodId", "departmentId", "semester", "examType");

CREATE INDEX "exam_schedules_examId_startsAt_idx" ON "exam_schedules"("examId", "startsAt");
CREATE UNIQUE INDEX "exam_schedules_examId_subjectId_key" ON "exam_schedules"("examId", "subjectId");

CREATE INDEX "exam_applications_studentId_idx" ON "exam_applications"("studentId");
CREATE UNIQUE INDEX "exam_application_back_papers_applicationId_subjectId_key" ON "exam_application_back_papers"("applicationId", "subjectId");

CREATE UNIQUE INDEX "exam_enrollments_applicationId_key" ON "exam_enrollments"("applicationId");
CREATE INDEX "exam_enrollments_studentId_idx" ON "exam_enrollments"("studentId");
CREATE UNIQUE INDEX "exam_enrollments_examId_symbolNumber_key" ON "exam_enrollments"("examId", "symbolNumber");

CREATE UNIQUE INDEX "payments_receiptNumber_key" ON "payments"("receiptNumber");
CREATE INDEX "payments_transactionCode_idx" ON "payments"("transactionCode");
CREATE INDEX "payments_createdAt_idx" ON "payments"("createdAt");

CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");
CREATE INDEX "audit_logs_adminId_createdAt_idx" ON "audit_logs"("adminId", "createdAt");

-- ======================================================
-- 6. FOREIGN KEYS
-- ======================================================

ALTER TABLE "cohort_curricula" ADD CONSTRAINT "cohort_curricula_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cohort_curricula" ADD CONSTRAINT "cohort_curricula_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cohort_curricula" ADD CONSTRAINT "cohort_curricula_curriculumId_departmentId_fkey" FOREIGN KEY ("curriculumId", "departmentId") REFERENCES "curricula"("id", "departmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exams" ADD CONSTRAINT "exams_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exam_applications" ADD CONSTRAINT "exam_applications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "exam_application_back_papers" ADD CONSTRAINT "exam_application_back_papers_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "exam_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_application_back_papers" ADD CONSTRAINT "exam_application_back_papers_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exam_enrollments" ADD CONSTRAINT "exam_enrollments_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "exam_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "result_publications" ADD CONSTRAINT "result_publications_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "result_audits" ADD CONSTRAINT "result_audits_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "payments" ADD CONSTRAINT "payments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;