import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CreateFeeInvoiceInput,
  FeeInvoice,
  FeeReceiptResponse,
  Student,
  createFeeInvoice,
  getFeeInvoices,
  getFeeReceipts,
  getStudents,
  recordFeePayment,
} from '../api';

type Props = {
  token: string;
};

export const FeesPage: React.FC<Props> = ({ token }) => {
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateFeeInvoiceInput>({
    studentId: '',
    invoiceNumber: '',
    feeTitle: '',
    amount: 0,
    dueDate: '',
    notes: '',
  });

  const [payingInvoice, setPayingInvoice] = useState<FeeInvoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payNotes, setPayNotes] = useState('');

  // Receipt modal state
  const [receipts, setReceipts] = useState<FeeReceiptResponse[]>([]);
  const [activeReceiptId, setActiveReceiptId] = useState('');
  const [loadingReceiptForId, setLoadingReceiptForId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [invList, stuList] = await Promise.all([getFeeInvoices(token), getStudents(token)]);
      setInvoices(invList);
      setStudents(stuList);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load fee records');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [token]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      setError('');
      setNotice('');
      await createFeeInvoice(token, {
        ...form,
        amount: Number(form.amount),
      });
      setCreateOpen(false);
      setForm({ studentId: '', invoiceNumber: '', feeTitle: '', amount: 0, dueDate: '', notes: '' });
      setNotice('Fee invoice created.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to create fee invoice');
    }
  }

  function openPayModal(inv: FeeInvoice) {
    const remaining = Math.max(0, Number(inv.amount) - Number(inv.paidAmount));
    setPayingInvoice(inv);
    setPayAmount(remaining.toFixed(2));
    setPayMethod('UPI');
    setPayNotes('');
  }

  async function handlePay(e: FormEvent) {
    e.preventDefault();
    if (!payingInvoice) return;
    try {
      setError('');
      setNotice('');
      const createdReceipt = await recordFeePayment(token, payingInvoice.id, {
        amount: Number(payAmount),
        paymentMethod: payMethod,
        notes: payNotes,
      });
      setPayingInvoice(null);
      setNotice(`Payment recorded (${createdReceipt.receiptNumber}).`);
      // Immediately open printable receipt modal
      setReceipts([createdReceipt]);
      setActiveReceiptId(createdReceipt.receiptId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to record payment');
    }
  }

  async function handleOpenReceipts(invoiceId: string) {
    try {
      setError('');
      setLoadingReceiptForId(invoiceId);
      const list = await getFeeReceipts(token, invoiceId);
      if (list.length === 0) {
        setError('No payment receipts found for this invoice.');
        return;
      }
      setReceipts(list);
      setActiveReceiptId(list[0].receiptId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load receipts');
    } finally {
      setLoadingReceiptForId(null);
    }
  }

  const activeReceipt =
    receipts.find((r) => r.receiptId === activeReceiptId) ?? receipts[0] ?? null;

  const filtered = useMemo(
    () =>
      invoices.filter((i) =>
        `${i.invoiceNumber} ${i.studentName} ${i.admissionNumber} ${i.feeTitle} ${i.status}`
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [invoices, query]
  );

  const totalBilled = invoices.reduce((sum, i) => sum + Number(i.amount), 0);
  const totalCollected = invoices.reduce((sum, i) => sum + Number(i.paidAmount), 0);
  const totalPending = Math.max(0, totalBilled - totalCollected);

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">FINANCE & BILLING</p>
          <h1>Fees</h1>
          <p className="muted">Generate student fee invoices and record fee payments.</p>
        </div>
        <button className="primary" onClick={() => setCreateOpen(true)}>
          ＋ Create invoice
        </button>
      </section>

      {error && <div className="alert">{error}</div>}
      {notice && <div className="notice">{notice}</div>}

      <section className="stats-grid">
        <div className="stat-card">
          <span>Total billed</span>
          <strong>₹{totalBilled.toLocaleString('en-IN')}</strong>
          <small>{invoices.length} invoices</small>
        </div>
        <div className="stat-card">
          <span>Collected</span>
          <strong>₹{totalCollected.toLocaleString('en-IN')}</strong>
          <small>Verified payments</small>
        </div>
        <div className="stat-card">
          <span>Pending balance</span>
          <strong>₹{totalPending.toLocaleString('en-IN')}</strong>
          <small>Outstanding dues</small>
        </div>
      </section>

      <section className="panel">
        <div className="panel-toolbar">
          <div>
            <h2>Fee ledger</h2>
            <p className="muted">Search by invoice no., student name, fee title, or status.</p>
          </div>
          <input
            className="search"
            placeholder="⌕  Search invoices..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="empty">Loading fee ledger…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">₹</div>
            <b>No fee invoices found</b>
            <p>Create a fee invoice for an active student to begin.</p>
            <button className="secondary" onClick={() => setCreateOpen(true)}>
              Create invoice
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>STUDENT</th>
                  <th>INVOICE</th>
                  <th>FEE TITLE</th>
                  <th>AMOUNT</th>
                  <th>PAID</th>
                  <th>DUE DATE</th>
                  <th>STATUS</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <b>{inv.studentName}</b>
                      <small>
                        Adm #{inv.admissionNumber} · {inv.className}
                      </small>
                    </td>
                    <td>{inv.invoiceNumber}</td>
                    <td>{inv.feeTitle}</td>
                    <td>₹{Number(inv.amount).toLocaleString('en-IN')}</td>
                    <td>₹{Number(inv.paidAmount).toLocaleString('en-IN')}</td>
                    <td>{inv.dueDate}</td>
                    <td>
                      <span
                        className={`badge ${
                          inv.status === 'PAID'
                            ? 'badge-enrolled'
                            : inv.status === 'PARTIAL'
                            ? 'badge-pending'
                            : 'badge-rejected'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="actions">
                      {inv.status !== 'PAID' && (
                        <button onClick={() => openPayModal(inv)}>Record payment</button>
                      )}
                      {(inv.status === 'PAID' || inv.status === 'PARTIAL') && (
                        <button
                          className="secondary"
                          disabled={loadingReceiptForId === inv.id}
                          onClick={() => void handleOpenReceipts(inv.id)}
                        >
                          {loadingReceiptForId === inv.id ? 'Loading…' : 'Receipt'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {createOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <form className="modal" onSubmit={handleCreate}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">NEW FEE INVOICE</p>
                <h2>Create invoice</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setCreateOpen(false)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label className="span-two">
                Student *
                <select
                  required
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                >
                  <option value="">Select student</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName ?? ''} (Adm #{s.admissionNumber} · {s.className})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Invoice number *
                <input
                  required
                  placeholder="INV-2026-001"
                  value={form.invoiceNumber}
                  onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                />
              </label>
              <label>
                Due date *
                <input
                  required
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </label>
              <label>
                Fee title *
                <input
                  required
                  placeholder="Term 1 Tuition Fee"
                  value={form.feeTitle}
                  onChange={(e) => setForm({ ...form, feeTitle: e.target.value })}
                />
              </label>
              <label>
                Amount (₹) *
                <input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  value={form.amount || ''}
                  onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                />
              </label>
              <label className="span-two">
                Notes
                <textarea
                  rows={2}
                  value={form.notes ?? ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </button>
              <button className="primary" type="submit">
                Save invoice
              </button>
            </div>
          </form>
        </div>
      )}

      {payingInvoice && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPayingInvoice(null);
          }}
        >
          <form className="modal" onSubmit={handlePay}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">{payingInvoice.invoiceNumber}</p>
                <h2>Record payment</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setPayingInvoice(null)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Amount received (₹) *
                <input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </label>
              <label>
                Payment method *
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CARD">Card</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </label>
              <label className="span-two">
                Reference / notes
                <input
                  placeholder="Transaction ID or receipt note"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setPayingInvoice(null)}>
                Cancel
              </button>
              <button className="primary" type="submit">
                Confirm payment
              </button>
            </div>
          </form>
        </div>
      )}

      {activeReceipt && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setReceipts([]);
              setActiveReceiptId('');
            }
          }}
        >
          <div className="modal" style={{ maxWidth: 680 }}>
            <div className="modal-heading no-print">
              <div>
                <p className="eyebrow">OFFICIAL FEE RECEIPT</p>
                <h2>{activeReceipt.receiptNumber}</h2>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {receipts.length > 1 && (
                  <select
                    value={activeReceipt.receiptId}
                    onChange={(e) => setActiveReceiptId(e.target.value)}
                  >
                    {receipts.map((r) => (
                      <option key={r.receiptId} value={r.receiptId}>
                        {r.receiptNumber} (₹{Number(r.amountPaidNow).toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                )}
                <button type="button" className="primary" onClick={() => window.print()}>
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => {
                    setReceipts([]);
                    setActiveReceiptId('');
                  }}
                >
                  ×
                </button>
              </div>
            </div>

            <div id="printable-receipt" style={{ padding: '8px 4px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderBottom: '2px solid #0f172a',
                  paddingBottom: 12,
                  marginBottom: 16,
                }}
              >
                <div>
                  <h2 style={{ margin: 0 }}>EduManage</h2>
                  <small>Official Fee Payment Receipt</small>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{activeReceipt.receiptNumber}</strong>
                  <div>
                    <small>
                      {new Date(activeReceipt.paidAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </small>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  background: '#f8fafc',
                  padding: 12,
                  borderRadius: 8,
                  marginBottom: 16,
                }}
              >
                <div>
                  <div>
                    <small>Student:</small> <b>{activeReceipt.studentName}</b>
                  </div>
                  <div>
                    <small>Admission No:</small> {activeReceipt.admissionNumber}
                  </div>
                  <div>
                    <small>Class:</small> {activeReceipt.className}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div>
                    <small>Invoice:</small> <b>{activeReceipt.invoiceNumber}</b>
                  </div>
                  <div>
                    <small>Payment Mode:</small> <b>{activeReceipt.paymentMethod}</b>
                  </div>
                  <div>
                    <small>Guardian:</small> {activeReceipt.guardianName}
                  </div>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>FEE DESCRIPTION</th>
                    <th style={{ textAlign: 'right' }}>AMOUNT PAID</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <b>{activeReceipt.feeTitle}</b>
                      {activeReceipt.notes && <small>{activeReceipt.notes}</small>}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <b>₹{Number(activeReceipt.amountPaidNow).toLocaleString('en-IN')}</b>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div
                style={{
                  marginTop: 16,
                  marginLeft: 'auto',
                  maxWidth: 260,
                  borderTop: '1px solid #cbd5e1',
                  paddingTop: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <small>Total Invoice:</small>
                  <span>₹{Number(activeReceipt.totalInvoiceAmount).toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <small>Total Paid to Date:</small>
                  <span>₹{Number(activeReceipt.totalPaidToDate).toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <b>Paid Now:</b>
                  <b>₹{Number(activeReceipt.amountPaidNow).toLocaleString('en-IN')}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <small>Balance Remaining:</small>
                  <b>₹{Number(activeReceipt.balanceRemaining).toLocaleString('en-IN')}</b>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 32,
                  paddingTop: 12,
                  borderTop: '1px dashed #cbd5e1',
                }}
              >
                <small>Status: {activeReceipt.invoiceStatus}</small>
                <small>Authorized Signatory</small>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};