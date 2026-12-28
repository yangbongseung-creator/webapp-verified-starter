import { z } from 'zod';

export const VerificationStatusSchema = z.enum([
  'active',
  'pending_review',
  'excluded',
]);

export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const EvidenceSchema = z.object({
  source: z.string().min(1, '출처가 필요합니다.'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜는 YYYY-MM-DD 형식이어야 합니다.'),
  summary: z.string().min(1, '근거 요약이 필요합니다.'),
});

export const VerifiedRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, '항목 이름은 필수입니다.').max(120),
  category: z.string().trim().min(1, '카테고리는 필수입니다.').max(60),
  amount: z.number().positive('금액은 0보다 커야 합니다.').max(100_000_000, '금액이 비정상적으로 큽니다.'),
  currency: z.enum(['KRW', 'USD']),
  billingDay: z.number().int().min(1, '결제일은 1~31 사이여야 합니다.').max(31, '결제일은 1~31 사이여야 합니다.'),
  status: VerificationStatusSchema,
  reviewReason: z.string().optional(),
  evidence: z.array(EvidenceSchema).default([]),
});

export type VerifiedRecord = z.infer<typeof VerifiedRecordSchema>;

export interface ExtractionSignal {
  name: string;
  category: string;
  amount: number;
  currency: 'KRW' | 'USD';
  billingDay: number;
  receiptCount: number;
  daysSinceLastReceipt: number;
  hasCancellationNotice: boolean;
  hasRecentSignupOrWelcome: boolean;
  isRefundedOrOneTime: boolean;
  priceChangedUnexpectedly?: boolean;
  evidence: Array<{ source: string; date: string; summary: string }>;
}

/**
 * 3-Tier Human-in-the-Loop classifier.
 * Never silently drops or auto-confirms ambiguous records.
 */
export function classifyExtractedRecord(signal: ExtractionSignal): {
  status: VerificationStatus;
  reviewReason?: string;
} {
  if (signal.isRefundedOrOneTime) {
    return {
      status: 'excluded',
      reviewReason: '환불되었거나 반복 결제가 아닌 일회성 내역입니다.',
    };
  }

  if (signal.hasCancellationNotice && signal.hasRecentSignupOrWelcome) {
    return {
      status: 'pending_review',
      reviewReason: '취소 안내와 신규 가입/환영 메일이 같은 기간에 혼재되어 확인이 필요합니다.',
    };
  }

  if (signal.hasCancellationNotice && !signal.hasRecentSignupOrWelcome) {
    return {
      status: 'excluded',
      reviewReason: '명시적인 구독 취소/종료 안내가 확인되었습니다.',
    };
  }

  if (signal.daysSinceLastReceipt > 45) {
    return {
      status: 'pending_review',
      reviewReason: `최근 ${signal.daysSinceLastReceipt}일간 갱신 영수증이 수신되지 않아 유지/업그레이드 여부 확인이 필요합니다.`,
    };
  }

  if (signal.priceChangedUnexpectedly) {
    return {
      status: 'pending_review',
      reviewReason: '이전 결제 대비 금액 변동이 감지되어 플랜 변경 확인이 필요합니다.',
    };
  }

  if (signal.receiptCount >= 2) {
    return { status: 'active' };
  }

  return {
    status: 'pending_review',
    reviewReason: '단일 결제 기록만 확인되어 정기 구독 여부 확인이 필요합니다.',
  };
}

export function safeParseRecordBatch(input: unknown): {
  valid: VerifiedRecord[];
  rejected: Array<{ index: number; errors: string[] }>;
} {
  if (!Array.isArray(input)) {
    return {
      valid: [],
      rejected: [{ index: -1, errors: ['배열 형식의 데이터만 처리할 수 있습니다.'] }],
    };
  }

  const valid: VerifiedRecord[] = [];
  const rejected: Array<{ index: number; errors: string[] }> = [];

  input.forEach((item, index) => {
    const parsed = VerifiedRecordSchema.safeParse(item);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      rejected.push({
        index,
        errors: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`),
      });
    }
  });

  return { valid, rejected };
}
