import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-ai-assistance-settings',
  templateUrl: './ai-assistance-settings.component.html',
  styleUrls: ['./ai-assistance-settings.component.scss']
})
export class AiAssistanceSettingsComponent implements OnInit {

  aiEnabled = true;
  floatingEnabled = true;

  ngOnInit(): void {
    const aiStored = localStorage.getItem('aiAssistantEnabled');
    const floatStored = localStorage.getItem('aiFloatingEnabled');

    this.aiEnabled = aiStored !== null ? aiStored === 'true' : true;
    this.floatingEnabled = floatStored !== null ? floatStored === 'true' : true;
  }

  onMasterToggle(): void {
    localStorage.setItem('aiAssistantEnabled', String(this.aiEnabled));
    window.dispatchEvent(
      new CustomEvent('aiAssistantSettingChanged', { detail: { enabled: this.aiEnabled } })
    );
  }

  onFloatingToggle(): void {
    localStorage.setItem('aiFloatingEnabled', String(this.floatingEnabled));
    window.dispatchEvent(
      new CustomEvent('aiAssistantSettingChanged', { detail: { enabled: this.aiEnabled, floatingEnabled: this.floatingEnabled } })
    );
  }
}
