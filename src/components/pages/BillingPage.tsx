import React, { useMemo, useState } from 'react';
import {
  Bell,
  CreditCard,
  Download,
  FileSpreadsheet,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { downloadCSV, exportInvoiceToPDF } from '../../lib/exportUtils';
import { formatCurrency } from '../../lib/platforms';
import type { InvoiceRecord, InvoiceStatus } from '../../types';
import { Badge, ConfirmModal, EmptyState, Modal } from '../ui/Primitives';

const STATUS_BADGE: Record<InvoiceStatus, { label: string; variant: 'sage' | 'beige' | 'error' | 'neutral' }> = {
  paid: { label: 'Paid', variant: 'sage' },
  pending: { label: 'Pending', variant: 'beige' },
  overdue: { label: 'Overdue', variant: 'error' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
};

export const BillingPage: React.FC = () => {
  const {
    invoices,
    clients,
    activeWorkspace,
    canManageCompany,
    addInvoice,
    updateInvoiceStatus,
    addInvoicePayment,
    sendInvoiceReminder,
    deleteInvoice,
    pushToast,
  } = useApp();

  const billableClients = useMemo(
    () => clients.filter((c) => c.is_billable_client !== false),
    [clients]
  );

  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [paymentModalInv, setPaymentModalInv] = useState<InvoiceRecord | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [form, setForm] = useState({
    invoice_number: `PLN-${new Date().getFullYear()}-${String(invoices.length + 21).padStart(3, '0')}`,
    company_id: billableClients[0]?.id || '',
    notes: '',
    amount: 25000,
    currency: 'INR',
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    status: 'pending' as InvoiceStatus,
  });

  const filtered = useMemo(
    () =>
      invoices.filter((inv) =>
        statusFilter === 'all' ? true : inv.status === statusFilter
      ),
    [invoices, statusFilter]
  );

  const totals = useMemo(() => {
    const paid = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + Number(i.amount), 0);
    const pending = invoices.filter((i) => i.status === 'pending').reduce((s, i) => s + Number(i.amount), 0);
    const overdue = invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + Number(i.amount), 0);
    const currencies = Array.from(new Set(invoices.map((i) => i.currency)));
    return {
      paid,
      pending,
      overdue,
      currencyLabel: currencies.length === 0 ? 'INR' : currencies.length === 1 ? currencies[0] : 'Mixed',
    };
  }, [invoices]);

  const handleExportCSV = () => {
    downloadCSV(
      `planner-invoices-${activeWorkspace.slug}.csv`,
      ['Invoice #', 'Client', 'Description', 'Amount', 'Currency', 'Issue Date', 'Due Date', 'Status', 'Paid At'],
      filtered.map((inv) => [
        inv.invoice_number,
        clients.find((c) => c.id === inv.company_id)?.name || 'Client',
        inv.notes || '',
        inv.amount,
        inv.currency,
        inv.issue_date,
        inv.due_date,
        inv.status,
        inv.paid_at || '',
      ])
    );
    pushToast('Invoices exported', 'CSV file downloaded.', 'success');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_id) {
      pushToast('Select a billable client', 'Only billable client records can have invoices.', 'error');
      return;
    }
    if (!form.notes.trim()) {
      pushToast('Missing description', 'Enter an invoice description.', 'error');
      return;
    }
    await addInvoice({
      ...form,
      paid_at: form.status === 'paid' ? new Date().toISOString() : null,
    });
    setModalOpen(false);
    setForm((prev) => ({
      ...prev,
      notes: '',
      invoice_number: `PLN-${new Date().getFullYear()}-${String(invoices.length + 22).padStart(3, '0')}`,
    }));
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInv || payAmount <= 0) return;
    await addInvoicePayment(paymentModalInv.id, {
      amount: payAmount,
      currency: paymentModalInv.currency,
      method: payMethod,
      reference: payRef.trim(),
      paid_at: new Date().toISOString(),
    });
    setPaymentModalInv(null);
    setPayRef('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="sf-page-title">Billing & Invoices</h2>
          <p className="text-xs text-[#81766B] mt-1">
            Linked to billable client records with payment history, due reminders, PDF invoices, and CSV exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="sf-btn-secondary text-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          {canManageCompany && (
            <button
              type="button"
              onClick={() => {
                setForm((p) => ({ ...p, company_id: billableClients[0]?.id || '' }));
                setModalOpen(true);
              }}
              className="sf-btn-primary text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Invoice</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sf-card p-5">
          <p className="text-xs text-[#81766B]">Collected (Paid)</p>
          <p className="text-2xl font-semibold text-[#465740] mt-1.5">
            {totals.currencyLabel === 'Mixed'
              ? `${totals.paid.toLocaleString('en-IN')} Mixed`
              : formatCurrency(totals.paid, totals.currencyLabel)}
          </p>
        </div>
        <div className="sf-card p-5">
          <p className="text-xs text-[#81766B]">Awaiting Payment (Pending)</p>
          <p className="text-2xl font-semibold text-[#302720] mt-1.5">
            {totals.currencyLabel === 'Mixed'
              ? `${totals.pending.toLocaleString('en-IN')} Mixed`
              : formatCurrency(totals.pending, totals.currencyLabel)}
          </p>
        </div>
        <div className="sf-card p-5">
          <p className="text-xs text-[#81766B]">Overdue Balance</p>
          <p className="text-2xl font-semibold text-[#9E4738] mt-1.5">
            {totals.currencyLabel === 'Mixed'
              ? `${totals.overdue.toLocaleString('en-IN')} Mixed`
              : formatCurrency(totals.overdue, totals.currencyLabel)}
          </p>
        </div>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'paid', 'pending', 'overdue', 'cancelled'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors ${
              statusFilter === st
                ? 'bg-[#49372F] border-[#49372F] text-[#FFFDF7]'
                : 'bg-[#FFFDF7] border-[#D8CCBB] text-[#81766B] hover:bg-[#F5F0E6]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-5 h-5" />}
          title="No invoices found"
          description="Create a billable client invoice or adjust the status filter."
        />
      ) : (
        <div className="sf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Client</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Dates</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const comp = clients.find((c) => c.id === inv.company_id);
                  const st = STATUS_BADGE[inv.status] ?? STATUS_BADGE.pending;
                  const paidSum = (inv.payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
                  return (
                    <tr key={inv.id}>
                      <td className="font-semibold text-[#302720] whitespace-nowrap">
                        {inv.invoice_number}
                      </td>
                      <td className="text-[#81766B] whitespace-nowrap">
                        {comp?.name || 'Client Record'}
                      </td>
                      <td className="text-[#302720]">
                        <p>{inv.notes || 'Retainer Invoice'}</p>
                        {paidSum > 0 && (
                          <p className="text-[10px] text-[#81766B]">
                            Payments logged: {formatCurrency(paidSum, inv.currency)} ({inv.payments?.length} tx)
                          </p>
                        )}
                      </td>
                      <td className="font-medium text-[#302720] whitespace-nowrap">
                        {formatCurrency(inv.amount, inv.currency)}
                      </td>
                      <td className="text-xs text-[#81766B] whitespace-nowrap">
                        <p>Issued: {inv.issue_date}</p>
                        <p>Due: {inv.due_date}</p>
                      </td>
                      <td>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            exportInvoiceToPDF(inv, comp?.name || 'Client', activeWorkspace?.name || 'PLANNER')
                          }
                          className="p-1.5 rounded-lg text-[#81766B] hover:text-[#302720] hover:bg-[#F5F0E6] inline-flex align-middle"
                          title="Download Invoice PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {canManageCompany && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentModalInv(inv);
                                setPayAmount(inv.amount);
                              }}
                              className="p-1.5 rounded-lg text-[#81766B] hover:text-[#302720] hover:bg-[#F5F0E6] inline-flex align-middle"
                              title="Payment history & record payment"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                            </button>
                            {(inv.status === 'pending' || inv.status === 'overdue') && (
                              <button
                                type="button"
                                onClick={() => sendInvoiceReminder(inv.id)}
                                className="p-1.5 rounded-lg text-[#81766B] hover:text-[#302720] hover:bg-[#F5F0E6] inline-flex align-middle"
                                title="Send payment reminder"
                              >
                                <Bell className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <select
                              value={inv.status}
                              onChange={(e) =>
                                updateInvoiceStatus(inv.id, e.target.value as InvoiceStatus)
                              }
                              className="sf-input w-auto px-2 py-1 text-[11px]"
                            >
                              <option value="paid">Paid</option>
                              <option value="pending">Pending</option>
                              <option value="overdue">Overdue</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetId(inv.id)}
                              className="p-1.5 rounded-lg text-[#81766B] hover:text-[#9E4738] hover:bg-[#F5E4E1] inline-flex align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Client Invoice">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Invoice Number</label>
              <input
                type="text"
                required
                value={form.invoice_number}
                onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                className="sf-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Billable Client *</label>
              <select
                value={form.company_id}
                onChange={(e) => setForm({ ...form, company_id: e.target.value })}
                className="sf-input"
              >
                {billableClients.length === 0 ? (
                  <option value="">No billable clients marked</option>
                ) : (
                  billableClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1">Description *</label>
            <input
              type="text"
              required
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Monthly Social Retainer..."
              className="sf-input"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Amount</label>
              <input
                type="number"
                required
                min={0}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className="sf-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="sf-input"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="AUD">AUD (A$)</option>
                <option value="GBP">GBP (£)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Issue Date</label>
              <input
                type="date"
                required
                value={form.issue_date}
                onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
                className="sf-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#302720] mb-1">Due Date</label>
              <input
                type="date"
                required
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="sf-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#302720] mb-1">Initial Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as InvoiceStatus })}
              className="sf-input"
            >
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="sf-btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary text-xs">
              Save Invoice
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment History & Record Transaction Modal */}
      <Modal
        open={Boolean(paymentModalInv)}
        onClose={() => setPaymentModalInv(null)}
        title={`Payments — ${paymentModalInv?.invoice_number || ''}`}
      >
        {paymentModalInv && (
          <div className="space-y-4">
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {(paymentModalInv.payments ?? []).length === 0 ? (
                <p className="text-xs text-[#81766B]">No payments recorded yet for this invoice.</p>
              ) : (
                (paymentModalInv.payments ?? []).map((tx) => (
                  <div key={tx.id} className="p-2.5 rounded-lg bg-[#EAE1D2] border border-[#D8CCBB] flex items-center justify-between text-xs">
                    <div>
                      <p className="font-medium text-[#302720]">
                        {tx.method} {tx.reference ? `(${tx.reference})` : ''}
                      </p>
                      <p className="text-[11px] text-[#81766B]">
                        {new Date(tx.paid_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="font-semibold text-[#302720]">
                      {formatCurrency(tx.amount, tx.currency)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-3 pt-3 border-t border-[#D8CCBB]">
              <p className="text-xs font-semibold text-[#302720]">Record New Payment</p>
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="number"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  placeholder="Amount"
                  className="sf-input"
                />
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="sf-input"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Card">Card</option>
                  <option value="ACH / EFT">ACH / EFT</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Reference #"
                  className="sf-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPaymentModalInv(null)} className="sf-btn-secondary text-xs">
                  Close
                </button>
                <button type="submit" className="sf-btn-primary text-xs">
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) await deleteInvoice(deleteTargetId);
        }}
        title="Delete invoice"
        description="Are you sure you want to remove this invoice record?"
        confirmLabel="Delete Invoice"
      />
    </div>
  );
};
