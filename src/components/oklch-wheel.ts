import { LitElement, html, svg, css } from "lit";
import { customElement, property } from "lit/decorators.js";
import * as k from "../index.js";
import type { Oklch } from "../index.js";

/** Chroma at the wheel's rim. P3 tops out near 0.37. */
export const MAX_C = 0.37;

export type WheelChange = { color: Oklch };

/** Percent offsets from the wheel's center for a color: angle is hue, radius is chroma. */
const position = (c: Oklch) => {
  const r = (Math.min(c.c, MAX_C) / MAX_C) * 50;
  const rad = (c.h * Math.PI) / 180;
  return { x: 50 + r * Math.sin(rad), y: 50 - r * Math.cos(rad) };
};

/**
 * A hue/chroma wheel at the value's lightness. Hue runs clockwise from the
 * top; chroma grows from the center out. Drag (or use the arrow keys) to move
 * the anchor; `markers` are drawn as satellite dots.
 *
 * Fires `change` with `detail: { color }` as the anchor moves. The event
 * bubbles but isn't composed, so inside another component it stays there.
 */
@customElement("oklch-wheel")
export class OklchWheel extends LitElement {
  /** The anchor color, as a CSS `oklch(…)` string. */
  @property({ reflect: true }) value = "oklch(70% 0.15 30)";
  @property({ attribute: false }) markers: Oklch[] = [];

  static styles = css`
    :host {
      display: inline-block;
      --size: 160px;
    }
    .wheel {
      position: relative;
      width: var(--size);
      aspect-ratio: 1;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
      touch-action: none;
      cursor: crosshair;
      outline: none;
    }
    .wheel:focus-visible {
      box-shadow: 0 0 0 2px Canvas, 0 0 0 4px Highlight;
    }
    svg {
      position: absolute;
      inset: 0;
      overflow: visible;
      pointer-events: none;
    }
    line {
      stroke: white;
      stroke-width: 0.6;
      opacity: 0.7;
    }
    .dot {
      position: absolute;
      width: 10px;
      height: 10px;
      translate: -50% -50%;
      border: 1.5px solid white;
      border-radius: 50%;
      box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.5), 0 1px 3px rgb(0 0 0 / 0.3);
      pointer-events: none;
    }
    .dot.anchor {
      width: 16px;
      height: 16px;
      border-width: 2.5px;
    }
  `;

  get color(): Oklch {
    return k.fromCss(this.value) ?? k.oklch(0.7, 0.15, 30);
  }

  private set(color: Oklch) {
    this.value = k.toCss(color);
    this.dispatchEvent(
      new CustomEvent<WheelChange>("change", { detail: { color: this.color }, bubbles: true }),
    );
  }

  private drag(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement;
    if (e.type === "pointerdown") {
      el.setPointerCapture(e.pointerId);
      el.focus();
    } else if (!(e.buttons & 1)) return;
    const box = el.getBoundingClientRect();
    const r = box.width / 2;
    const dx = e.clientX - box.left - r;
    const dy = e.clientY - box.top - r;
    const h = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const c = Math.min(1, Math.hypot(dx, dy) / r) * MAX_C;
    this.set(k.oklch(this.color.l, c, h));
  }

  /** ←/→ turn the hue, ↑/↓ change chroma. Shift takes bigger steps. */
  private key(e: KeyboardEvent) {
    const big = e.shiftKey ? 10 : 1;
    const c = this.color;
    const next = {
      ArrowLeft: () => k.rotate(c, -big),
      ArrowRight: () => k.rotate(c, big),
      ArrowUp: () => k.withC(c, Math.min(MAX_C, c.c + 0.005 * big)),
      ArrowDown: () => k.withC(c, c.c - 0.005 * big),
    }[e.key];
    if (!next) return;
    e.preventDefault();
    this.set(next());
  }

  private dot(c: Oklch, cls = "") {
    const { x, y } = position(c);
    return html`<span class="dot ${cls}" style="left:${x}%;top:${y}%;background:${k.toCss(c)}"></span>`;
  }

  render() {
    const color = this.color;
    const l = `${color.l * 100}%`;
    const background = [
      `radial-gradient(closest-side, oklch(${l} 0 0), transparent)`,
      `conic-gradient(in oklch longer hue, oklch(${l} ${MAX_C} 0), oklch(${l} ${MAX_C} 0))`,
    ].join(",");
    const all = [...this.markers, color];
    return html`<div
      class="wheel"
      style="background:${background}"
      tabindex="0"
      role="slider"
      aria-label="Hue and chroma"
      aria-valuetext="hue ${Math.round(color.h)}°, chroma ${color.c.toFixed(3)}"
      @pointerdown=${this.drag}
      @pointermove=${this.drag}
      @keydown=${this.key}
    >
      <svg viewBox="0 0 100 100">
        ${all.map((c) => {
          const { x, y } = position(c);
          return svg`<line x1="50" y1="50" x2=${x} y2=${y}></line>`;
        })}
      </svg>
      ${this.markers.map((c) => this.dot(c))} ${this.dot(color, "anchor")}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "oklch-wheel": OklchWheel;
  }
}
