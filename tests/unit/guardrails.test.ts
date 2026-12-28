import { describe, expect, it } from 'vitest';
import {
  classifyExtractedRecord,
  safeParseRecordBatch,
  type ExtractionSignal,
} from '../../src/lib/guardrails';

const baseSignal: ExtractionSignal = {
  name: 'Claude Max',
  category: 'AI 툴',
  amount: 110,
  currency: 'USD',
  billingDay: 24,
  receiptCount: 2,
  daysSinceLastReceipt: 4,
  hasCancellationNotice: false,
  hasRecentSignupOrWelcome: false,
  isRefundedOrOneTime: false,
  evidence: [{ source: 'Email', date: '2026-12-24', summary: 'Receipt #1' }],
};

describe('classifyExtractedRecord (3-tier Human-in-the-Loop guardrail)', () => {
  it('marks consistent repeated receipts as active', () => {
    const res = classifyExtractedRecord(baseSignal);
    expect(res.status).toBe('active');
  });

  it('flags conflicting cancellation + signup emails as pending_review instead of dropping', () => {
    const res = classifyExtractedRecord({
      ...baseSignal,
      name: 'Google AI Pro',
      hasCancellationNotice: true,
      hasRecentSignupOrWelcome: true,
    });
    expect(res.status).toBe('pending_review');
    expect(res.reviewReason).toContain('혼재');
  });

  it('flags stale receipts (>45 days gap) as pending_review', () => {
    const res = classifyExtractedRecord({
      ...baseSignal,
      name: 'ChatGPT Plan',
      daysSinceLastReceipt: 64,
    });
    expect(res.status).toBe('pending_review');
    expect(res.reviewReason).toContain('64일');
  });

  it('excludes explicit refunds or one-time charges', () => {
    const res = classifyExtractedRecord({
      ...baseSignal,
      name: 'Vercel Pro',
      isRefundedOrOneTime: true,
    });
    expect(res.status).toBe('excluded');
  });

  it('excludes explicit cancellations without a conflicting new signup', () => {
    const res = classifyExtractedRecord({
      ...baseSignal,
      name: 'Cloudflare Add-on',
      hasCancellationNotice: true,
      hasRecentSignupOrWelcome: false,
    });
    expect(res.status).toBe('excluded');
  });
});

describe('safeParseRecordBatch (Zod runtime schema guardrail)', () => {
  it('accepts valid records and rejects malformed entries without throwing', () => {
    const result = safeParseRecordBatch([
      {
        id: 'ok-1',
        name: 'Valid Plan',
        category: 'AI 툴',
        amount: 29000,
        currency: 'KRW',
        billingDay: 3,
        status: 'active',
        evidence: [],
      },
      {
        id: 'bad-1',
        name: '',
        category: 'AI 툴',
        amount: -100,
        currency: 'KRW',
        billingDay: 40,
        status: 'active',
      },
    ]);

    expect(result.valid).toHaveLength(1);
    expect(result.valid[0].id).toBe('ok-1');
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0].index).toBe(1);
    expect(result.rejected[0].errors.length).toBeGreaterThanOrEqual(3);
  });
});
