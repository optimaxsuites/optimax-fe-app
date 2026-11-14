import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';

marked.setOptions({ gfm: true, breaks: false });

@Pipe({ name: 'md', pure: false })
export class MdPipe implements PipeTransform {
  constructor(private sanitizer: DomSanitizer) {}

  transform(text: string): SafeHtml {
    if (!text) return this.sanitizer.bypassSecurityTrustHtml('');
    try {
      const normalized = text
        .replace(/\r\n/g, '\n').replace(/\r/g, '\n')
        .replace(/\\n/g, '\n')          // decode escaped newlines from SSE stream
        .replace(/\|\|/g, '|\n|');      // fix collapsed table rows (no newline between rows)
      const html = marked.parse(normalized, { async: false }) as string;
      return this.sanitizer.bypassSecurityTrustHtml(html);
    } catch {
      return this.sanitizer.bypassSecurityTrustHtml(`<pre>${text}</pre>`);
    }
  }
}
