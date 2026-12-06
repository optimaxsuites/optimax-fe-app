import {
  ChangeDetectorRef,
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
} from '@angular/core';
import { AiChatApiService, AiSession } from '../ui/services/ai-chat-api.service';
import { CollaborationService, CollabChannel } from '../ui/services/collaboration.service';
import { Subscription, firstValueFrom } from 'rxjs';

export interface MsgChart {
  series: any;
  chart: any;
  labels?: string[];
  xaxis?: any;
  title?: any;
  legend?: any;
  dataLabels?: any;
  colors?: string[];
  plotOptions?: any;
  isBar: boolean;
}

export interface UiChatMessage {
  id?: number;
  uid: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  isoTime?: string;
  loading?: boolean;
  streaming?: boolean;
  error?: boolean;
  chart?: MsgChart;
  charts?: MsgChart[];
}

interface SuggestedPrompt {
  label: string;
  prompt: string;
  icon: string;
}

@Component({
  selector: 'app-optimaxai',
  templateUrl: './optimax-ai.component.html',
  styleUrls: ['./optimax-ai.component.scss'],
})
export class OptimaxaiComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('chatContainer') chatContainer!: ElementRef;
  @ViewChild('chatInput') chatInputRef!: ElementRef;

  sessions: AiSession[] = [];
  activeSessionId: number | null = null;
  messages: UiChatMessage[] = [];
  newChatMessage = '';
  aiTyping = false;
  showWelcome = true;
  loadingMessages = false;
  deletingId: number | null = null;
  copiedMsgRef: UiChatMessage | null = null;
  renamingId: number | null = null;
  renameValue = '';

  // Context panel
  ctxTab: 'data' | 'tools' | 'history' = 'data';
  ctxCollapsed = false;
  sidebarCollapsed = false;
  expandedGroup: string | null = null;

  toggleGroup(label: string) {
    this.expandedGroup = this.expandedGroup === label ? null : label;
  }

  isGroupCollapsed(label: string): boolean {
    return this.expandedGroup !== label;
  }

  // AI model selection
  selectedModel = 'gpt-4o-mini';
  readonly availableModels = [
    { id: 'gpt-4o',          label: 'GPT-4o',         desc: 'Most capable, balanced' },
    { id: 'gpt-4o-mini',     label: 'GPT-4o Mini',    desc: 'Fast · recommended' },
    { id: 'gpt-4-turbo',     label: 'GPT-4 Turbo',    desc: 'High precision' },
    { id: 'gpt-3.5-turbo',   label: 'GPT-3.5 Turbo',  desc: 'Ultra-fast, basic tasks' },
  ];
  activeCalls: { name: string; done: boolean }[] = [];
  sessionToolCalls: { name: string; time: string }[] = [];

  readonly erpModules = [
    { id: 'hr',         label: 'HR & People' },
    { id: 'pos',        label: 'Point of Sale' },
    { id: 'sales',      label: 'Sales' },
    { id: 'expense',    label: 'Expenses' },
    { id: 'accounting', label: 'Accounting' },
  ];

  // Share modal
  shareModalOpen = false;
  shareModalMsg: UiChatMessage | null = null;
  shareTargetChannelId: number | null = null;
  shareChannels: CollabChannel[] = [];
  dmPeople: { userId: number; name: string; channelId: number }[] = [];
  shareTab: 'channels' | 'people' = 'channels';
  shareSearch = '';
  shareLoadingChannels = false;
  shareSending = false;
  shareError = '';

  // Download menu
  downloadMenuForMsg: UiChatMessage | null = null;

  // Email dialog
  emailDialogOpen = false;
  emailFrom = '';
  emailTo = '';
  emailSubject = '';
  emailBody = '';
  emailChart?: MsgChart;
  emailSending = false;
  emailResult = '';

  showScrollBtn = false;

  private streamSub?: Subscription;
  private shouldScroll = false;
  private activeStreamMsg: UiChatMessage | null = null;

  suggestedPrompts: SuggestedPrompt[] = [
    {
      label: 'How many active employees do we have?',
      prompt: 'How many active employees do we have right now?',
      icon: `<svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`,
    },
    {
      label: 'Show pending leave requests',
      prompt: 'Show me all pending leave requests and who submitted them',
      icon: `<svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`,
    },
    {
      label: 'Headcount by department',
      prompt: 'Give me a breakdown of employee count by department',
      icon: `<svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>`,
    },
    {
      label: 'Who was absent this week?',
      prompt: 'Show me attendance records for this week — who was absent or late?',
      icon: `<svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    },
    {
      label: 'List all departments',
      prompt: 'List all departments in the organisation and their details',
      icon: `<svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-2 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>`,
    },
    {
      label: 'Staff details by employee ID',
      prompt: 'Show me the details for employee ID 1',
      icon: `<svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2"/></svg>`,
    },
  ];

  constructor(
    private chatApi: AiChatApiService,
    private collabService: CollaborationService,
    private cdr: ChangeDetectorRef,
  ) {}

  onChatScroll() {
    const el = this.chatContainer?.nativeElement;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.showScrollBtn = distFromBottom > 160;
  }

  ngOnInit() {
    this.loadSessions();
  }

  ngOnDestroy() {
    this.streamSub?.unsubscribe();
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  // ── Sessions ──────────────────────────────────────────────────────────────

  loadSessions() {
    this.chatApi.listSessions().subscribe({
      next: (s) => (this.sessions = s),
      error: () => {},
    });
  }

  newChat() {
    this.chatApi.createSession().subscribe({
      next: (session) => {
        this.sessions.unshift(session);
        this.activeSessionId = session.id;
        this.messages = [];
        this.showWelcome = false;
        setTimeout(() => this.chatInputRef?.nativeElement?.focus(), 100);
      },
      error: () => {
        this.messages = [{ uid: this.genUid(), sender: 'ai', text: 'Could not connect to OptimaXAI. Please check your login session.', time: this.nowTime(), isoTime: new Date().toISOString(), error: true }];
        this.showWelcome = false;
        this.aiTyping = false;
      },
    });
  }

  selectSession(id: number) {
    if (this.activeSessionId === id) return;
    this.activeSessionId = id;
    this.showWelcome = false;
    this.messages = [];
    this.loadingMessages = true;
    this.activeCalls = [];
    this.sessionToolCalls = [];
    this.chatApi.getMessages(id).subscribe({
      next: (msgs) => {
        this.messages = msgs.map((m) => {
          const content = m.role === 'user' ? this.stripContextBlock(m.content) : m.content;
          const base: UiChatMessage = {
            id: m.id, uid: this.genUid(),
            sender: m.role === 'user' ? 'user' : 'ai' as const,
            text: content, time: this.formatTime(m.createdAt), isoTime: m.createdAt,
          };
          if (m.role === 'assistant') {
            const { charts, cleanText } = this.parseChart(content);
            if (charts.length) { base.charts = charts; base.chart = charts[0]; base.text = cleanText; }
          }
          return base;
        });
        this.loadingMessages = false;
        this.shouldScroll = true;
        setTimeout(() => this.scrollToBottom(), 80);
      },
      error: () => (this.loadingMessages = false),
    });
  }

  deleteSession(id: number, event: MouseEvent) {
    event.stopPropagation();
    this.deletingId = id;
    this.chatApi.deleteSession(id).subscribe({
      next: () => {
        this.sessions = this.sessions.filter((s) => s.id !== id);
        if (this.activeSessionId === id) {
          this.activeSessionId = null;
          this.messages = [];
          this.showWelcome = true;
        }
        this.deletingId = null;
      },
      error: () => (this.deletingId = null),
    });
  }

  startRename(id: number, currentTitle: string, event: MouseEvent) {
    event.stopPropagation();
    this.renamingId = id;
    this.renameValue = currentTitle;
  }

  commitRename(id: number) {
    if (!this.renameValue.trim()) { this.renamingId = null; return; }
    this.chatApi.renameSession(id, this.renameValue.trim()).subscribe({
      next: (s) => {
        const idx = this.sessions.findIndex((x) => x.id === id);
        if (idx !== -1) this.sessions[idx] = s;
        this.renamingId = null;
      },
      error: () => (this.renamingId = null),
    });
  }

  startWithSuggestion(prompt: string) {
    this.chatApi.createSession().subscribe({
      next: (session) => {
        this.sessions.unshift(session);
        this.activeSessionId = session.id;
        this.messages = [];
        this.showWelcome = false;
        setTimeout(() => this.sendMessage(prompt), 60);
      },
      error: () => {
        this.messages = [{ uid: this.genUid(), sender: 'ai', text: 'Could not connect to OptimaXAI. Please check your login session.', time: this.nowTime(), isoTime: new Date().toISOString(), error: true }];
        this.showWelcome = false;
        this.aiTyping = false;
      },
    });
  }

  // ── Messaging ─────────────────────────────────────────────────────────────

  async sendMessage(text: string) {
    if (!text?.trim() || !this.activeSessionId || this.aiTyping) return;
    const sessionId = this.activeSessionId;
    const timeStr = this.nowTime();
    const isoNow = new Date().toISOString();

    this.messages.push({ uid: this.genUid(), sender: 'user', text: text.trim(), time: timeStr, isoTime: isoNow });
    this.newChatMessage = '';
    this.aiTyping = true;
    this.shouldScroll = true;
    this.activeCalls = [];

    // Reset textarea height
    if (this.chatInputRef?.nativeElement) {
      this.chatInputRef.nativeElement.style.height = 'auto';
    }

    const placeholder: UiChatMessage = { uid: this.genUid(), sender: 'ai', text: '', time: timeStr, isoTime: isoNow, loading: true };
    this.messages.push(placeholder);
    this.activeStreamMsg = placeholder;

    // Inject task/productivity context if the query is about performance or task assessment
    let sendText = text.trim();
    if (this.isProductivityOrPerformanceQuery(text)) {
      const ctx = await this.fetchTaskContextForMessage(text);
      if (ctx) sendText = text.trim() + ctx;
    }

    let accumulated = '';
    this.streamSub?.unsubscribe();

    this.streamSub = this.chatApi.streamMessage(sessionId, sendText, this.selectedModel).subscribe({
      next: (event) => {
        if (event.type === 'tool_start') {
          if (!this.activeCalls.find(c => c.name === event.data)) {
            this.activeCalls = [...this.activeCalls, { name: event.data, done: false }];
          }
        } else if (event.type === 'tool_done') {
          this.activeCalls = this.activeCalls.map(c =>
            c.name === event.data ? { ...c, done: true } : c
          );
          this.sessionToolCalls.unshift({ name: event.data, time: this.nowTime() });
        } else if (event.type === 'token') {
          if (this.activeCalls.length > 0) this.activeCalls = [];
          accumulated += event.data;
          placeholder.text = accumulated;
          placeholder.loading = false;
          placeholder.streaming = true;
          this.shouldScroll = true;
        } else if (event.type === 'done') {
          const idx = this.messages.indexOf(placeholder);
          if (idx !== -1) {
            this.messages[idx] = {
              ...placeholder,
              text: accumulated,
              loading: false,
              streaming: false,
            };
            this.messages = [...this.messages];
          } else {
            this.messages = [...this.messages, {
              uid: placeholder.uid,
              sender: 'ai' as const,
              text: accumulated,
              time: placeholder.time,
              isoTime: placeholder.isoTime,
              loading: false,
              streaming: false,
            }];
          }
          this.cdr.detectChanges();
          this.aiTyping = false;
          this.activeStreamMsg = null;
          this.activeCalls = [];
          this.shouldScroll = true;
          this.loadSessions();
          // Re-fetch from backend: the stored message has correct newlines; the SSE
          // stream loses them. This is the same source that makes reload work.
          const uid = placeholder.uid;
          const sid = this.activeSessionId;
          if (sid) {
            this.chatApi.getMessages(sid).subscribe({
              next: (msgs) => {
                const lastAi = [...msgs].reverse().find(m => m.role === 'assistant');
                if (lastAi) {
                  const i2 = this.messages.findIndex(m => m.uid === uid);
                  if (i2 !== -1) {
                    const { charts, cleanText } = this.parseChart(lastAi.content);
                    this.messages[i2] = { ...this.messages[i2], text: cleanText, chart: charts[0] || undefined, charts: charts.length ? charts : undefined };
                    this.messages = [...this.messages];
                    this.cdr.detectChanges();
                    setTimeout(() => this.cdr.detectChanges(), 0);
                  }
                }
              },
            });
          }
        }
      },
      error: (err: unknown) => {
        const detail = err instanceof Error ? err.message : String(err);
        console.error('[OptimaXAI stream error]', detail);
        const idx = this.messages.indexOf(placeholder);
        if (idx !== -1) {
          this.messages[idx] = { ...placeholder, text: `Something went wrong: ${detail}`, loading: false, streaming: false, error: true };
          this.messages = [...this.messages];
        }
        this.aiTyping = false;
        this.activeStreamMsg = null;
        this.activeCalls = [];
      },
      complete: () => {
        const idx = this.messages.indexOf(placeholder);
        if (idx !== -1 && placeholder.streaming) {
          this.messages[idx] = {
            ...placeholder,
            loading: false,
            streaming: false,
          };
          this.messages = [...this.messages];
          this.cdr.detectChanges();
        }
        this.aiTyping = false;
        this.activeStreamMsg = null;
        this.activeCalls = [];
      },
    });
  }

  sendWelcomeMessage() {
    if (!this.newChatMessage.trim()) return;
    const text = this.newChatMessage;
    this.chatApi.createSession().subscribe({
      next: (session) => {
        this.sessions.unshift(session);
        this.activeSessionId = session.id;
        this.messages = [];
        this.showWelcome = false;
        this.sendMessage(text);
      },
      error: () => {
        this.messages = [{ uid: this.genUid(), sender: 'ai', text: 'Could not connect to OptimaXAI. Please check your login session.', time: this.nowTime(), isoTime: new Date().toISOString(), error: true }];
        this.showWelcome = false;
        this.aiTyping = false;
      },
    });
  }

  // ── Chart parsing ─────────────────────────────────────────────────────────

  private parseChart(text: string): { chart: MsgChart | null; charts: MsgChart[]; cleanText: string } {
    const charts: MsgChart[] = [];
    let cleanText = text;

    // Strip all ```json ... ``` fences that contain chartType
    cleanText = cleanText.replace(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/gi, (match, inner) => {
      try {
        const json = JSON.parse(inner.trim());
        if (json.chartType) { charts.push(this.buildChart(json)); return ''; }
      } catch {}
      return match;
    });

    // Find all remaining bare JSON blocks containing "chartType"
    let pos = 0;
    const segments: { start: number; end: number }[] = [];
    while (pos < cleanText.length) {
      const start = cleanText.indexOf('{', pos);
      if (start === -1) break;
      let depth = 0, end = -1;
      for (let i = start; i < cleanText.length; i++) {
        if (cleanText[i] === '{') depth++;
        else if (cleanText[i] === '}') { depth--; if (!depth) { end = i; break; } }
      }
      if (end === -1) break;
      try {
        const json = JSON.parse(cleanText.slice(start, end + 1));
        if (json.chartType) { charts.push(this.buildChart(json)); segments.push({ start, end }); }
      } catch {}
      pos = end + 1;
    }
    // Remove matched segments back-to-front so indices stay valid
    for (let i = segments.length - 1; i >= 0; i--) {
      cleanText = (cleanText.slice(0, segments[i].start) + cleanText.slice(segments[i].end + 1));
    }
    cleanText = cleanText.trim();

    return { chart: charts[0] || null, charts, cleanText };
  }

  private buildChart(json: any): MsgChart {
    const type = String(json.chartType || 'pie').toLowerCase();
    const title = json.title || '';
    const rawData: Record<string, number> = json.data || {};
    const COLORS = ['#2e6276','#059669','#3b82f6','#ea580c','#9333ea','#d97706','#6366f1','#ec4899','#14b8a6'];
    const labels = Object.keys(rawData);
    const values = labels.map(k => Number(rawData[k]) || 0);
    const titleOpt = title ? { text: title, align: 'center' as any, style: { fontSize: '13px', fontFamily: 'DM Sans, sans-serif', color: '#2e4a5a', fontWeight: '600' } } : undefined;
    const isBar = type === 'bar' || type === 'column' || type === 'line';
    if (isBar) {
      return {
        isBar: true,
        series: [{ name: title || 'Value', data: values }],
        chart: { type: type === 'line' ? 'line' : 'bar', height: 280, toolbar: { show: false }, fontFamily: 'DM Sans, sans-serif' },
        xaxis: { categories: labels, labels: { style: { fontSize: '11px' } } },
        title: titleOpt,
        dataLabels: { enabled: false },
        colors: COLORS,
      };
    }
    return {
      isBar: false,
      series: values,
      chart: { type: 'donut', height: 300, toolbar: { show: false }, fontFamily: 'DM Sans, sans-serif' },
      labels,
      title: titleOpt,
      legend: { position: 'bottom', fontSize: '11px', fontFamily: 'DM Sans, sans-serif' },
      dataLabels: { enabled: true, formatter: (val: number) => `${Number(val).toFixed(1)}%` },
      colors: COLORS,
      plotOptions: { pie: { donut: { size: '60%', labels: { show: true, total: { show: true, label: 'Total', fontSize: '12px' } } } } },
    };
  }

  private buildEmailChartHtml(c: MsgChart): string {
    const COLORS = c.colors || ['#2e6276','#059669','#3b82f6','#ea580c','#9333ea','#d97706','#6366f1','#ec4899','#14b8a6'];
    const title: string = c.title?.text || '';
    let labels: string[] = [];
    let values: number[] = [];
    if (c.isBar) {
      labels = c.xaxis?.categories || [];
      values = (Array.isArray(c.series) && c.series[0]?.data) ? c.series[0].data : [];
    } else {
      labels = c.labels || [];
      values = Array.isArray(c.series) ? c.series : [];
    }
    const total = values.reduce((a, b) => a + b, 0) || 1;
    const max = Math.max(...values) || 1;

    // bgcolor attribute is used alongside inline style to survive Gmail dark-mode
    const titleRow = title
      ? `<tr><td colspan="3" align="center" style="font-family:Arial,sans-serif;font-size:14px;font-weight:700;color:#2e4a5a;padding:14px 16px 10px;letter-spacing:0.01em;">${title}</td></tr>`
      : '';

    if (!c.isBar) {
      // ── Pie / donut ── full-width stacked colour bar (560 px) + legend
      const TOTAL_PX = 560;
      const segCells = labels.map((lbl, i) => {
        const px = Math.round(((values[i] || 0) / total) * TOTAL_PX);
        if (px === 0) return '';
        const color = COLORS[i % COLORS.length];
        return `<td width="${px}" height="28" bgcolor="${color}" style="background:${color};font-size:0;line-height:0;" title="${lbl}">&nbsp;</td>`;
      }).join('');
      const segBar = `<tr><td colspan="3" style="padding:0 16px 12px;">
        <table cellpadding="0" cellspacing="0" width="560" style="border-collapse:collapse;border-radius:4px;overflow:hidden;"><tr>${segCells}</tr></table>
      </td></tr>`;

      const legendRows = labels.map((lbl, i) => {
        const val = values[i] || 0;
        const pct = ((val / total) * 100).toFixed(1);
        const color = COLORS[i % COLORS.length];
        return `<tr>
          <td width="20" style="padding:5px 8px 5px 16px;vertical-align:middle;">
            <table cellpadding="0" cellspacing="0"><tr><td width="13" height="13" bgcolor="${color}" style="background:${color};font-size:0;border-radius:3px;">&nbsp;</td></tr></table>
          </td>
          <td style="padding:5px 12px;font-family:Arial,sans-serif;font-size:12px;color:#1a2733;vertical-align:middle;">${lbl}</td>
          <td align="right" style="padding:5px 16px 5px 0;font-family:Arial,sans-serif;font-size:12px;font-weight:700;color:#1a2733;white-space:nowrap;vertical-align:middle;">${val.toLocaleString()} <span style="font-weight:400;color:#6b7280;">(${pct}%)</span></td>
        </tr>`;
      }).join('');

      return `<table cellpadding="0" cellspacing="0" width="592" bgcolor="#f4f8fa" style="background:#f4f8fa;border:1px solid #d0dde5;border-radius:6px;border-collapse:separate;margin:0 0 20px;font-family:Arial,sans-serif;">
        ${titleRow}${segBar}${legendRows}
        <tr><td height="14" colspan="3">&nbsp;</td></tr>
      </table>`;
    }

    // ── Bar chart ── horizontal coloured bars (pixel-width, bgcolor for email clients)
    const BAR_PX = 300;
    const barRows = labels.map((lbl, i) => {
      const val = values[i] || 0;
      const fillPx = Math.max(2, Math.round((val / max) * BAR_PX));
      const remPx = BAR_PX - fillPx;
      const color = COLORS[i % COLORS.length];
      const barTable = `<table cellpadding="0" cellspacing="0" width="${BAR_PX}" style="border-collapse:collapse;"><tr>
        <td width="${fillPx}" height="18" bgcolor="${color}" style="background:${color};font-size:0;line-height:0;border-radius:3px 0 0 3px;">&nbsp;</td>
        ${remPx > 0 ? `<td width="${remPx}" height="18" bgcolor="#dce8ef" style="background:#dce8ef;font-size:0;line-height:0;border-radius:0 3px 3px 0;">&nbsp;</td>` : ''}
      </tr></table>`;
      return `<tr>
        <td width="140" style="padding:6px 10px 6px 16px;font-family:Arial,sans-serif;font-size:12px;color:#1a2733;white-space:nowrap;vertical-align:middle;">${lbl}</td>
        <td width="${BAR_PX}" style="padding:6px 10px;vertical-align:middle;">${barTable}</td>
        <td align="right" style="padding:6px 16px 6px 0;font-family:Arial,sans-serif;font-size:12px;font-weight:700;color:${color};white-space:nowrap;vertical-align:middle;">${val.toLocaleString()}</td>
      </tr>`;
    }).join('');

    return `<table cellpadding="0" cellspacing="0" width="592" bgcolor="#f4f8fa" style="background:#f4f8fa;border:1px solid #d0dde5;border-radius:6px;border-collapse:separate;margin:0 0 20px;font-family:Arial,sans-serif;">
      ${titleRow}${barRows}
      <tr><td height="14" colspan="3">&nbsp;</td></tr>
    </table>`;
  }

  // ── UI helpers ────────────────────────────────────────────────────────────

  handleEnterWelcome(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    this.sendWelcomeMessage();
  }

  handleEnterChat(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    this.sendMessage(this.newChatMessage);
  }

  autoResize(event: Event) {
    const el = event.target as HTMLTextAreaElement;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }

  copyText(text: string, msg?: UiChatMessage) {
    navigator.clipboard.writeText(text).then(() => {
      if (msg) {
        this.copiedMsgRef = msg;
        setTimeout(() => { this.copiedMsgRef = null; }, 2000);
      }
    }).catch(() => {});
  }

  async downloadAs(msg: UiChatMessage, format: 'pdf' | 'png') {
    this.downloadMenuForMsg = null;
    const title = this.activeSession?.title || 'OptimaXAI';
    const filename = title.replace(/[^a-z0-9]/gi, '_') + '_response';

    if (format === 'pdf') {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 40;

      doc.setFontSize(16);
      doc.setTextColor(26, 39, 51);
      doc.text('OptimaXAI', margin, 50);

      doc.setFontSize(10);
      doc.setTextColor(160, 176, 188);
      doc.text(title, margin, 66);
      doc.text(msg.time, pageW - margin - 60, 66);

      doc.setDrawColor(226, 232, 237);
      doc.line(margin, 74, pageW - margin, 74);

      doc.setFontSize(11);
      doc.setTextColor(46, 74, 90);
      const plain = this.stripMarkdown(msg.text);
      const lines = doc.splitTextToSize(plain, pageW - margin * 2);
      doc.text(lines, margin, 90);

      doc.save(`${filename}.pdf`);
    } else {
      const el = document.querySelector(`[data-msguid="${msg.uid}"]`) as HTMLElement;
      if (!el) return;
      const h2c = (await import('html2canvas')).default;
      const canvas = await h2c(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}.png`;
      a.click();
    }
  }

  private stripMarkdown(text: string): string {
    return text
      .replace(/#{1,6}\s+/g, '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/`{1,3}[\s\S]*?`{1,3}/g, (m) => m.replace(/`/g, ''))
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^[>-]\s+/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // ── Share modal ───────────────────────────────────────────────────────────

  get filteredShareChannels(): CollabChannel[] {
    const q = this.shareSearch.trim().toLowerCase();
    if (!q) return this.shareChannels;
    return this.shareChannels.filter(ch => ch.name.toLowerCase().includes(q));
  }

  get filteredDmPeople(): { userId: number; name: string; channelId: number }[] {
    const q = this.shareSearch.trim().toLowerCase();
    if (!q) return this.dmPeople;
    return this.dmPeople.filter(p => p.name.toLowerCase().includes(q));
  }

  openShareModal(msg: UiChatMessage) {
    this.shareModalMsg = msg;
    this.shareTargetChannelId = null;
    this.shareTab = 'channels';
    this.shareSearch = '';
    this.shareError = '';
    this.shareModalOpen = true;
    if (!this.shareChannels.length && !this.dmPeople.length) this.loadShareChannels();
  }

  private loadShareChannels() {
    this.shareLoadingChannels = true;
    const myId = parseInt(sessionStorage.getItem('userid') || sessionStorage.getItem('userId') || '0', 10);
    this.collabService.getHomeChannels().subscribe({
      next: (res) => {
        const all = res.channels || [];
        const dmPat = /^dm-(\d+)-(\d+)$/;
        this.shareChannels = all.filter(ch => !dmPat.test(ch.name));
        const dmChs = all.filter(ch => dmPat.test(ch.name));

        const idMap = new Map<number, number>();
        for (const ch of dmChs) {
          const m = ch.name.match(dmPat)!;
          const a = parseInt(m[1], 10), b = parseInt(m[2], 10);
          const resolvedId = Number(ch.channelId ?? ch.id ?? 0);
          if (resolvedId) idMap.set(a === myId ? b : a, resolvedId);
        }

        if (idMap.size > 0) {
          this.collabService.getAllUserPrimaryInformation().subscribe({
            next: (allUsers) => {
              // exclude suspended/closed accounts; include active and blank-state users
              const activeUsers = allUsers.filter(u => {
                const state = ((u.accountState || (u as any).user?.accountState || '') as string).toLowerCase();
                return state !== 'suspended' && state !== 'closed' && state !== 'deactivated' && state !== 'inactive';
              });
              const activeById = new Map<number, typeof allUsers[0]>();
              for (const u of activeUsers) {
                const uid2 = Number(u.userId ?? (u as any).id ?? 0);
                if (uid2 > 0) activeById.set(uid2, u);
              }
              this.dmPeople = Array.from(idMap.entries()).reduce<{ userId: number; name: string; channelId: number }[]>((acc, [uid, chId]) => {
                const u = activeById.get(Number(uid));
                if (!u) return acc; // not active — exclude
                const name = u.fullname || u.username || u.email || '';
                acc.push({ userId: uid, name: name || `User ${uid}`, channelId: chId });
                return acc;
              }, []);
            },
            error: () => {
              // fallback: show all DM partners without filtering
              this.collabService.getUsersInfo(Array.from(idMap.keys())).subscribe({
                next: (users) => {
                  this.dmPeople = Array.from(idMap.entries()).map(([uid, chId]) => {
                    const u = users.find(x => Number((x as any).userId ?? (x as any).id ?? 0) === Number(uid));
                    const name = (u as any)?.fullname || (u as any)?.username || (u as any)?.email || '';
                    return { userId: uid, name: name || `User ${uid}`, channelId: chId };
                  });
                },
                error: () => {
                  this.dmPeople = Array.from(idMap.entries()).map(([uid, chId]) => ({
                    userId: uid, name: `User ${uid}`, channelId: chId,
                  }));
                },
              });
            },
          });
        }
        this.shareLoadingChannels = false;
      },
      error: () => { this.shareLoadingChannels = false; },
    });
  }

  executeShare() {
    if (!this.shareTargetChannelId || !this.shareModalMsg || this.shareSending) return;
    this.shareSending = true;
    this.shareError = '';
    const userId = parseInt(
      sessionStorage.getItem('userid') || sessionStorage.getItem('userId') || '0', 10
    );
    const sessionTitle = this.activeSession?.title || 'OptimaXAI';
    const module = this.getSessionModule(sessionTitle);
    const content =
      `**OptimaXAI Insight · ${module}**\n` +
      `*${sessionTitle}*\n\n` +
      `${this.shareModalMsg.text}\n\n` +
      `— Shared from OptimaXAI`;
    this.collabService.sendMessage({
      channelId: this.shareTargetChannelId!,
      senderUserId: userId,
      content,
      messageType: 'TEXT',
    }).subscribe({
      next: () => { this.shareSending = false; this.shareModalOpen = false; },
      error: () => { this.shareSending = false; this.shareError = 'Failed to send. Please try again.'; },
    });
  }

  // ── Email dialog ──────────────────────────────────────────────────────────

  openEmailDialog(msg: UiChatMessage) {
    this.emailFrom = sessionStorage.getItem('email') || sessionStorage.getItem('username') || '';
    this.emailTo = '';
    this.emailSubject = `OptimaXAI Report — ${this.activeSession?.title || 'Chat'}`;
    this.emailBody = msg.text;
    this.emailChart = msg.chart;
    this.emailSending = false;
    this.emailResult = '';
    this.emailDialogOpen = true;
  }

  sendEmail() {
    const to = this.emailTo.trim();
    if (!to || this.emailSending) return;
    this.emailSending = true;
    this.emailResult = '';
    const chartHtml = this.emailChart ? this.buildEmailChartHtml(this.emailChart) : '';
    this.chatApi.sendNotificationEmail(to, this.emailSubject, this.emailBody, chartHtml).subscribe({
      next: () => {
        this.emailSending = false;
        this.emailResult = 'sent';
        setTimeout(() => { this.emailDialogOpen = false; this.emailResult = ''; }, 1500);
      },
      error: (err: any) => {
        this.emailSending = false;
        this.emailResult = 'error';
        console.error('[sendEmail]', err);
      },
    });
  }

  downloadConversation() {
    const title = this.activeSession?.title || 'chat';
    const lines = this.messages.map(
      (m) => `[${m.sender === 'user' ? 'You' : 'OptimaXAI'} · ${m.time}]\n${m.text}`
    );
    const blob = new Blob([lines.join('\n\n---\n\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]/gi, '_')}_chat.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  get activeSession(): AiSession | undefined {
    return this.sessions.find((s) => s.id === this.activeSessionId);
  }

  get groupedSessions(): { label: string; color: string; sessions: AiSession[] }[] {
    const buckets: { label: string; color: string; id: string; sessions: AiSession[] }[] = [
      { id: 'HR',         label: 'HR & People',  color: '#059669', sessions: [] },
      { id: 'POS',        label: 'POS',          color: '#ea580c', sessions: [] },
      { id: 'Sales',      label: 'Sales',        color: '#3b82f6', sessions: [] },
      { id: 'Expense',    label: 'Expense',      color: '#9333ea', sessions: [] },
      { id: 'Accounting', label: 'Accounting',   color: '#d97706', sessions: [] },
      { id: 'AI',         label: 'General',      color: '#2e6276', sessions: [] },
    ];

    for (const s of this.sessions) {
      const mod = this.getSessionModule(s.title);
      const bucket = buckets.find(b => b.id === mod) ?? buckets[buckets.length - 1];
      bucket.sessions.push(s);
    }

    return buckets.filter(g => g.sessions.length > 0);
  }

  formatSessionDate(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 86_400_000) return 'Today';
    if (diff < 172_800_000) return 'Yesterday';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  trackById(_: number, item: UiChatMessage) { return item.uid; }
  trackBySessionId(_: number, item: AiSession) { return item.id; }

  timeAgo(isoString?: string): string {
    if (!isoString) return '';
    try {
      const diff = Date.now() - new Date(isoString).getTime();
      if (diff < 0) return 'just now';
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return 'just now';
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      const days = Math.floor(hrs / 24);
      if (days < 7) return `${days}d ago`;
      return new Date(isoString).toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch { return ''; }
  }

  getSessionIcon(title: string): string {
    const t = title.toLowerCase();
    if (/leave|time.?off|absence|vacation/i.test(t))
      return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`;
    if (/onboard|new.?hire|recruit/i.test(t))
      return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"/></svg>`;
    if (/staff|list|employee|headcount|department|hr|attend|profile/i.test(t))
      return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`;
    if (/pos|order|transaction|cart|counter/i.test(t))
      return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"/></svg>`;
    if (/sales|revenue|quotat|pipeline|b2b/i.test(t))
      return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>`;
    if (/expense|spending|claim|cost|receipt/i.test(t))
      return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z"/></svg>`;
    if (/account|journal|bank|ledger|reconcil|financ/i.test(t))
      return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
    return `<svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>`;
  }

  getSessionModule(title: string): string {
    const t = title.toLowerCase();
    if (/leave|time.?off|absence|onboard|recruit|employee|staff|hr|headcount|department|attend|profile/i.test(t)) return 'HR';
    if (/pos|order|transaction|cart|counter/i.test(t)) return 'POS';
    if (/sales|revenue|quotat|pipeline|b2b/i.test(t)) return 'Sales';
    if (/expense|spending|claim|cost|receipt/i.test(t)) return 'Expense';
    if (/account|journal|bank|ledger|reconcil|financ/i.test(t)) return 'Accounting';
    return 'AI';
  }

  getSessionMeta(session: { title: string; updatedAt?: string; createdAt?: string }): string {
    const module = this.getSessionModule(session.title);
    const time = this.timeAgo(session.updatedAt || session.createdAt);
    return `${module} · ${time || 'Now'}`;
  }

  resolveChannelId(ch: { id?: number; channelId?: number }): number {
    return Number(ch.channelId ?? ch.id ?? 0);
  }

  getModuleBadge(title: string): { bg: string; fg: string; border: string; text: string } {
    const m = this.getSessionModule(title);
    const map: Record<string, { bg: string; fg: string; border: string; text: string }> = {
      HR:         { bg: '#ecfdf5', fg: '#059669', border: '#bbf7d0', text: 'HR' },
      POS:        { bg: '#fff7ed', fg: '#ea580c', border: '#fed7aa', text: 'POS' },
      Sales:      { bg: '#eff6ff', fg: '#3b82f6', border: '#bfdbfe', text: 'SL' },
      Expense:    { bg: '#fdf4ff', fg: '#9333ea', border: '#e9d5ff', text: 'EX' },
      Accounting: { bg: '#fefce8', fg: '#d97706', border: '#fde68a', text: 'AC' },
      AI:         { bg: '#eaf2f6', fg: '#2e6276', border: '#c3dbe5', text: 'AI' },
    };
    return map[m] ?? map['AI'];
  }

  toolLabel(name: string): string {
    const labels: Record<string, string> = {
      get_employees: 'Fetching employees',
      get_departments: 'Fetching departments',
      get_leave_requests: 'Fetching leave requests',
      get_job_types: 'Fetching job types',
      get_levels: 'Fetching levels',
      get_genders: 'Fetching genders',
      get_employee_detail: 'Fetching employee details',
      get_attendance_summary: 'Fetching attendance',
      count_employees_by_department: 'Counting by department',
      get_pos_orders: 'Fetching POS orders',
      get_pos_customers: 'Fetching POS customers',
      get_sales_report: 'Fetching sales report',
      get_sales_quotations: 'Fetching quotations',
      get_expenses: 'Fetching expenses',
      get_expense_summary: 'Fetching expense summary',
      get_accounts: 'Fetching accounts',
      get_journal_entries: 'Fetching journal entries',
      get_bank_transactions: 'Fetching bank transactions',
    };
    return labels[name] || name.replace(/_/g, ' ');
  }

  get currentUser() {
    const name = sessionStorage.getItem('fullname') || sessionStorage.getItem('username') || 'User';
    const initials = name.split(' ').map((w: string) => w[0] || '').join('').toUpperCase().slice(0, 2) || 'U';
    return { name, initials };
  }

  get tenantId(): string {
    return sessionStorage.getItem('tenantId') || 'optimax';
  }

  private genUid(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  scrollToBottom() {
    try {
      if (this.chatContainer) {
        this.chatContainer.nativeElement.scrollTop =
          this.chatContainer.nativeElement.scrollHeight;
      }
    } catch {}
  }

  private nowTime(): string {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  private stripContextBlock(text: string): string {
    return text.replace(/\n\n\[(?:HR WORK PRODUCTIVITY TASK DATA|TASK DATA CONTEXT)[^\]]*\][\s\S]*?\[END TASK DATA CONTEXT\]\n?/g, '').trim();
  }

  private isProductivityOrPerformanceQuery(text: string): boolean {
    const lower = text.toLowerCase();
    const directKeywords = /\b(productivity|performance|assess|deliverable|deliveries|appraisal|work.?plan|task.?log|monthly.?task|15.task|benchmark|scored|rating|review.?cycle|overtime)\b/.test(lower);
    const recentAiContext = this.messages.slice(-6).some(m =>
      m.sender === 'ai' &&
      /\b(task|deliverable|monthly task|15.task|benchmark|productivity|performance|appraisal)\b/i.test(m.text)
    );
    return directKeywords || recentAiContext;
  }

  private async fetchTaskContextForMessage(text: string): Promise<string> {
    try {
      const result = await firstValueFrom(this.chatApi.getHrWorkTasks(1, 300));
      const tasks: any[] = result?.content ?? result?.data ?? (Array.isArray(result) ? result : []);
      if (!tasks.length) return '';

      const monthNames = ['january','february','march','april','may','june','july','august','september','october','november','december'];
      const lower = text.toLowerCase();
      const monthMatch = monthNames.find(m => lower.includes(m));
      const yearMatch = lower.match(/\b(202\d)\b/);
      const year = yearMatch ? parseInt(yearMatch[1]) : new Date().getFullYear();

      let filtered = tasks;
      if (monthMatch) {
        const monthIdx = monthNames.indexOf(monthMatch);
        filtered = tasks.filter((t: any) => {
          const d = new Date(t.createdAt || t.dueDate || t.startDate || '');
          return !isNaN(d.getTime()) && d.getMonth() === monthIdx && d.getFullYear() === year;
        });
      }

      const rows = filtered.map((t: any) => {
        const assignee = t.assigneeEmployee
          ? `${t.assigneeEmployee.firstName || ''} ${t.assigneeEmployee.lastName || ''}`.trim()
          : '-';
        const supervisor = t.supervisorEmployee
          ? `${t.supervisorEmployee.firstName || ''} ${t.supervisorEmployee.lastName || ''}`.trim()
          : '-';
        const daysAlloc = (t.startDate && t.dueDate)
          ? Math.ceil((new Date(t.dueDate).getTime() - new Date(t.startDate).getTime()) / 86400000)
          : '-';
        const followUpDecisions = t.followUps?.length
          ? t.followUps.map((f: any) => f.decision || 'noted').join(', ')
          : 'None';
        return `| ${assignee} | ${t.title} | ${t.priority || 'MEDIUM'} | ${t.status || '-'} | ${t.weight ?? 1} | ${daysAlloc} days | ${t.startDate || '-'} | ${t.dueDate || '-'} | ${t.progress ?? 0}% | ${supervisor} | ${followUpDecisions} |`;
      });

      const monthLabel = monthMatch ? `${monthMatch.charAt(0).toUpperCase() + monthMatch.slice(1)} ${year}` : 'All periods';
      return `\n\n[HR WORK PRODUCTIVITY TASK DATA — ${monthLabel} — ${filtered.length} task(s) from Personnel module. Use ONLY this data. Do not list employees again. Assess: priority/severity weighting, weight score, % progress, on-time delivery vs dueDate, supervisor follow-up decisions, and minimum 15 tasks/month benchmark.]\n` +
        `| Assignee | Title | Priority | Status | Weight | Alloc. Time | Start | Due | Progress | Supervisor | Follow-up Decisions |\n` +
        `|---|---|---|---|---|---|---|---|---|---|---|\n` +
        rows.join('\n') +
        `\n[END TASK DATA CONTEXT]\n`;
    } catch {
      return '';
    }
  }

  private formatTime(isoString: string): string {
    if (!isoString) return '';
    try {
      return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch { return ''; }
  }
}
