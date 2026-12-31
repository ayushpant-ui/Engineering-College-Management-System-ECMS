import type { Prisma } from "@prisma/client";
import { getFormWindow } from "@/exams/dto/exams.constants";
import { paymentState } from "./applications.constants";

export const applicationInclude = {
  exam: {
    select: {
      id: true,
      name: true,
      semester: true,
      examType: true,
      examStartsAt: true,
      formOpensAt: true,
      formClosesAt: true,
      admitCardsReleasedAt: true,
    },
  },
  backPapers: { include: { subject: { select: { id: true, code: true, name: true } } } },
  payments: {
    select: { id: true, status: true, amount: true, gateway: true, createdAt: true, verifiedAt: true },
    orderBy: { createdAt: "desc" },
  },
  enrollment: { select: { id: true, symbolNumber: true } },
} satisfies Prisma.ExamApplicationInclude;

export type ApplicationRecord = Prisma.ExamApplicationGetPayload<{ include: typeof applicationInclude }>;

export const adminApplicationInclude = {
  ...applicationInclude,
  student: { select: { id: true, registrationNumber: true, fullName: true } },
  reviewedBy: { select: { id: true, fullName: true, email: true } },
} satisfies Prisma.ExamApplicationInclude;

export type AdminApplicationRecord = Prisma.ExamApplicationGetPayload<{ include: typeof adminApplicationInclude }>;

const feesOf = (a: ApplicationRecord) => ({
  base: Number(a.baseFee),
  backPaperUnit: Number(a.backPaperUnitFee),
  total: Number(a.totalFee),
});

const backPapersOf = (a: ApplicationRecord) =>
  a.backPapers.map((b) => ({ subjectId: b.subject.id, code: b.subject.code, name: b.subject.name }));

export function toStudentView(a: ApplicationRecord) {
  const payment = paymentState(a.payments);
  const formWindow = getFormWindow(a.exam);
  const correctable = a.status === "PENDING" || a.status === "REJECTED";

  return {
    id: a.id,
    status: a.status,
    remark: a.remark,
    phone: a.phone,
    submittedAt: a.submittedAt,
    reviewedAt: a.reviewedAt,
    exam: {
      id: a.exam.id,
      name: a.exam.name,
      semester: a.exam.semester,
      examType: a.exam.examType,
      examStartsAt: a.exam.examStartsAt,
      formWindow,
      admitCardsReleased: a.exam.admitCardsReleasedAt !== null,
    },
    fees: feesOf(a),
    backPapers: backPapersOf(a),
    payment,
    symbolNumber: a.enrollment?.symbolNumber ?? null,
    admitCardAvailable:
      a.status === "APPROVED" && payment.status === "PAID" && a.enrollment !== null && a.exam.admitCardsReleasedAt !== null,
    canEdit: correctable && payment.status === "UNPAID" && formWindow === "OPEN",
    canWithdraw: correctable && a.payments.length === 0, // payments can never be deleted
  };
}

export function toAdminRow(a: AdminApplicationRecord) {
  return {
    id: a.id,
    student: a.student,
    phone: a.phone,
    status: a.status,
    remark: a.remark,
    submittedAt: a.submittedAt,
    reviewedAt: a.reviewedAt,
    reviewedBy: a.reviewedBy,
    fees: feesOf(a),
    backPapers: backPapersOf(a),
    payment: paymentState(a.payments),
    symbolNumber: a.enrollment?.symbolNumber ?? null,
    enrolled: a.enrollment !== null,
  };
}

// Detail view: the row plus every payment attempt
export function toAdminDetail(a: AdminApplicationRecord) {
  return {
    ...toAdminRow(a),
    exam: a.exam,
    payments: a.payments.map((p) => ({
      id: p.id,
      status: p.status,
      gateway: p.gateway,
      amount: Number(p.amount),
      createdAt: p.createdAt,
      verifiedAt: p.verifiedAt,
    })),
  };
}