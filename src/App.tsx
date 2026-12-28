import { useState, type FormEvent } from 'react';
import {
  VerifiedRecordSchema,
  type VerifiedRecord,
} from './lib/guardrails';

type TabId = 'overview' | 'review' | 'import';

const INITIAL_RECORDS: VerifiedRecord[] = [
  {
    id: 'rec-1',
    name: 'Verified Service A',
    category: 'AI 툴',
    amount: 20,
    currency: 'USD',
    billingDay: 24,
    status: 'active',
    evidence: [
      { source: 'Receipt', date: '2026-11-24', summary: '월간 정기 결제 완료' },
      { source: 'Receipt', date: '2026-12-24', summary: '연속 정기 결제 확인' },
    ],
  },
  {
    id: 'rec-2',
    name: 'Ambiguous Plan B',
    category: 'AI 툴',
    amount: 29000,
    currency: 'KRW',
    billingDay: 3,
    status: 'pending_review',
    reviewReason: '취소 안내와 신규 가입 메일이 같은 날짜에 혼재되어 사용자 확인이 필요합니다.',
    evidence: [
      { source: 'Email', date: '2026-12-03', summary: '신규 가입 환영 메일 + 이전 체험판 취소 안내 동시 수신' },
    ],
  },
  {
    id: 'rec-3',
    name: 'Refunded Trial C',
    category: '클라우드',
    amount: 22,
    currency: 'USD',
    billingDay: 13,
    status: 'excluded',
    reviewReason: '결제 3일 후 환불 처리됨',
    evidence: [
      { source: 'Refund', date: '2026-10-16', summary: '전액/부분 환불 완료' },
    ],
  },
];

