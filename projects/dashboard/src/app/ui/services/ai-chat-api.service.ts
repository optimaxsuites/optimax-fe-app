import { Injectable, NgZone } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../sharedComponent/service/environments/environment';
import { marked } from 'marked';

export interface AiSession {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface SseEvent {
  type: 'token' | 'done' | 'error' | 'tool_start' | 'tool_done';
  data: string;
}

@Injectable({ providedIn: 'root' })
export class AiChatApiService {
  private readonly base = environment.apiBaseUrl;

  constructor(private http: HttpClient, private zone: NgZone) {}

  private getTenantId(): string {
    const stored = sessionStorage.getItem('tenantId');
    if (stored) return stored;
    const token = sessionStorage.getItem('token') || sessionStorage.getItem('Token') || '';
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.tenant || payload.tenantId || '';
      } catch {}
    }
    return '';
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'X-Tenant-ID': this.getTenantId(),
      'X-User-ID': sessionStorage.getItem('userid') || sessionStorage.getItem('userId') || '',
      Authorization: `Bearer ${sessionStorage.getItem('token') || sessionStorage.getItem('Token') || ''}`,
    });
  }

  createSession(title?: string): Observable<AiSession> {
    return this.http.post<AiSession>(
      `${this.base}/x/api/v2/ai/chat/sessions`,
      title ? { title } : {},
      { headers: this.headers() }
    );
  }

  listSessions(): Observable<AiSession[]> {
    return this.http.get<AiSession[]>(
      `${this.base}/x/api/v2/ai/chat/sessions`,
      { headers: this.headers() }
    );
  }

  renameSession(id: number, title: string): Observable<AiSession> {
    return this.http.put<AiSession>(
      `${this.base}/x/api/v2/ai/chat/sessions/${id}/title`,
      { title },
      { headers: this.headers() }
    );
  }

  deleteSession(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.base}/x/api/v2/ai/chat/sessions/${id}`,
      { headers: this.headers() }
    );
  }

  getMessages(sessionId: number): Observable<AiMessage[]> {
    return this.http.get<AiMessage[]>(
      `${this.base}/x/api/v2/ai/chat/sessions/${sessionId}/messages`,
      { headers: this.headers() }
    );
  }

  streamMessage(sessionId: number, message: string, model?: string): Observable<SseEvent> {
    return new Observable<SseEvent>((observer) => {
      const tenantId = this.getTenantId();
      const userId = sessionStorage.getItem('userid') || sessionStorage.getItem('userId') || '';
      const token = sessionStorage.getItem('token') || sessionStorage.getItem('Token') || '';
      let aborted = false;
      const controller = new AbortController();
      const zone = this.zone;

      fetch(`${this.base}/x/api/v2/ai/chat/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-ID': tenantId,
          'X-User-ID': userId,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message, ...(model ? { model } : {}) }),
        signal: controller.signal,
      })
        .then((response) => {
          if (!response.ok) {
            zone.run(() => observer.error(new Error(`HTTP ${response.status}`)));
            return;
          }
          const reader = response.body!.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let currentEvent = '';

          function pump(): void {
            reader
              .read()
              .then(({ done, value }) => {
                if (done) {
                  zone.run(() => observer.complete());
                  return;
                }
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop()!;

                for (const line of lines) {
                  if (line.startsWith('event:')) {
                    currentEvent = line.slice(6).trim();
                  } else if (line.startsWith('data:')) {
                    const data = line.slice(5);
                    if (currentEvent === 'token') {
                      zone.run(() => observer.next({ type: 'token', data }));
                    } else if (currentEvent === 'done') {
                      zone.run(() => { observer.next({ type: 'done', data }); observer.complete(); });
                      return;
                    } else if (currentEvent === 'error') {
                      zone.run(() => observer.error(new Error(data)));
                      return;
                    } else if (currentEvent === 'tool_start') {
                      zone.run(() => observer.next({ type: 'tool_start', data }));
                    } else if (currentEvent === 'tool_done') {
                      zone.run(() => observer.next({ type: 'tool_done', data }));
                    }
                    currentEvent = '';
                  }
                }
                if (!aborted) pump();
              })
              .catch((err) => {
                if (!aborted) zone.run(() => observer.error(err));
              });
          }
          pump();
        })
        .catch((err) => {
          if (!aborted) zone.run(() => observer.error(err));
        });

      return () => {
        aborted = true;
        controller.abort();
      };
    });
  }

  sendNotificationEmail(to: string, subject: string, markdownBody: string, preHtml?: string): Observable<any> {
    let htmlBody: string;
    try {
      htmlBody = marked.parse(markdownBody, { async: false }) as string;
    } catch {
      htmlBody = markdownBody.replace(/\n/g, '<br>');
    }
    htmlBody = this.inlineEmailStyles(htmlBody);
    if (preHtml) {
      htmlBody = preHtml + htmlBody;
    }
    return this.http.post<any>(
      `${this.base}/x/api/v2/notification/send-email`,
      { to, subject, body: htmlBody, html: true },
      { headers: this.headers() }
    );
  }

  getHrWorkTasks(page = 1, size = 300): Observable<any> {
    return this.http.get<any>(
      `${this.base}/x/api/v2/hr/workTasks?page=${page}&size=${size}`,
      { headers: this.headers() }
    );
  }

  private inlineEmailStyles(html: string): string {
    const tableStyle = 'border-collapse:collapse;width:100%;font-size:13px;font-family:Arial,Helvetica,sans-serif;margin:12px 0;';
    const thStyle = 'border:1px solid #c8d8e0;padding:8px 12px;background:#eef4f7;font-weight:600;text-align:left;color:#2e6276;white-space:nowrap;';
    const tdStyle = 'border:1px solid #dde8ed;padding:7px 12px;text-align:left;vertical-align:top;color:#1a2733;';
    const pStyle = 'margin:0 0 10px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1a2733;line-height:1.6;';
    return html
      .replace(/<table>/gi, `<table style="${tableStyle}">`)
      .replace(/<table /gi, `<table style="${tableStyle}" `)
      .replace(/<th>/gi, `<th style="${thStyle}">`)
      .replace(/<th /gi, `<th style="${thStyle}" `)
      .replace(/<td>/gi, `<td style="${tdStyle}">`)
      .replace(/<td /gi, `<td style="${tdStyle}" `)
      .replace(/<p>/gi, `<p style="${pStyle}">`)
      .replace(/<strong>/gi, '<strong style="font-weight:600;">')
      .replace(/<em>/gi, '<em style="font-style:italic;">');
  }
}
