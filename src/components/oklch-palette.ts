import { LitElement, html, css } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import * as k from "../index.js";
import type { Oklch } from "../index.js";
import type { WheelChange } from "./oklch-wheel.js";
import "./oklch-wheel.js";

/** Each scheme the picker offers, as (anchor, steps) → palette. */
export const SCHEMES: Record<string, (c: Oklch, n: number) => Oklch[]> = {
  complementary: (c) => k.complementary(c),
  splitComplementary: (c) => k.splitComplementary(c),
  analogous: (c) => k.analogous(c),
  triadic: (c) => k.triadic(c),
  tetradic: (c) => k.tetradic(c),
  square: (c) => k.square(c),
  polyadic: k.polyadic,
  goldenAngle: k.goldenAngle,
  monochromatic: k.monochromatic,
  tints: k.tints,
  shades: k.shades,
  tones: k.tones,
  accent: (c) => [c, k.accent(c)],
};

/** The schemes that take a number of steps. */
const STEPPED = new Set(["polyadic", "goldenAngle", "monochromatic", "tints", "shades", "tones"]);

export type PaletteChange = { base: Oklch; palette: Oklch[] };

/**
 * A compact Kuler-like palette picker: an `<oklch-wheel>`, an anchor color
 * field (any CSS color), a scheme, steps, and lightness. All color math lives
 * in ../index.ts.
 *
 * Fires `change` with `detail: { base, palette }` on user edits.
 */
@customElement("oklch-palette")
export class OklchPalette extends LitElement {
  /** The anchor color, as a CSS `oklch(…)` string. */
  @property({ reflect: true }) value = "oklch(70% 0.15 30)";
  @property({ reflect: true }) harmony = "triadic";
  /** Steps, for the schemes that take them. */
  @property({ type: Number, reflect: true }) steps = 5;
  /** WCAG level the swatches' text colors aim for. */
  @property({ reflect: true }) level: "AA" | "AAA" = "AA";
  @state() private invalid = false;
  @query(".probe") private probe!: HTMLElement;

  static styles = css`
    :host {
      color-scheme: light dark;
      display: inline-grid;
      grid-template-columns: auto 1fr;
      gap: 12px 14px;
      width: 400px;
      padding: 12px;
      box-sizing: border-box;
      border: 1px solid color-mix(in oklch, CanvasText 14%, transparent);
      border-radius: 12px;
      background: Canvas;
      color: CanvasText;
      font: 12px/1.3 system-ui, sans-serif;
      --muted: color-mix(in oklch, CanvasText 55%, transparent);
      --line: color-mix(in oklch, CanvasText 18%, transparent);
    }
    oklch-wheel {
      --size: 148px;
    }
    .fields {
      display: grid;
      gap: 3px;
      align-content: center;
      min-width: 0;
    }
    label {
      color: var(--muted);
      font-size: 11px;
    }
    label:not(:first-child) {
      margin-top: 5px;
    }
    input,
    select {
      font: inherit;
      color: inherit;
      min-width: 0;
      box-sizing: border-box;
      width: 100%;
      height: 26px;
      padding: 0 6px;
      border: 1px solid var(--line);
      border-radius: 6px;
      background: transparent;
    }
    input:focus-visible,
    select:focus-visible {
      outline: 2px solid Highlight;
      outline-offset: -1px;
    }
    .anchor {
      position: relative;
    }
    .anchor .chip {
      position: absolute;
      left: 5px;
      top: 5px;
      width: 16px;
      height: 16px;
      border-radius: 4px;
      box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15);
    }
    .anchor input {
      padding-left: 26px;
      font-family: ui-monospace, monospace;
      font-size: 11px;
    }
    input[aria-invalid="true"] {
      border-color: oklch(60% 0.2 25);
    }
    .row {
      display: flex;
      gap: 8px;
      margin-top: 5px;
    }
    .row > div {
      flex: 1;
      display: grid;
      gap: 3px;
      min-width: 0;
    }
    input[type="range"] {
      appearance: none;
      height: 14px;
      padding: 0;
      border-radius: 7px;
      background: var(--track);
    }
    input[type="range"]::-webkit-slider-thumb {
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: white;
      box-shadow: 0 0 0 1px rgb(0 0 0 / 0.4), 0 1px 2px rgb(0 0 0 / 0.3);
    }
    input[type="range"]::-moz-range-thumb {
      width: 14px;
      height: 14px;
      border: none;
      border-radius: 50%;
      background: white;
      box-shadow: 0 0 0 1px rgb(0 0 0 / 0.4), 0 1px 2px rgb(0 0 0 / 0.3);
    }
    .swatches {
      grid-column: 1 / -1;
      display: flex;
      height: 64px;
      border-radius: 8px;
      overflow: hidden;
    }
    button.swatch {
      all: unset;
      flex: 1;
      min-width: 0;
      padding: 6px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      font: 10px/1.2 ui-monospace, monospace;
      cursor: copy;
    }
    button.swatch:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -4px;
    }
    .probe {
      display: none;
    }
  `;

