import { jsPDF } from 'jspdf';
import type {
  AnalyticsDailyPoint,
  Campaign,
  Client,
  InvoiceRecord,
  Post,
  SocialAccount,
} from '../types';
import { formatNumber } from './platforms';

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ReportKpis {
  followers: number;
  reach: number;
  impressions: number;
  engagementRate: number;
  publishedPosts: number;
  scheduledPosts: number;
}

export interface ReportExportPayload {
  title?: string;
  workspaceName: string;
  client?: Client | null;
  dateRangeLabel: string;
  isDemoData: boolean;
  kpis?: ReportKpis;
  metrics?: ReportKpis;
  analyticsSeries: AnalyticsDailyPoint[];
  accounts: SocialAccount[];
  topPosts: Post[];
  campaigns: Campaign[];
  taskSummary?: { completed: number; pending: number; overdue: number };
  approvalSummary?: { pending: number; approved: number; changesRequested: number };
}

export function exportReportToPDF(payload: ReportExportPayload) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 52;
  const kpis = payload.kpis ?? payload.metrics ?? {
    followers: 0,
    reach: 0,
    impressions: 0,
    engagementRate: 0,
    publishedPosts: 0,
    scheduledPosts: 0,
  };

  doc.setFillColor(245, 240, 230);
  doc.rect(0, 0, pageWidth, 126, 'F');
  doc.setDrawColor(216, 204, 187);
  doc.line(0, 126, pageWidth, 126);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(73, 55, 47);
  doc.text('PLANNER  |  CLIENT PERFORMANCE REPORT', margin, y);

  y += 26;
  doc.setFontSize(20);
  doc.text(payload.client ? payload.client.name : payload.workspaceName, margin, y);

  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(129, 118, 107);
  const subtitle = `${payload.title || 'Monthly Performance Summary'}  •  Period: ${payload.dateRangeLabel}  •  Generated ${new Date().toLocaleDateString()}`;
  doc.text(subtitle, margin, y);

  if (payload.isDemoData) {
    y += 16;
    doc.setTextColor(23, 23, 23);
    doc.text('Notice: Includes labeled demonstration sample metrics where live OAuth insights are unavailable.', margin, y);
  }

  y = 152;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(23, 23, 23);
  doc.text('Executive Summary', margin, y);
  y += 14;

  const cards = [
    ['Total Followers', formatNumber(kpis.followers)],
    ['Total Reach', formatNumber(kpis.reach)],
    ['Total Impressions', formatNumber(kpis.impressions)],
    ['Avg. Engagement Rate', `${kpis.engagementRate.toFixed(2)}%`],
    ['Published Posts', String(kpis.publishedPosts)],
    ['Scheduled Posts', String(kpis.scheduledPosts)],
  ];

  const colW = (pageWidth - margin * 2 - 20) / 3;
  cards.forEach(([label, val], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = margin + col * (colW + 10);
    const boxY = y + row * 58;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(229, 229, 229);
    doc.roundedRect(x, boxY, colW, 48, 6, 6, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 82, 82);
    doc.text(label, x + 10, boxY + 17);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(23, 23, 23);
    doc.text(val, x + 10, boxY + 35);
  });

  y += 136;

  if (payload.taskSummary || payload.approvalSummary) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(23, 23, 23);
    doc.text('Operations, Approvals & Tasks Summary', margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(82, 82, 82);
    const parts: string[] = [];
    if (payload.approvalSummary) {
      parts.push(
        `Approvals: ${payload.approvalSummary.approved} Approved • ${payload.approvalSummary.pending} Pending • ${payload.approvalSummary.changesRequested} Revisions Requested`
      );
    }
    if (payload.taskSummary) {
      parts.push(
        `Tasks: ${payload.taskSummary.completed} Completed • ${payload.taskSummary.pending} Pending • ${payload.taskSummary.overdue} Overdue`
      );
    }
    doc.text(parts.join('   |   '), margin, y);
    y += 22;
  }

  if (payload.accounts.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(23, 23, 23);
    doc.text('Connected & Tracked Channels', margin, y);
    y += 14;

    payload.accounts.slice(0, 6).forEach((acc) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(23, 23, 23);
      doc.text(`${acc.platform.toUpperCase()} — ${acc.account_name} (${acc.handle})`, margin, y + 12);
      doc.setTextColor(82, 82, 82);
      doc.text(
        `${formatNumber(acc.followers_count)} followers  •  Status: ${acc.connection_status}`,
        pageWidth - margin,
        y + 12,
        { align: 'right' }
      );
      doc.setDrawColor(229, 229, 229);
      doc.line(margin, y + 18, pageWidth - margin, y + 18);
      y += 22;
    });
    y += 14;
  }

  if (payload.campaigns.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(23, 23, 23);
    doc.text('Campaign Overview', margin, y);
    y += 14;
    payload.campaigns.slice(0, 5).forEach((c) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(23, 23, 23);
      doc.text(`${c.name} (${c.status.toUpperCase()}) — ${c.start_date} to ${c.end_date}`, margin, y + 10);
      y += 16;
    });
    y += 12;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(23, 23, 23);
  doc.text('Top Content & Published Archive', margin, y);
  y += 16;

  payload.topPosts.slice(0, 5).forEach((post, i) => {
    if (y > 740) {
      doc.addPage();
      y = 52;
    }
    const snippet = post.caption.replace(/\s+/g, ' ').slice(0, 86) + (post.caption.length > 86 ? '...' : '');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(23, 23, 23);
    doc.text(`${i + 1}. [${post.platforms.join(', ').toUpperCase()}] ${snippet}`, margin, y);

    y += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 82, 82);
    const m = post.metrics ?? { reach: 0, impressions: 0, likes: 0, comments: 0, shares: 0, saves: 0 };
    doc.text(
      `Status: ${post.status}  •  Reach: ${formatNumber(m.reach)}  •  Impressions: ${formatNumber(m.impressions)}  •  Likes: ${m.likes}  •  Comments: ${m.comments}`,
      margin + 12,
      y
    );
    y += 18;
  });

  const safeName = (payload.client?.name || payload.workspaceName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`planner-report-${safeName}.pdf`);
}

