import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
} from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { AiChatApiService, AiMessage } from '../ui/services/ai-chat-api.service';

export interface FloatingChatMessage {
  sender: 'user' | 'ai';
  text: string;
  time: string;
  isoTime?: string;
  loading?: boolean;
  streaming?: boolean;
  error?: boolean;
}

@Component({
  selector: 'app-ai-assistant',
  templateUrl: './ai-assistant.component.html',
  styleUrls: ['./ai-assistant.component.scss'],
})
export class AiAssistantComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messagesEnd') messagesEnd!: ElementRef;
  @ViewChild('messageInput') messageInputRef!: ElementRef;

  isEnabled = true;
  isOpen = false;
  hasUnread = true;
  currentPage = '';
  newMessage = '';
  messages: FloatingChatMessage[] = [];
  isTyping = false;
  private activeSessionId: number | null = null;
  private streamSub?: Subscription;
  private routerSub?: Subscription;
  private shouldScrollToBottom = false;
  copiedFabMsg: FloatingChatMessage | null = null;
  emailingFabMsg: FloatingChatMessage | null = null;
  private settingsListener = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    this.isEnabled = detail.enabled !== false;
    localStorage.setItem('aiAssistantEnabled', String(this.isEnabled));
    if (!this.isEnabled) this.isOpen = false;
  };

  constructor(
    private router: Router,
    private chatApi: AiChatApiService,
  ) {}

  ngOnInit(): void {
    const flag = localStorage.getItem('aiAssistantEnabled');
    if (flag === 'false') this.isEnabled = false;

    window.addEventListener('aiAssistantSettingChanged', this.settingsListener);

    this.routerSub = this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe((e: any) => {
        this.currentPage = this.labelFromUrl(e.urlAfterRedirects || e.url);
      });

    this.currentPage = this.labelFromUrl(this.router.url);

    // Restore previous session so history survives page reloads
    const storedId = localStorage.getItem('fab_session_id');
    if (storedId) {
      this.activeSessionId = parseInt(storedId, 10);
      this.restoreHistory();
    } else {
      this.pushWelcome();
    }
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  copyFabMsg(msg: FloatingChatMessage): void {
    navigator.clipboard.writeText(msg.text).then(() => {
      this.copiedFabMsg = msg;
      setTimeout(() => { this.copiedFabMsg = null; }, 2000);
    }).catch(() => {});
  }

  emailFabMsg(msg: FloatingChatMessage): void {
    if (this.emailingFabMsg === msg) return;
    const to = sessionStorage.getItem('email') || '';
    if (!to) return;
    this.emailingFabMsg = msg;
    this.chatApi.sendNotificationEmail(
      to,
      'OptimaX Assistant Response',
      msg.text,
    ).subscribe({
      next: () => { setTimeout(() => { this.emailingFabMsg = null; }, 2000); },
      error: () => { this.emailingFabMsg = null; },
    });
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
    this.streamSub?.unsubscribe();
    window.removeEventListener('aiAssistantSettingChanged', this.settingsListener);
  }

  togglePanel(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.hasUnread = false;
      this.shouldScrollToBottom = true;
      setTimeout(() => {
        this.messageInputRef?.nativeElement?.focus();
      }, 320);
    }
  }

  closePanel(): void {
    this.isOpen = false;
  }

  sendMessage(): void {
    const text = this.newMessage.trim();
    if (!text || this.isTyping) return;

    this.newMessage = '';
    const now = this.formatTime(new Date());
    const isoNow = new Date().toISOString();

    this.messages.push({ sender: 'user', text, time: now, isoTime: isoNow });
    this.shouldScrollToBottom = true;

    const contextualMessage = `[Page: ${this.currentPage}] ${text}`;

    const aiMsg: FloatingChatMessage = {
      sender: 'ai',
      text: '',
      time: this.formatTime(new Date()),
      isoTime: new Date().toISOString(),
      loading: true,
      streaming: false,
    };
    this.messages.push(aiMsg);
    this.isTyping = true;
    this.shouldScrollToBottom = true;

    if (this.activeSessionId !== null) {
      this.doStream(this.activeSessionId, contextualMessage, aiMsg);
    } else {
      this.chatApi.createSession(`Assistant: ${this.currentPage}`).subscribe({
        next: (session) => {
          this.activeSessionId = session.id;
          localStorage.setItem('fab_session_id', String(session.id));
          this.doStream(session.id, contextualMessage, aiMsg);
        },
        error: () => {
          this.fallbackResponse(aiMsg);
        },
      });
    }
  }

  handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  private doStream(
    sessionId: number,
    message: string,
    aiMsg: FloatingChatMessage,
  ): void {
    this.streamSub?.unsubscribe();
    this.streamSub = this.chatApi.streamMessage(sessionId, message).subscribe({
      next: (event) => {
        if (event.type === 'token') {
          aiMsg.loading = false;
          aiMsg.streaming = true;
          aiMsg.text += event.data;
          this.shouldScrollToBottom = true;
        } else if (event.type === 'done') {
          aiMsg.streaming = false;
          this.isTyping = false;
          this.shouldScrollToBottom = true;
          if (this.activeSessionId !== null) {
            this.chatApi.getMessages(this.activeSessionId).subscribe({
              next: (msgs) => {
                const lastAi = [...msgs].reverse().find(m => m.role === 'assistant');
                if (lastAi) {
                  aiMsg.text = lastAi.content;
                  this.shouldScrollToBottom = true;
                }
              },
            });
          }
        }
      },
      error: (err: unknown) => {
        console.error('[AI-FAB stream error]', err instanceof Error ? err.message : err);
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('HTTP 4') || msg.includes('HTTP 5')) {
          this.activeSessionId = null;
          localStorage.removeItem('fab_session_id');
        }
        this.fallbackResponse(aiMsg);
      },
      complete: () => {
        aiMsg.loading = false;
        aiMsg.streaming = false;
        this.isTyping = false;
        this.shouldScrollToBottom = true;
      },
    });
  }

  private restoreHistory(): void {
    this.chatApi.getMessages(this.activeSessionId!).subscribe({
      next: (msgs: AiMessage[]) => {
        if (!msgs.length) {
          this.pushWelcome();
          return;
        }
        this.messages = msgs.map((m) => ({
          sender: m.role === 'user' ? 'user' : 'ai' as const,
          text: m.content,
          time: m.createdAt
            ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : '',
          isoTime: m.createdAt,
        }));
        this.shouldScrollToBottom = true;
      },
      error: () => {
        // Session no longer valid — start fresh
        this.activeSessionId = null;
        localStorage.removeItem('fab_session_id');
        this.pushWelcome();
      },
    });
  }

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

  private pushWelcome(): void {
    this.messages.push({
      sender: 'ai',
      text: "Hi! I'm your OptimaX Assistant. I can help you with HR data, leave requests, and more. What do you need?",
      time: this.formatTime(new Date()),
      isoTime: new Date().toISOString(),
    });
  }

  private fallbackResponse(aiMsg: FloatingChatMessage): void {
    aiMsg.loading = false;
    aiMsg.streaming = false;
    aiMsg.error = true;
    aiMsg.text =
      "I'm having trouble connecting right now. Please try again shortly.";
    this.isTyping = false;
    this.shouldScrollToBottom = true;
  }

  private scrollToBottom(): void {
    try {
      const el = this.messagesEnd?.nativeElement;
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } catch {}
  }

  private labelFromUrl(url: string): string {
    if (!url || url === '/') return 'Dashboard';
    const uuidRe = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
    const segments = url.split('?')[0].split('#')[0].split('/').filter(Boolean);
    const segment = [...segments].reverse().find(s => !uuidRe.test(s)) || 'Dashboard';
    return segment
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  private formatTime(date: Date): string {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}
