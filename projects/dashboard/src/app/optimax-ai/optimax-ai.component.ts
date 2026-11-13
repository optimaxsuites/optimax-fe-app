import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
} from '@angular/core';
import { AiChatApiService, AiSession } from '../ui/services/ai-chat-api.service';
import { CollaborationService, CollabChannel } from '../ui/services/collaboration.service';
import { Subscription } from 'rxjs';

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

  constructor(private chatApi: AiChatApiService, private collabService: CollaborationService) {}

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
    this.chatApi.getMessages(id).subscribe({
      next: (msgs) => {
        this.messages = msgs.map((m) => ({
          id: m.id,
          uid: this.genUid(),
          sender: m.role === 'user' ? 'user' : 'ai' as const,
          text: m.content,
          time: this.formatTime(m.createdAt),
          isoTime: m.createdAt,
        }));
        this.loadingMessages = false;
        this.shouldScroll = true;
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

  sendMessage(text: string) {
    if (!text?.trim() || !this.activeSessionId || this.aiTyping) return;
    const sessionId = this.activeSessionId;
    const timeStr = this.nowTime();
    const isoNow = new Date().toISOString();

    this.messages.push({ uid: this.genUid(), sender: 'user', text: text.trim(), time: timeStr, isoTime: isoNow });
    this.newChatMessage = '';
    this.aiTyping = true;
    this.shouldScroll = true;

    // Reset textarea height
    if (this.chatInputRef?.nativeElement) {
      this.chatInputRef.nativeElement.style.height = 'auto';
    }

    const placeholder: UiChatMessage = { uid: this.genUid(), sender: 'ai', text: '', time: timeStr, isoTime: isoNow, loading: true };
    this.messages.push(placeholder);
    this.activeStreamMsg = placeholder;

    let accumulated = '';
    this.streamSub?.unsubscribe();

    this.streamSub = this.chatApi.streamMessage(sessionId, text.trim()).subscribe({
      next: (event) => {
        if (event.type === 'token') {
          accumulated += event.data;
          placeholder.text = accumulated;
          placeholder.loading = false;
          placeholder.streaming = true;
          this.shouldScroll = true;
        } else if (event.type === 'done') {
          placeholder.text = event.data || accumulated;
          placeholder.loading = false;
          placeholder.streaming = false;
          this.aiTyping = false;
          this.activeStreamMsg = null;
          this.shouldScroll = true;
          this.loadSessions();
        }
      },
      error: (err: unknown) => {
        const detail = err instanceof Error ? err.message : String(err);
        console.error('[OptimaXAI stream error]', detail);
        placeholder.text = `Something went wrong: ${detail}`;
        placeholder.loading = false;
        placeholder.streaming = false;
        placeholder.error = true;
        this.aiTyping = false;
        this.activeStreamMsg = null;
      },
      complete: () => {
        placeholder.loading = false;
        placeholder.streaming = false;
        this.aiTyping = false;
        this.activeStreamMsg = null;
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
    const myId = parseInt(sessionStorage.getItem('userid') || '0', 10);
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
          idMap.set(a === myId ? b : a, ch.id);
        }

        if (idMap.size > 0) {
          this.collabService.getUsersInfo(Array.from(idMap.keys())).subscribe({
            next: (users) => {
              this.dmPeople = Array.from(idMap.entries()).map(([uid, chId]) => {
                const u = users.find(x => x.userId === uid);
                return { userId: uid, name: u?.fullname || u?.username || `User ${uid}`, channelId: chId };
              });
            },
            error: () => {
              this.dmPeople = Array.from(idMap.entries()).map(([uid, chId]) => ({
                userId: uid, name: `User ${uid}`, channelId: chId,
              }));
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
    const userId = parseInt(sessionStorage.getItem('userid') || '0', 10);
    const sessionTitle = this.activeSession?.title || 'OptimaXAI';
    const content = `**[${sessionTitle}]** ${this.shareModalMsg.text}`;
    this.collabService.sendMessage({
      channelId: this.shareTargetChannelId,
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
    this.emailDialogOpen = true;
  }

  sendEmail() {
    const to = encodeURIComponent(this.emailTo);
    const subject = encodeURIComponent(this.emailSubject);
    const body = encodeURIComponent(this.emailBody);
    window.open(`mailto:${to}?subject=${subject}&body=${body}`);
    this.emailDialogOpen = false;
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

  get groupedSessions(): { label: string; sessions: AiSession[] }[] {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterday = today - 86_400_000;
    const last7 = today - 7 * 86_400_000;
    const last30 = today - 30 * 86_400_000;

    const buckets: { label: string; sessions: AiSession[] }[] = [
      { label: 'Today', sessions: [] },
      { label: 'Yesterday', sessions: [] },
      { label: 'Last 7 days', sessions: [] },
      { label: 'Last 30 days', sessions: [] },
      { label: 'Earlier', sessions: [] },
    ];

    for (const s of this.sessions) {
      const raw = s.updatedAt || s.createdAt;
      const d = raw ? new Date(raw) : new Date(0);
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      if (day === today) buckets[0].sessions.push(s);
      else if (day === yesterday) buckets[1].sessions.push(s);
      else if (day >= last7) buckets[2].sessions.push(s);
      else if (day >= last30) buckets[3].sessions.push(s);
      else buckets[4].sessions.push(s);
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

  private genUid(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  private scrollToBottom() {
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

  private formatTime(isoString: string): string {
    if (!isoString) return '';
    try {
      return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch { return ''; }
  }
}
