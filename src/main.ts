import { App, MarkdownPostProcessorContext, MarkdownRenderChild, MarkdownView, moment, Notice, Plugin, PluginSettingTab, Setting, TFile } from "obsidian";

const DEVELOPMENT_API_KEY = "dcb31709b452b1cf9dc26972add0fda6";
const COLOR_NAMES: Record<string, string> = {
  red: "#c74440",
  blue: "#2d70b3",
  green: "#388c46",
  purple: "#6042a6",
  orange: "#fa7e19",
  black: "#000000",
  white: "#ffffff",
  yellow: "#f9e438",
  magenta: "#d83b8a",
  cyan: "#00a6a6"
};

type LineStyle = "SOLID" | "DASHED" | "DOTTED";
type PointStyle = "POINT" | "OPEN" | "CROSS" | "SQUARE" | "PLUS" | "TRIANGLE" | "DIAMOND" | "STAR";
type SupportedLanguage = "zh" | "en";

const TEXT = {
  zh: {
    frameTitle: "可交互 Desmos 图像",
    errorPrefix: "Desmos Interactive：",
    apiKeyWarning: "内置的开发 API 密钥仅供本地测试。发布库或插件前，请换成你自己的 Desmos API 密钥。",
    apiKeyName: "Desmos API 密钥",
    apiKeyDescription: "用于加载官方的交互式 Desmos 计算器 API。",
    apiVersionName: "计算器 API 版本",
    graphHeightName: "默认图像高度",
    graphHeightDescription: "未设置 height= 的代码块将使用此像素高度。",
    expressionListName: "显示表达式列表",
    keypadName: "显示键盘",
    zoomButtonsName: "显示缩放按钮",
    insertDemoBlock: "在当前笔记末尾插入 Desmos 交互示例",
    demoInserted: "已在笔记末尾插入 Desmos 交互示例"
  },
  en: {
    frameTitle: "Interactive Desmos graph",
    errorPrefix: "Desmos Interactive: ",
    apiKeyWarning: "The bundled development API key is intended for local testing. Use your own Desmos API key before distributing a vault or plugin.",
    apiKeyName: "Desmos API key",
    apiKeyDescription: "Used to load the official interactive Desmos calculator API.",
    apiVersionName: "Calculator API version",
    graphHeightName: "Default graph height",
    graphHeightDescription: "Height in pixels for blocks without a height= setting.",
    expressionListName: "Show expression list",
    keypadName: "Show keypad",
    zoomButtonsName: "Show zoom buttons",
    insertDemoBlock: "Insert a Desmos interactive example at the end of this note",
    demoInserted: "Inserted a Desmos interactive example at the end of this note"
  }
} as const;

type TextKey = keyof (typeof TEXT)["en"];

interface DesmosInteractiveSettings {
  apiKey: string;
  apiVersion: string;
  defaultHeight: number;
  expressions: boolean;
  keypad: boolean;
  zoomButtons: boolean;
}

interface GraphBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface GraphOptions extends GraphBounds {
  height: number;
  expressions: boolean;
  keypad: boolean;
  zoomButtons: boolean;
  lockViewport: boolean;
  showGrid: boolean;
  xAxisNumbers: boolean;
  yAxisNumbers: boolean;
  degreeMode: boolean;
}

interface GraphExpression {
  id: string;
  latex: string;
  color?: string;
  hidden?: boolean;
  showLabel?: boolean;
  label?: string;
  lineStyle?: LineStyle;
  pointStyle?: PointStyle;
}

interface GraphPayload {
  apiUrl: string;
  language: SupportedLanguage;
  options: GraphOptions;
  expressions?: GraphExpression[];
  state?: unknown;
  drawing?: {
    token: string;
    canPersist: boolean;
  };
}

interface GraphRender {
  source: string;
  language: SupportedLanguage;
  context: MarkdownPostProcessorContext;
  element: HTMLElement;
  frame: HTMLIFrameElement;
  canPersist: boolean;
}

interface ExpressionSyncMessage {
  type: "desmos-interactive-sync";
  token: string;
  expressions: GraphExpression[];
}

const DEFAULT_SETTINGS: DesmosInteractiveSettings = {
  apiKey: DEVELOPMENT_API_KEY,
  apiVersion: "1.11",
  defaultHeight: 440,
  expressions: true,
  keypad: false,
  zoomButtons: true
};