export function exportInvoiceToPDF(
  invoice: InvoiceRecord,
  clientName: string,
  workspaceName: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  let y = 56;

  doc.setFillColor(245, 240, 230);
  doc.rect(0, 0, pageWidth, 118, 'F');
  doc.setDrawColor(216, 204, 187);
  doc.line(0, 118, pageWidth, 118);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(129, 118, 107);
  doc.text(workspaceName.toUpperCase(), margin, y);

  y += 26;
  doc.setFontSize(22);
  doc.setTextColor(48, 39, 32);
  doc.text(`INVOICE ${invoice.invoice_number}`, margin, y);

  y = 152;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Billed To: ${clientName}`, margin, y);
  doc.text(`Status: ${invoice.status.toUpperCase()}`, pageWidth - margin, y, { align: 'right' });

  y += 20;
  doc.setTextColor(82, 82, 82);
  doc.text(`Issue Date: ${invoice.issue_date}`, margin, y);
  doc.text(`Due Date: ${invoice.due_date}`, pageWidth - margin, y, { align: 'right' });

  y += 32;
  doc.setFillColor(250, 250, 250);
  doc.setDrawColor(229, 229, 229);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 74, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(82, 82, 82);
  doc.text('DESCRIPTION', margin + 14, y + 22);
  doc.text('AMOUNT', pageWidth - margin - 14, y + 22, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(23, 23, 23);
  doc.text(invoice.notes || 'Agency Services & Retainer', margin + 14, y + 48);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `${invoice.currency} ${Number(invoice.amount).toLocaleString(invoice.currency === 'INR' ? 'en-IN' : 'en-US')}`,
    pageWidth - margin - 14,
    y + 48,
    {
      align: 'right',
    }
  );

  y += 108;
  const txs = invoice.payments ?? [];
  if (txs.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Payment History', margin, y);
    y += 18;
    txs.forEach((tx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(82, 82, 82);
      doc.text(
        `${new Date(tx.paid_at).toLocaleDateString()}  •  ${tx.method}${tx.reference ? ` (${tx.reference})` : ''}`,
        margin,
        y
      );
      doc.setTextColor(23, 23, 23);
      doc.text(
        `${tx.currency} ${Number(tx.amount).toLocaleString(tx.currency === 'INR' ? 'en-IN' : 'en-US')}`,
        pageWidth - margin,
        y,
        {
          align: 'right',
        }
      );
      y += 18;
    });
  }

  doc.save(`invoice-${invoice.invoice_number}.pdf`);
}