function formatAmount(amount: number, currency: 'KRW' | 'USD'): string {
  return currency === 'USD'
    ? `$${amount.toLocaleString('en-US')}`
    : `₩${amount.toLocaleString('ko-KR')}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [records, setRecords] = useState<VerifiedRecord[]>(INITIAL_RECORDS);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('AI 툴');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'KRW' | 'USD'>('KRW');
  const [billingDay, setBillingDay] = useState('15');
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const activeRecords = records.filter((r) => r.status === 'active');
  const reviewRecords = records.filter((r) => r.status === 'pending_review');
  const excludedRecords = records.filter((r) => r.status === 'excluded');

  function updateStatus(id: string, nextStatus: VerifiedRecord['status']) {
    setRecords((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: nextStatus,
              reviewReason: nextStatus === 'active' ? undefined : item.reviewReason,
            }
          : item,
      ),
    );
  }

  function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    setFormErrors([]);

    const candidate = {
      id: `rec-${Date.now()}`,
      name,
      category,
      amount: Number(amount),
      currency,
      billingDay: Number(billingDay),
      status: 'active' as const,
      evidence: [
        {
          source: '직접 입력',
          date: new Date().toISOString().slice(0, 10),
          summary: '스키마 검증 통과 후 등록',
        },
      ],
    };

    const parsed = VerifiedRecordSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormErrors(parsed.error.issues.map((issue) => issue.message));
      return;
    }

    setRecords((prev) => [parsed.data, ...prev]);
    setName('');
    setAmount('');
    setActiveTab('overview');
  }

  return (
    <div className="shell">
      <header className="header">
        <div>
          <h1>WebApp Verified Starter</h1>
          <p>Zod 스키마 검증 · 3단계 승인 큐 · Playwright E2E · GitHub Actions CI 기본 탑재</p>
        </div>
        <span className="badge badge-ok" data-testid="guardrail-status">
          Verification Guardrails Active
        </span>
      </header>

      <section className="kpi-grid" aria-label="검증 상태 요약">
        <div className="card">
          <div className="kpi-label">확정 항목 (Active)</div>
          <div className="kpi-value" data-testid="count-active">
            {activeRecords.length}건
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">확인 필요 (Pending Review)</div>
          <div className="kpi-value" data-testid="count-review">
            {reviewRecords.length}건
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">제외 감사 로그 (Excluded)</div>
          <div className="kpi-value" data-testid="count-excluded">
            {excludedRecords.length}건
          </div>
        </div>
      </section>

      <nav className="tabs" role="tablist" aria-label="메인 탭">
        <button
          type="button"
          role="tab"
          className="tab-btn"
          data-testid="tab-overview"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
        >
          확정 목록 ({activeRecords.length})
        </button>
        <button
          type="button"
          role="tab"
          className="tab-btn"
          data-testid="tab-review"
          aria-selected={activeTab === 'review'}
          onClick={() => setActiveTab('review')}
        >
          확인 필요 큐 ({reviewRecords.length})
        </button>
        <button
          type="button"
          role="tab"
          className="tab-btn"
          data-testid="tab-import"
          aria-selected={activeTab === 'import'}
          onClick={() => setActiveTab('import')}
        >
          검증 추가 · 가져오기
        </button>
      </nav>

      <main>
        {activeTab === 'overview' && (
          <section data-testid="panel-overview" className="list">
            {activeRecords.length === 0 ? (
              <div className="card">확정된 항목이 없습니다.</div>
            ) : (
              activeRecords.map((item) => (
                <article key={item.id} className="item-row" data-testid={`active-item-${item.id}`}>
                  <div>
                    <strong>{item.name}</strong>{' '}
                    <span className="badge badge-ok">{item.category}</span>
                    <div className="item-meta">
                      매월 {item.billingDay}일 · 근거 {item.evidence.length}건
                    </div>
                  </div>
                  <div className="actions">
                    <strong>{formatAmount(item.amount, item.currency)}</strong>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => updateStatus(item.id, 'pending_review')}
                    >
                      재검토로 이동
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {activeTab === 'review' && (
          <section data-testid="panel-review" className="list">
            {reviewRecords.length === 0 ? (
              <div className="card" data-testid="review-empty">
                확인이 필요한 애매한 항목이 없습니다.
              </div>
            ) : (
              reviewRecords.map((item) => (
                <article key={item.id} className="item-row" data-testid={`review-item-${item.id}`}>
                  <div style={{ flex: '1 1 320px' }}>
                    <div>
                      <strong>{item.name}</strong>{' '}
                      <span className="badge badge-warn">확인 필요</span>
                    </div>
                    {item.reviewReason && (
                      <div className="item-meta">{item.reviewReason}</div>
                    )}
                    {item.evidence.length > 0 && (
                      <div className="evidence-box">
                        근거: {item.evidence.map((ev) => `[${ev.date}] ${ev.summary}`).join(' / ')}
                      </div>
                    )}
                  </div>
                  <div className="actions">
                    <strong>{formatAmount(item.amount, item.currency)}</strong>
                    <button
                      type="button"
                      className="btn btn-primary"
                      data-testid={`approve-${item.id}`}
                      onClick={() => updateStatus(item.id, 'active')}
                    >
                      승인(확정)
                    </button>
                    <button
                      type="button"
                      className="btn"
                      data-testid={`exclude-${item.id}`}
                      onClick={() => updateStatus(item.id, 'excluded')}
                    >
                      제외
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {activeTab === 'import' && (
          <section data-testid="panel-import" className="card">
            <h2 style={{ marginTop: 0, fontSize: '16px' }}>스키마 검증 등록 (Zod Guardrail)</h2>
            <form onSubmit={handleAddSubmit} noValidate>
              <div className="form-grid">
                <label className="field">
                  항목 이름
                  <input
                    data-testid="input-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="예: Gemini Pro"
                  />
                </label>
                <label className="field">
                  카테고리
                  <input
                    data-testid="input-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  />
                </label>
                <label className="field">
                  금액
                  <input
                    data-testid="input-amount"
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="29000"
                  />
                </label>
                <label className="field">
                  통화
                  <select
                    data-testid="input-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'KRW' | 'USD')}
                  >
                    <option value="KRW">KRW (₩)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </label>
                <label className="field">
                  매월 결제일 (1~31)
                  <input
                    data-testid="input-day"
                    type="number"
                    value={billingDay}
                    onChange={(e) => setBillingDay(e.target.value)}
                  />
                </label>
              </div>

              {formErrors.length > 0 && (
                <div className="error-box" role="alert" data-testid="form-errors">
                  {formErrors.map((msg) => (
                    <div key={msg}>• {msg}</div>
                  ))}
                </div>
              )}

              <div style={{ marginTop: 14 }}>
                <button type="submit" className="btn btn-primary" data-testid="btn-submit-record">
                  검증 후 등록
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