  get base(): Oklch {
    return k.fromCss(this.value) ?? k.oklch(0.7, 0.15, 30);
  }

  get palette(): Oklch[] {
    return (SCHEMES[this.harmony] ?? SCHEMES.triadic)(this.base, this.steps);
  }

  private emit() {
    this.dispatchEvent(
      new CustomEvent<PaletteChange>("change", {
        detail: { base: this.base, palette: this.palette },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private set(base: Oklch) {
    this.value = k.toCss(base);
    this.invalid = false;
    this.emit();
  }

  /** Any CSS color → OKLCH, converted by the browser with relative color syntax. */
  private parse(text: string): Oklch | undefined {
    const direct = k.fromCss(text);
    if (direct) return direct;
    if (!CSS.supports("color", text)) return undefined;
    this.probe.style.color = `oklch(from ${text} l c h)`;
    return k.fromCss(getComputedStyle(this.probe).color);
  }

  private anchorInput(e: Event) {
    const color = this.parse((e.target as HTMLInputElement).value);
    if (color) this.set(color);
    else this.invalid = true;
  }

  private swatch(c: Oklch) {
    const fg = k.readable(c, this.level === "AAA" ? k.AAA : k.AA);
    const ratio = k.contrast(c, fg);
    const value = k.toCss(c);
    return html`<button
      class="swatch"
      style="background:${value};color:${k.toCss(fg)}"
      title="${value} — click to copy"
      aria-label="Copy ${value}"
      @click=${() => navigator.clipboard.writeText(value)}
    >
      <span>${Math.round(c.h)}°</span>
      <span>${ratio.toFixed(1)} ${k.wcagLevel(ratio)}</span>
    </button>`;
  }

  render() {
    const base = this.base;
    const palette = this.palette;
    const track = `linear-gradient(to right in oklch, oklch(0% ${base.c} ${base.h}), oklch(100% ${base.c} ${base.h}))`;
    return html`
      <oklch-wheel
        .value=${this.value}
        .markers=${palette}
        @change=${(e: CustomEvent<WheelChange>) => this.set(e.detail.color)}
      ></oklch-wheel>
      <div class="fields">
        <label for="anchor">Anchor</label>
        <div class="anchor">
          <span class="chip" style="background:${this.value}"></span>
          <input
            id="anchor"
            spellcheck="false"
            aria-invalid=${this.invalid}
            .value=${live(this.value)}
            @change=${this.anchorInput}
          />
        </div>
        <label for="scheme">Scheme</label>
        <select
          id="scheme"
          @change=${(e: Event) => {
            this.harmony = (e.target as HTMLSelectElement).value;
            this.emit();
          }}
        >
          ${Object.keys(SCHEMES).map(
            (name) => html`<option ?selected=${name === this.harmony}>${name}</option>`,
          )}
        </select>
        <div class="row">
          ${STEPPED.has(this.harmony)
            ? html`<div>
                <label for="steps">Steps</label>
                <input
                  id="steps"
                  type="number"
                  min="1"
                  max="24"
                  .value=${live(String(this.steps))}
                  @input=${(e: Event) => {
                    const n = Math.round(+(e.target as HTMLInputElement).value);
                    if (n >= 1 && n <= 24) {
                      this.steps = n;
                      this.emit();
                    }
                  }}
                />
              </div>`
            : ""}
          <div>
            <label for="level">Text contrast</label>
            <select
              id="level"
              @change=${(e: Event) => {
                this.level = (e.target as HTMLSelectElement).value as "AA" | "AAA";
              }}
            >
              <option value="AA" ?selected=${this.level === "AA"}>AA (4.5:1)</option>
              <option value="AAA" ?selected=${this.level === "AAA"}>AAA (7:1)</option>
            </select>
          </div>
        </div>
        <label for="lightness">Lightness</label>
        <input
          id="lightness"
          type="range"
          min="0"
          max="1"
          step="0.01"
          style="--track:${track}"
          .value=${live(String(base.l))}
          @input=${(e: Event) => this.set(k.withL(base, +(e.target as HTMLInputElement).value))}
        />
      </div>
      <div class="swatches">${palette.map((c) => this.swatch(c))}</div>
      <span class="probe"></span>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "oklch-palette": OklchPalette;
  }
}