export default class DesmosInteractivePlugin extends Plugin {
  settings: DesmosInteractiveSettings = DEFAULT_SETTINGS;
  private readonly renders = new Map<string, GraphRender>();

  async onload(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    this.addSettingTab(new DesmosInteractiveSettingTab(this.app, this));
    this.addCommand({
      id: "insert-demo-block",
      name: textFor(this.language(), "insertDemoBlock"),
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) return false;
        if (!checking) this.insertDemoBlock(view);
        return true;
      }
    });

    this.registerDomEvent(window, "message", (event) => {
      void this.handleFrameMessage(event as MessageEvent<unknown>);
    });

    this.registerMarkdownCodeBlockProcessor("desmos-interactive", (source, el, context) => {
      this.renderGraph(source, el, context);
    });
    this.registerMarkdownCodeBlockProcessor("desmos-live", (source, el, context) => {
      this.renderGraph(source, el, context, true);
    });
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  language(): SupportedLanguage {
    return getObsidianLanguage();
  }

  private insertDemoBlock(view: MarkdownView): void {
    const editor = view.editor;
    const existing = editor.getValue();
    const prefix = existing.length === 0 ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
    const block = "```desmos-interactive\nleft=-5\nright=5\n---\nx+2\n```\n";
    const lastLine = Math.max(0, editor.lineCount() - 1);
    editor.replaceRange(`${prefix}${block}`, { line: lastLine, ch: editor.getLine(lastLine).length });
    new Notice(textFor(this.language(), "demoInserted"));
  }

  private renderGraph(source: string, el: HTMLElement, context: MarkdownPostProcessorContext, forceState = false): void {
    try {
      const payload = this.parsePayload(source, forceState);
      const language = this.language();
      const token = createToken();
      const canPersist = !forceState && !source.trim().startsWith("{");
      payload.language = language;
      payload.drawing = { token, canPersist };
      const frame = el.createEl("iframe", {
        cls: "desmos-interactive-frame",
        attr: {
          title: textFor(language, "frameTitle"),
          sandbox: "allow-scripts"
        }
      });
      frame.height = payload.options.height.toString();
      frame.srcdoc = createFrameDocument(payload);
      this.renders.set(token, { source, language, context, element: el, frame, canPersist });
      const child = new MarkdownRenderChild(frame);
      child.onunload = () => this.renders.delete(token);
      context.addChild(child);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      el.createDiv({ cls: "desmos-interactive-error", text: `${textFor(this.language(), "errorPrefix")}${message}` });
    }
  }

  private async handleFrameMessage(event: MessageEvent<unknown>): Promise<void> {
    if (isExpressionSyncMessage(event.data)) {
      const render = this.renders.get(event.data.token);
      if (!render || !render.canPersist) return;
      try {
        await this.saveExpressions(render, event.data.expressions);
        render.frame.contentWindow?.postMessage({
          type: "desmos-interactive-sync-result",
          token: event.data.token,
          ok: true
        }, "*");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        render.frame.contentWindow?.postMessage({
          type: "desmos-interactive-sync-result",
          token: event.data.token,
          ok: false,
          message
        }, "*");
      }
      return;
    }

  }

  private async saveExpressions(render: GraphRender, expressions: GraphExpression[]): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(render.context.sourcePath);
    if (!(file instanceof TFile)) {
      throw new Error("the source note is no longer available");
    }

    await this.app.vault.process(file, (content) => replaceExpressionsInMarkdown(content, render, expressions));
  }

  private parsePayload(source: string, forceState: boolean): GraphPayload {
    const trimmed = source.trim();
    if (forceState || trimmed.startsWith("{")) {
      return {
        apiUrl: this.apiUrl(),
        language: this.language(),
        options: this.defaultGraphOptions(),
        state: parseState(trimmed)
      };
    }

    const { options, equations } = parseGraphSource(source, this.defaultGraphOptions());
    if (equations.length === 0) {
      throw new Error("add at least one equation below the --- separator");
    }

    return { apiUrl: this.apiUrl(), language: this.language(), options, expressions: equations };
  }

  private apiUrl(): string {
    const version = this.settings.apiVersion.trim() || DEFAULT_SETTINGS.apiVersion;
    const apiKey = this.settings.apiKey.trim() || DEVELOPMENT_API_KEY;
    return `https://www.desmos.com/api/v${encodeURIComponent(version)}/calculator.js?apiKey=${encodeURIComponent(apiKey)}`;
  }

  private defaultGraphOptions(): GraphOptions {
    return {
      left: -6,
      right: 6,
      top: 6,
      bottom: -6,
      height: this.settings.defaultHeight,
      expressions: this.settings.expressions,
      keypad: this.settings.keypad,
      zoomButtons: this.settings.zoomButtons,
      lockViewport: false,
      showGrid: true,
      xAxisNumbers: true,
      yAxisNumbers: true,
      degreeMode: false
    };
  }
}

class DesmosInteractiveSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: DesmosInteractivePlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    const language = this.plugin.language();
    containerEl.empty();
    containerEl.createEl("p", {
      text: textFor(language, "apiKeyWarning")
    });

    new Setting(containerEl)
      .setName(textFor(language, "apiKeyName"))
      .setDesc(textFor(language, "apiKeyDescription"))
      .addText((text) => text.setValue(this.plugin.settings.apiKey).onChange(async (value) => {
        this.plugin.settings.apiKey = value.trim() || DEVELOPMENT_API_KEY;
        await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName(textFor(language, "apiVersionName"))
      .addText((text) => text.setValue(this.plugin.settings.apiVersion).onChange(async (value) => {
        this.plugin.settings.apiVersion = value.trim() || DEFAULT_SETTINGS.apiVersion;
        await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName(textFor(language, "graphHeightName"))
      .setDesc(textFor(language, "graphHeightDescription"))
      .addText((text) => text.setValue(String(this.plugin.settings.defaultHeight)).onChange(async (value) => {
        this.plugin.settings.defaultHeight = clampNumber(value, DEFAULT_SETTINGS.defaultHeight, 180, 1400);
        await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName(textFor(language, "expressionListName"))
      .addToggle((toggle) => toggle.setValue(this.plugin.settings.expressions).onChange(async (value) => {
        this.plugin.settings.expressions = value;
        await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName(textFor(language, "keypadName"))
      .addToggle((toggle) => toggle.setValue(this.plugin.settings.keypad).onChange(async (value) => {
        this.plugin.settings.keypad = value;
        await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName(textFor(language, "zoomButtonsName"))
      .addToggle((toggle) => toggle.setValue(this.plugin.settings.zoomButtons).onChange(async (value) => {
        this.plugin.settings.zoomButtons = value;
        await this.plugin.saveSettings();
      }));
  }
}

function getObsidianLanguage(): SupportedLanguage {
  const candidates = [
    moment.locale(),
    window.localStorage.getItem("language"),
    document.documentElement.lang,
    navigator.language
  ];
  return candidates.some((value) => value?.toLowerCase().startsWith("zh")) ? "zh" : "en";
}

function textFor(language: SupportedLanguage, key: TextKey): string {
  return TEXT[language][key];
}

function parseState(source: string): unknown {
  try {
    const state: unknown = JSON.parse(source);
    if (state === null || typeof state !== "object" || Array.isArray(state)) {
      throw new Error("state must be a JSON object");
    }
    return state;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`invalid desmos-live JSON: ${message}`);
  }
}

function parseGraphSource(source: string, defaults: GraphOptions): { options: GraphOptions; equations: GraphExpression[] } {
  const lines = source.split(/\r?\n/);
  const divider = lines.findIndex((line) => line.trim() === "---");
  const optionLines = divider === -1 ? [] : lines.slice(0, divider);
  const equationLines = divider === -1 ? lines : lines.slice(divider + 1);
  const options = { ...defaults };

  for (const line of optionLines) {
    const match = /^\s*([A-Za-z]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) {
      throw new Error(`invalid graph option: ${line}`);
    }
    applyOption(options, match[1], match[2]);
  }

  const equations = equationLines
    .map((line, index) => parseEquation(line, index + 1))
    .filter((expression): expression is GraphExpression => expression !== null);
  return { options, equations };
}

function applyOption(options: GraphOptions, rawKey: string, rawValue: string): void {
  const key = rawKey.toLowerCase();
  if (["left", "right", "top", "bottom"].includes(key)) {
    options[key as keyof GraphBounds] = parseFiniteNumber(rawValue, rawKey);
    return;
  }
  if (key === "height") {
    options.height = clampNumber(rawValue, options.height, 180, 1400);
    return;
  }
  if (["expressions", "keypad", "zoombuttons", "lockviewport", "grid", "xaxisnumbers", "yaxisnumbers", "degreemode"].includes(key)) {
    const value = parseBoolean(rawValue, rawKey);
    const mappedKey: Record<string, keyof GraphOptions> = {
      expressions: "expressions",
      keypad: "keypad",
      zoombuttons: "zoomButtons",
      lockviewport: "lockViewport",
      grid: "showGrid",
      xaxisnumbers: "xAxisNumbers",
      yaxisnumbers: "yAxisNumbers",
      degreemode: "degreeMode"
    };
    options[mappedKey[key]] = value as never;
    return;
  }
  throw new Error(`unsupported graph option: ${rawKey}`);
}

function parseEquation(line: string, lineNumber: number): GraphExpression | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;

  const [equation, ...modifiers] = trimmed.split("|").map((part) => part.trim());
  if (!equation) {
    throw new Error(`equation ${lineNumber} is empty; use \\left|x\\right| instead of |x| when adding modifiers`);
  }

  const expression: GraphExpression = { id: `line-${lineNumber}`, latex: equation };
  const restrictions: string[] = [];
  for (const modifier of modifiers) {
    if (!modifier) continue;
    const lower = modifier.toLowerCase();
    if (lower === "hidden") {
      expression.hidden = true;
    } else if (lower.startsWith("label:")) {
      expression.label = modifier.slice("label:".length).trim();
      expression.showLabel = Boolean(expression.label);
    } else if (lower in COLOR_NAMES) {
      expression.color = COLOR_NAMES[lower];
    } else if (lower.startsWith("#") && /^#[0-9a-f]{6}$/i.test(lower)) {
      expression.color = lower;
    } else if (["solid", "dashed", "dotted"].includes(lower)) {
      expression.lineStyle = lower.toUpperCase() as LineStyle;
    } else if (["point", "open", "cross", "square", "plus", "triangle", "diamond", "star"].includes(lower)) {
      expression.pointStyle = lower.toUpperCase() as PointStyle;
    } else {
      restrictions.push(modifier);
    }
  }

  if (restrictions.length > 0) {
    expression.latex += restrictions.map(toRestrictionLatex).join("");
  }
  return expression;
}

function toRestrictionLatex(restriction: string): string {
  const normalized = restriction
    .replaceAll("<=", String.raw`\le `)
    .replaceAll(">=", String.raw`\ge `)
    .replaceAll("<", String.raw`\lt `)
    .replaceAll(">", String.raw`\gt `);
  return String.raw`\left\{${normalized}\right\}`;
}

function parseFiniteNumber(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${name} must be a finite number`);
  }
  return parsed;
}

function clampNumber(value: string, fallback: number, minimum: number, maximum: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(minimum, Math.min(maximum, Math.round(parsed)));
}

function parseBoolean(value: string, name: string): boolean {
  if (value.trim().toLowerCase() === "true") return true;
  if (value.trim().toLowerCase() === "false") return false;
  throw new Error(`${name} must be true or false`);
}

function createToken(): string {
  return `draw-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isExpressionSyncMessage(value: unknown): value is ExpressionSyncMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<ExpressionSyncMessage>;
  return message.type === "desmos-interactive-sync"
    && typeof message.token === "string"
    && Array.isArray(message.expressions)
    && message.expressions.every(isGraphExpression);
}

function isGraphExpression(value: unknown): value is GraphExpression {
  if (!value || typeof value !== "object") return false;
  const expression = value as Partial<GraphExpression>;
  return typeof expression.id === "string" && typeof expression.latex === "string";
}

function replaceExpressionsInMarkdown(content: string, render: GraphRender, expressions: GraphExpression[]): string {
  return replaceGraphBlockInMarkdown(content, render, (body) => {
    const lines = body.split("\n");
    const divider = lines.findIndex((line) => line.trim() === "---");
    const options = divider === -1 ? [] : lines.slice(0, divider + 1);
    const comments = (divider === -1 ? lines : lines.slice(divider + 1))
      .filter((line) => line.trim().startsWith("#"));
    return [...options, ...comments, ...expressions.map(graphExpressionToSource)].join("\n");
  });
}

function graphExpressionToSource(expression: GraphExpression): string {
  const modifiers: string[] = [];
  if (expression.hidden) modifiers.push("hidden");
  if (expression.color) {
    const color = Object.entries(COLOR_NAMES).find(([, hex]) => hex.toLowerCase() === expression.color?.toLowerCase());
    modifiers.push(color ? color[0] : expression.color);
  }
  if (expression.lineStyle && expression.lineStyle !== "SOLID") modifiers.push(expression.lineStyle.toLowerCase());
  if (expression.pointStyle && expression.pointStyle !== "POINT") modifiers.push(expression.pointStyle.toLowerCase());
  if (expression.showLabel && expression.label) modifiers.push(`label:${expression.label}`);
  return modifiers.length > 0 ? `${expression.latex}|${modifiers.join("|")}` : expression.latex;
}

function replaceGraphBlockInMarkdown(content: string, render: GraphRender, updateBody: (body: string) => string): string {
  const lineEnding = content.includes("\r\n") ? "\r\n" : "\n";
  const normalized = content.replace(/\r\n/g, "\n");
  const expected = render.source.replace(/\r\n/g, "\n").replace(/\n$/, "");
  const blockPattern = /(^[ \t]*```desmos-interactive[^\n]*\n)([\s\S]*?)(^[ \t]*```[ \t]*$)/gm;
  const candidates: Array<{ index: number; opening: string; body: string }> = [];
  const matchingCandidates: Array<{ index: number; opening: string; body: string }> = [];
  let match: RegExpExecArray | null;
  while ((match = blockPattern.exec(normalized)) !== null) {
    const body = match[2].replace(/\n$/, "");
    const candidate = { index: match.index, opening: match[1], body: match[2] };
    candidates.push(candidate);
    if (body === expected) matchingCandidates.push(candidate);
  }
  if (candidates.length === 0) {
    throw new Error("the graph block is no longer available");
  }

  const section = render.context.getSectionInfo(render.element);
  const target = (matchingCandidates.length > 0 ? matchingCandidates : candidates).sort((first, second) => {
    if (!section) return first.index - second.index;
    const firstLine = normalized.slice(0, first.index).split("\n").length - 1;
    const secondLine = normalized.slice(0, second.index).split("\n").length - 1;
    return Math.abs(firstLine - section.lineStart) - Math.abs(secondLine - section.lineStart);
  })[0];
  const bodyStart = target.index + target.opening.length;
  const bodyEnd = bodyStart + target.body.length;
  const body = target.body.replace(/\n$/, "");
  const updated = updateBody(body);
  const replacement = `${updated}${target.body.endsWith("\n") ? "\n" : ""}`;
  const result = normalized.slice(0, bodyStart) + replacement + normalized.slice(bodyEnd);
  return lineEnding === "\r\n" ? result.replace(/\n/g, "\r\n") : result;
}

function createFrameDocument(payload: GraphPayload): string {
  const encoded = encodePayload(payload);
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body,#graph-shell,#calculator{width:100%;height:100%;margin:0;overflow:hidden;background:#fff}
#graph-shell{position:relative;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.error{padding:14px;font:14px system-ui;color:#b42318}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
</style></head>
<body><div id="graph-shell"><div id="calculator"></div></div><script>
const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("${encoded}"), character => character.charCodeAt(0))));
const graphShell = document.getElementById("graph-shell");
const mount = document.getElementById("calculator");
const messages = payload.language === "zh" ? {
  startupError: "无法启动 Desmos：", loadError: "无法加载 Desmos API。请检查网络连接和 API 密钥。"
} : {
  startupError: "Unable to start Desmos: ", loadError: "Unable to load the Desmos API. Check your internet connection and API key."
};
const script = document.createElement("script");
script.src = payload.apiUrl;
script.async = true;
script.onload = () => {
  try {
    const calculator = Desmos.GraphingCalculator(mount, {
      expressions: payload.options.expressions,
      expressionsCollapsed: true,
      keypad: payload.options.keypad,
      zoomButtons: payload.options.zoomButtons,
      lockViewport: payload.options.lockViewport,
      showGrid: payload.options.showGrid,
      xAxisNumbers: payload.options.xAxisNumbers,
      yAxisNumbers: payload.options.yAxisNumbers,
      degreeMode: payload.options.degreeMode
    });
    calculator.setMathBounds({ left: payload.options.left, right: payload.options.right, top: payload.options.top, bottom: payload.options.bottom });
    if (payload.state) calculator.setState(payload.state);
    else payload.expressions.forEach(expression => calculator.setExpression(expression));
    window.addEventListener("resize", () => calculator.resize());
    installMarkdownSync(calculator);
  } catch (error) {
    mount.className = "error";
    mount.textContent = messages.startupError + error.message;
  }
};
script.onerror = () => { mount.className = "error"; mount.textContent = messages.loadError; };
document.head.appendChild(script);

function installMarkdownSync(calculator) {
  const canPersist = payload.drawing && payload.drawing.canPersist;
  if (!canPersist) return;

  let syncTimer = null;
  let pendingExpressions = null;
  let pointerInsideGraph = false;

  calculator.observeEvent("change.markdown-sync", (_eventName, event) => {
    if (event && event.isUserInitiated) queueExpressionSync();
  });
  graphShell.addEventListener("pointerenter", () => {
    pointerInsideGraph = true;
    if (syncTimer !== null) window.clearTimeout(syncTimer);
  });
  graphShell.addEventListener("pointerleave", () => {
    pointerInsideGraph = false;
    schedulePendingSync(500);
  });
  graphShell.addEventListener("focusout", () => window.setTimeout(() => schedulePendingSync(500), 0));
  window.addEventListener("blur", () => flushExpressionSync(true));

  function queueExpressionSync() {
    pendingExpressions = calculator.getExpressions()
      .filter((expression) => typeof expression.id === "string" && typeof expression.latex === "string")
      .map((expression) => ({
        id: expression.id,
        latex: expression.latex,
        color: expression.color,
        hidden: expression.hidden,
        showLabel: expression.showLabel,
        label: expression.label,
        lineStyle: expression.lineStyle,
        pointStyle: expression.pointStyle
      }));
    schedulePendingSync(700);
  }

  function schedulePendingSync(delay) {
    if (!pendingExpressions || pointerInsideGraph || graphShell.contains(document.activeElement)) return;
    if (syncTimer !== null) window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => flushExpressionSync(false), delay);
  }

  function flushExpressionSync(force) {
    if (syncTimer !== null) window.clearTimeout(syncTimer);
    syncTimer = null;
    if (!pendingExpressions || (!force && (pointerInsideGraph || graphShell.contains(document.activeElement)))) return;
    const expressions = pendingExpressions;
    pendingExpressions = null;
    parent.postMessage({ type: "desmos-interactive-sync", token: payload.drawing.token, expressions }, "*");
  }
}

function installDrawingTools(calculator) {
  const canPersist = payload.drawing && payload.drawing.canPersist;
  let drawing = false;
  let phase = "idle";
  let selectedId = null;
  let start = null;
  let end = null;
  let control = null;
  let dragging = null;
  let syncTimer = null;
  let pendingExpressions = null;
  let pointerInsideGraph = false;

  if (!canPersist) {
    drawStart.disabled = true;
    setStatus(messages.snapshotReadOnly);
    return;
  }

  calculator.observe("selectedExpressionId.draw-tools", () => {
    selectedId = selectedExpressionId();
    if (!drawing) hideStatus();
  });
  calculator.observeEvent("change.markdown-sync", (_eventName, event) => {
    if (event && event.isUserInitiated) queueExpressionSync();
  });
  calculator.observe("graphpaperBounds.draw-tools", () => {
    renderPreview();
    positionDrawingControls();
  });
  window.addEventListener("resize", positionDrawingControls);
  graphShell.addEventListener("pointerenter", () => {
    pointerInsideGraph = true;
    if (syncTimer !== null) window.clearTimeout(syncTimer);
  });
  graphShell.addEventListener("pointerleave", () => {
    pointerInsideGraph = false;
    schedulePendingSync(500);
  });
  graphShell.addEventListener("focusout", () => window.setTimeout(() => schedulePendingSync(500), 0));
  window.addEventListener("blur", () => flushExpressionSync(true));
  requestAnimationFrame(positionDrawingControls);

  drawStart.addEventListener("click", () => {
    selectedId = selectedExpressionId();
    if (!selectedId) {
      setStatus(messages.selectFromList);
      return;
    }
    drawing = true;
    phase = "start";
    start = null;
    end = null;
    control = null;
    overlay.style.pointerEvents = "auto";
    drawStart.disabled = true;
    drawStart.classList.add("is-active");
    drawStart.setAttribute("aria-pressed", "true");
    drawCancel.hidden = false;
    drawSave.hidden = true;
    drawSave.disabled = true;
    setStatus(messages.doubleClickStart);
    renderPreview();
  });

  drawCancel.addEventListener("click", resetDrawing);
  drawSave.addEventListener("click", () => {
    if (phase !== "bend" || !start || !end || !control || !selectedId) return;
    drawSave.disabled = true;
    setStatus(messages.saving);
    parent.postMessage({ type: "desmos-interactive-save", token: payload.drawing.token, expressionId: selectedId, start, end, control }, "*");
  });

  overlay.addEventListener("dblclick", (event) => {
    if (!drawing || phase !== "start" || !insideGraph(event)) return;
    event.preventDefault();
    event.stopPropagation();
    start = mathPoint(event);
    phase = "endpoint";
    setStatus(messages.dragEndpoint);
    renderPreview();
  });

  overlay.addEventListener("pointerdown", (event) => {
    if (!drawing || !insideGraph(event)) return;
    if (phase === "endpoint" && start) {
      end = mathPoint(event);
      control = midpoint(start, end);
      dragging = "endpoint";
    } else if (phase === "bend" && control && isNearControl(event)) {
      dragging = "control";
    } else {
      return;
    }
    overlay.setPointerCapture(event.pointerId);
    event.preventDefault();
    renderPreview();
  });

  overlay.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    if (dragging === "endpoint") {
      end = mathPoint(event);
      control = midpoint(start, end);
      setStatus(messages.releaseEndpoint);
    } else {
      control = mathPoint(event);
      setStatus(messages.adjustBend);
    }
    renderPreview();
  });

  overlay.addEventListener("pointerup", (event) => {
    if (!dragging) return;
    if (dragging === "endpoint") {
      end = mathPoint(event);
      if (Math.hypot(end.x - start.x, end.y - start.y) < .04) {
        end = null;
        control = null;
        setStatus(messages.endpointTooClose);
      } else {
        control = midpoint(start, end);
        phase = "bend";
        drawSave.hidden = false;
        drawSave.disabled = false;
        setStatus(messages.adjustThenSave);
      }
    } else {
      control = mathPoint(event);
      drawSave.hidden = false;
      drawSave.disabled = false;
      setStatus(messages.bendAdjusted);
    }
    dragging = null;
    if (overlay.hasPointerCapture(event.pointerId)) overlay.releasePointerCapture(event.pointerId);
    renderPreview();
  });

  window.addEventListener("message", (event) => {
    const result = event.data;
    if (!result || result.token !== payload.drawing.token) return;
    if (result.type === "desmos-interactive-save-result") {
      if (result.ok) {
        calculator.setExpression({ id: selectedId, latex: result.latex });
        resetDrawing();
        setStatus(messages.saved);
      } else {
        drawSave.disabled = false;
        setStatus(messages.unableToSave + result.message);
      }
    } else if (result.type === "desmos-interactive-sync-result" && !result.ok) {
      setStatus(messages.unableToSave + result.message);
    }
  });

  function resetDrawing() {
    drawing = false;
    phase = "idle";
    start = null;
    end = null;
    control = null;
    dragging = null;
    overlay.style.pointerEvents = "none";
    overlay.replaceChildren();
    drawStart.disabled = false;
    drawStart.classList.remove("is-active");
    drawStart.setAttribute("aria-pressed", "false");
    drawSave.disabled = true;
    drawSave.hidden = true;
    drawCancel.hidden = true;
    hideStatus();
  }

  function setStatus(text) {
    drawStatus.textContent = text;
    drawStatus.hidden = false;
  }

  function hideStatus() {
    drawStatus.hidden = true;
  }

  function positionDrawingControls() {
    const mountRect = mount.getBoundingClientRect();
    const nativeButtons = Array.from(mount.querySelectorAll("button"))
      .map((button) => button.getBoundingClientRect())
      .filter((rect) => rect.width >= 36 && rect.height >= 36 && rect.left >= mountRect.right - 120 && rect.right <= mountRect.right + 2 && rect.top >= mountRect.top && rect.bottom <= mountRect.bottom);
    const controlSize = nativeButtons.length > 0
      ? Math.max(44, Math.min(72, Math.round(Math.max(...nativeButtons.map((rect) => rect.height)))))
      : 56;
    const nativeTop = nativeButtons.length > 0 ? Math.min(...nativeButtons.map((rect) => rect.top - mountRect.top)) : 12;
    const detectedBottom = nativeButtons.length > 0 ? Math.max(...nativeButtons.map((rect) => rect.bottom - mountRect.top)) : nativeTop + controlSize;
    const expectedBottom = nativeTop + controlSize * (payload.options.zoomButtons ? 4 : 1) + (payload.options.zoomButtons ? 8 : 0);
    const nativeBottom = Math.max(detectedBottom, expectedBottom);
    const top = Math.max(8, Math.min(nativeBottom + 8, mount.clientHeight - controlSize - 8));
    drawControls.style.setProperty("--draw-control-size", controlSize + "px");
    drawControls.style.top = top + "px";
  }

  function selectedExpressionId() {
    const id = calculator.selectedExpressionId;
    return typeof id === "string" && calculator.getExpressions().some((expression) => expression.id === id && typeof expression.latex === "string") ? id : null;
  }

  function queueExpressionSync() {
    pendingExpressions = calculator.getExpressions()
      .filter((expression) => typeof expression.id === "string" && typeof expression.latex === "string")
      .map((expression) => ({
        id: expression.id,
        latex: expression.latex,
        color: expression.color,
        hidden: expression.hidden,
        showLabel: expression.showLabel,
        label: expression.label,
        lineStyle: expression.lineStyle,
        pointStyle: expression.pointStyle
      }));
    schedulePendingSync(700);
  }

  function schedulePendingSync(delay) {
    if (!pendingExpressions || pointerInsideGraph || graphShell.contains(document.activeElement)) return;
    if (syncTimer !== null) window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => flushExpressionSync(false), delay);
  }

  function flushExpressionSync(force) {
    if (syncTimer !== null) window.clearTimeout(syncTimer);
    syncTimer = null;
    if (!pendingExpressions || (!force && (pointerInsideGraph || graphShell.contains(document.activeElement)))) return;
    const expressions = pendingExpressions;
    pendingExpressions = null;
    parent.postMessage({ type: "desmos-interactive-sync", token: payload.drawing.token, expressions }, "*");
  }

  function mathPoint(event) {
    const rect = mount.getBoundingClientRect();
    return calculator.pixelsToMath({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  }

  function insideGraph(event) {
    const rect = mount.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const bounds = calculator.graphpaperBounds && calculator.graphpaperBounds.pixelCoordinates;
    return bounds && x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
  }

  function isNearControl(event) {
    const point = calculator.mathToPixels(control);
    const rect = mount.getBoundingClientRect();
    return Math.hypot(event.clientX - rect.left - point.x, event.clientY - rect.top - point.y) <= 18;
  }

  function midpoint(first, second) {
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }

  function renderPreview() {
    overlay.replaceChildren();
    if (!start) return;
    const startPixel = calculator.mathToPixels(start);
    appendCircle(startPixel, 7, "#2563eb");
    if (!end) return;
    const endPixel = calculator.mathToPixels(end);
    const controlPixel = calculator.mathToPixels(control);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M " + startPixel.x + " " + startPixel.y + " Q " + controlPixel.x + " " + controlPixel.y + " " + endPixel.x + " " + endPixel.y);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "#2563eb");
    path.setAttribute("stroke-width", "3");
    path.setAttribute("stroke-linecap", "round");
    overlay.appendChild(path);
    const guide = document.createElementNS("http://www.w3.org/2000/svg", "path");
    guide.setAttribute("d", "M " + startPixel.x + " " + startPixel.y + " L " + controlPixel.x + " " + controlPixel.y + " L " + endPixel.x + " " + endPixel.y);
    guide.setAttribute("fill", "none");
    guide.setAttribute("stroke", "#f97316");
    guide.setAttribute("stroke-width", "1.5");
    guide.setAttribute("stroke-dasharray", "5 5");
    overlay.appendChild(guide);
    appendCircle(endPixel, 7, "#2563eb");
    appendCircle(controlPixel, 8, "#f97316");
  }

  function appendCircle(point, radius, fill) {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", point.x);
    circle.setAttribute("cy", point.y);
    circle.setAttribute("r", radius);
    circle.setAttribute("fill", fill);
    circle.setAttribute("stroke", "#ffffff");
    circle.setAttribute("stroke-width", "2");
    overlay.appendChild(circle);
  }
}
</script></body></html>`;
}

function encodePayload(payload: GraphPayload): string {
  const utf8 = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";
  for (const byte of utf8) binary += String.fromCharCode(byte);
  return btoa(binary);
}
