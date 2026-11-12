import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
  ChangeDetectorRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AiChatApiService, AiSession } from '../ui/services/ai-chat-api.service';
import { Subscription } from 'rxjs';

export interface UiChatMessage {
  id?: number;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  loading?: boolean;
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

  sessions: AiSession[] = [];
  activeSessionId: number | null = null;
  messages: UiChatMessage[] = [];
  newChatMessage = '';
  aiTyping = false;
  showWelcome = true;
  loadingMessages = false;
  deletingId: number | null = null;

  private streamSub?: Subscription;
  private scrollPending = false;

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
      label: 'Staff headcount by department',
      prompt: 'Give me a breakdown of employee count by department',
      icon: `<svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>`,
    },
    {
      label: "Who was absent this week?",
      prompt: "Show me attendance records for this week — who was absent or late?",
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
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.loadSessions();
  }

  ngOnDestroy() {
    this.streamSub?.unsubscribe();
  }

  ngAfterViewChecked() {
    if (this.scrollPending) {
      this.scrollToBottom();
      this.scrollPending = false;
    }
  }

  // ── Session management ────────────────────────────────────────────────────

  loadSessions() {
    this.chatApi.listSessions().subscribe({
      next: (s) => {
        this.sessions = s;
        this.cdr.markForCheck();
      },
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
        this.cdr.markForCheck();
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
          sender: m.role === 'user' ? 'user' : 'ai',
          text: m.content,
          time: this.formatTime(m.createdAt),
        }));
        this.loadingMessages = false;
        this.scrollPending = true;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loadingMessages = false;
        this.cdr.markForCheck();
      },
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
        this.cdr.markForCheck();
      },
      error: () => {
        this.deletingId = null;
        this.cdr.markForCheck();
      },
    });
  }

  startWithSuggestion(prompt: string) {
    this.chatApi.createSession().subscribe({
      next: (session) => {
        this.sessions.unshift(session);
        this.activeSessionId = session.id;
        this.messages = [];
        this.showWelcome = false;
        this.cdr.markForCheck();
        setTimeout(() => this.sendMessage(prompt), 60);
      },
    });
  }

  // ── Messaging ─────────────────────────────────────────────────────────────

  sendMessage(text: string) {
    if (!text?.trim() || !this.activeSessionId || this.aiTyping) return;
    const sessionId = this.activeSessionId;
    const timeStr = this.nowTime();

    this.messages.push({ sender: 'user', text: text.trim(), time: timeStr });
    this.newChatMessage = '';
    this.aiTyping = true;
    this.scrollPending = true;

    const placeholder: UiChatMessage = {
      sender: 'ai',
      text: '',
      time: timeStr,
      loading: true,
    };
    this.messages.push(placeholder);
    this.cdr.markForCheck();

    let accumulated = '';
    this.streamSub?.unsubscribe();

    this.streamSub = this.chatApi.streamMessage(sessionId, text.trim()).subscribe({
      next: (event) => {
        if (event.type === 'token') {
          accumulated += event.data;
          placeholder.text = accumulated;
          placeholder.loading = false;
          this.scrollPending = true;
          this.cdr.markForCheck();
        } else if (event.type === 'done') {
          placeholder.text = event.data || accumulated;
          placeholder.loading = false;
          this.aiTyping = false;
          this.scrollPending = true;
          // refresh session list so title updates
          this.loadSessions();
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        placeholder.text = 'Something went wrong. Please try again.';
        placeholder.loading = false;
        placeholder.error = true;
        this.aiTyping = false;
        this.cdr.markForCheck();
      },
      complete: () => {
        placeholder.loading = false;
        this.aiTyping = false;
        this.cdr.markForCheck();
      },
    });
  }

  // ── UI helpers ────────────────────────────────────────────────────────────

  handleEnterWelcome(event: KeyboardEvent) {
    if (event.shiftKey) return;
    event.preventDefault();
    this.chatApi.createSession().subscribe({
      next: (session) => {
        this.sessions.unshift(session);
        this.activeSessionId = session.id;
        this.messages = [];
        this.showWelcome = false;
        this.cdr.markForCheck();
        this.sendMessage(this.newChatMessage);
      },
    });
  }

  handleEnterChat(event: KeyboardEvent) {
    if (event.shiftKey) return;
    event.preventDefault();
    this.sendMessage(this.newChatMessage);
  }

  autoResize(event: Event) {
    const el = event.target as HTMLTextAreaElement;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }

  copyText(text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
  }

  downloadText(text: string, sessionTitle: string) {
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sessionTitle.replace(/[^a-z0-9]/gi, '_')}_chat.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  downloadConversation() {
    const title = this.activeSession?.title || 'chat';
    const lines = this.messages.map(
      (m) => `[${m.sender === 'user' ? 'You' : 'OptimaXAI'} ${m.time}]\n${m.text}`
    );
    this.downloadText(lines.join('\n\n---\n\n'), title);
  }

  get activeSession(): AiSession | undefined {
    return this.sessions.find((s) => s.id === this.activeSessionId);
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
      return new Date(isoString).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }
}
