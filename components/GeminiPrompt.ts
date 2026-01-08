
import {
  LitElement,
  html,
  css,
} from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('gemini-prompt')
export class GeminiPrompt extends LitElement {
  static styles = css`
    :host {
      position: fixed;
      bottom: 20px;
      right: 20px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 10px;
    }
    #container, #preset-container, #options-container {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    #prompt-input {
        width: 300px;
        height: 40px;
        border-radius: 8px;
        border: 1px solid #ccc;
        padding: 0 10px;
        font-size: 16px;
    }
    #submit-button, #save-button, #delete-button {
        width: 100px;
        height: 40px;
        border-radius: 8px;
        border: none;
        background-color: #4285f4;
        color: white;
        font-size: 16px;
        cursor: pointer;
        display: flex;
        align-items: center;
    }
    #delete-button {
        background-color: #ea4335;
    }
    #submit-button:disabled {
        background-color: #ccc;
        cursor: not-allowed;
    }
    .spinner {
      display: none;
      width: 20px;
      height: 20px;
      border: 3px solid rgba(255, 255, 255, 0.3);
      border-top: 3px solid white;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }
    .loading .spinner {
      display: block;
    }
    .loading #submit-text {
      display: none;
    }
    #preset-selector {
        height: 40px;
        border-radius: 8px;
        border: 1px solid #ccc;
        padding: 0 10px;
        font-size: 16px;
    }
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;

  @property({ type: Boolean, reflect: true })
  public loading = false;

  @property({ type: Array })
  private _presets: string[] = [];

  @property({ type: Array })
  public set presets(value: string[]) {
    this._presets = value;
    this.requestUpdate();
  }

  public get presets(): string[] {
    return this._presets;
  }

  render() {
    return html`
      <div id="preset-container">
        <select id="preset-selector" @change=${this.handleLoadPreset}>
          <option value="">Select a preset</option>
          ${this._presets.map(preset => html`<option value="${preset}">${preset}</option>`)}
        </select>
        <button id="delete-button" @click=${this.handleDeletePreset}>Delete</button>
      </div>
      
      <div id="container" class="${this.loading ? 'loading' : ''}">
        <input id="prompt-input" type="text" placeholder="Enter a prompt for Gemini..." />
        <button id="submit-button" @click=${this.handleSubmit} .disabled=${this.loading}>
          <span id="submit-text">Submit</span>
          <div class="spinner"></div>
        </button>
        <button id="save-button" @click=${this.handleSavePreset}>Save</button>
      </div>
    `;
  }

  private handleSubmit() {
    if (this.loading) return;
    const input = this.shadowRoot?.getElementById('prompt-input') as HTMLInputElement;
    if (input && input.value) {
      this.dispatchEvent(new CustomEvent('submit-prompt', {
        detail: {
          prompt: input.value,
          simple: true,
        },
        bubbles: true,
        composed: true,
      }));
    }
  }

  private handleSavePreset() {
    const name = prompt('Enter a name for your preset:');
    if (name) {
      this.dispatchEvent(new CustomEvent('save-preset', {
        detail: name,
        bubbles: true,
        composed: true,
      }));
    }
  }

  private handleLoadPreset(e: Event) {
    const name = (e.target as HTMLSelectElement).value;
    if (name) {
      this.dispatchEvent(new CustomEvent('load-preset', {
        detail: name,
        bubbles: true,
        composed: true,
      }));
    }
  }

  private handleDeletePreset() {
    const selector = this.shadowRoot?.getElementById('preset-selector') as HTMLSelectElement;
    const name = selector.value;
    if (name && confirm(`Are you sure you want to delete the preset "${name}"?`)) {
      this.dispatchEvent(new CustomEvent('delete-preset', {
        detail: name,
        bubbles: true,
        composed: true,
      }));
    }
  }
}
