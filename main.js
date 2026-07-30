"use strict";var x=Object.defineProperty;var L=Object.getOwnPropertyDescriptor;var D=Object.getOwnPropertyNames;var N=Object.prototype.hasOwnProperty;var G=(n,e)=>{for(var t in e)x(n,t,{get:e[t],enumerable:!0})},M=(n,e,t,s)=>{if(e&&typeof e=="object"||typeof e=="function")for(let r of D(e))!N.call(n,r)&&r!==t&&x(n,r,{get:()=>e[r],enumerable:!(s=L(e,r))||s.enumerable});return n};var B=n=>M(x({},"__esModule",{value:!0}),n);var Z={};G(Z,{default:()=>f});module.exports=B(Z);var a=require("obsidian"),b="dcb31709b452b1cf9dc26972add0fda6",w={red:"#c74440",blue:"#2d70b3",green:"#388c46",purple:"#6042a6",orange:"#fa7e19",black:"#000000",white:"#ffffff",yellow:"#f9e438",magenta:"#d83b8a",cyan:"#00a6a6"},z={zh:{frameTitle:"\u53EF\u4EA4\u4E92 Desmos \u56FE\u50CF",errorPrefix:"Desmos Interactive\uFF1A",apiKeyWarning:"\u5185\u7F6E\u7684\u5F00\u53D1 API \u5BC6\u94A5\u4EC5\u4F9B\u672C\u5730\u6D4B\u8BD5\u3002\u53D1\u5E03\u5E93\u6216\u63D2\u4EF6\u524D\uFF0C\u8BF7\u6362\u6210\u4F60\u81EA\u5DF1\u7684 Desmos API \u5BC6\u94A5\u3002",apiKeyName:"Desmos API \u5BC6\u94A5",apiKeyDescription:"\u7528\u4E8E\u52A0\u8F7D\u5B98\u65B9\u7684\u4EA4\u4E92\u5F0F Desmos \u8BA1\u7B97\u5668 API\u3002",apiVersionName:"\u8BA1\u7B97\u5668 API \u7248\u672C",graphHeightName:"\u9ED8\u8BA4\u56FE\u50CF\u9AD8\u5EA6",graphHeightDescription:"\u672A\u8BBE\u7F6E height= \u7684\u4EE3\u7801\u5757\u5C06\u4F7F\u7528\u6B64\u50CF\u7D20\u9AD8\u5EA6\u3002",expressionListName:"\u663E\u793A\u8868\u8FBE\u5F0F\u5217\u8868",keypadName:"\u663E\u793A\u952E\u76D8",zoomButtonsName:"\u663E\u793A\u7F29\u653E\u6309\u94AE",insertDemoBlock:"\u5728\u5F53\u524D\u7B14\u8BB0\u672B\u5C3E\u63D2\u5165 Desmos \u4EA4\u4E92\u793A\u4F8B",demoInserted:"\u5DF2\u5728\u7B14\u8BB0\u672B\u5C3E\u63D2\u5165 Desmos \u4EA4\u4E92\u793A\u4F8B"},en:{frameTitle:"Interactive Desmos graph",errorPrefix:"Desmos Interactive: ",apiKeyWarning:"The bundled development API key is intended for local testing. Use your own Desmos API key before distributing a vault or plugin.",apiKeyName:"Desmos API key",apiKeyDescription:"Used to load the official interactive Desmos calculator API.",apiVersionName:"Calculator API version",graphHeightName:"Default graph height",graphHeightDescription:"Height in pixels for blocks without a height= setting.",expressionListName:"Show expression list",keypadName:"Show keypad",zoomButtonsName:"Show zoom buttons",insertDemoBlock:"Insert a Desmos interactive example at the end of this note",demoInserted:"Inserted a Desmos interactive example at the end of this note"}},m={apiKey:b,apiVersion:"1.11",defaultHeight:440,expressions:!0,keypad:!1,zoomButtons:!0},f=class extends a.Plugin{settings=m;renders=new Map;async onload(){this.settings=Object.assign({},m,await this.loadData()),this.addSettingTab(new v(this.app,this)),this.addCommand({id:"insert-demo-block",name:p(this.language(),"insertDemoBlock"),checkCallback:e=>{let t=this.app.workspace.getActiveViewOfType(a.MarkdownView);return t?.file?(e||this.insertDemoBlock(t),!0):!1}}),this.registerDomEvent(window,"message",e=>{this.handleFrameMessage(e)}),this.registerMarkdownCodeBlockProcessor("desmos-interactive",(e,t,s)=>{this.renderGraph(e,t,s)}),this.registerMarkdownCodeBlockProcessor("desmos-live",(e,t,s)=>{this.renderGraph(e,t,s,!0)})}async saveSettings(){await this.saveData(this.settings)}language(){return O()}insertDemoBlock(e){let t=e.editor,s=t.getValue(),r=s.length===0?"":s.endsWith(`
`)?`
`:`

`,i="```desmos-interactive\nleft=-5\nright=5\n---\nx+2\n```\n",l=Math.max(0,t.lineCount()-1);t.replaceRange(`${r}${i}`,{line:l,ch:t.getLine(l).length}),new a.Notice(p(this.language(),"demoInserted"))}renderGraph(e,t,s,r=!1){try{let i=this.parsePayload(e,r),l=this.language(),d=F(),o=!r&&!e.trim().startsWith("{");i.language=l,i.drawing={token:d,canPersist:o};let c=t.createEl("iframe",{cls:"desmos-interactive-frame",attr:{title:p(l,"frameTitle"),sandbox:"allow-scripts"}});c.height=i.options.height.toString(),c.srcdoc=Y(i),this.renders.set(d,{source:e,language:l,context:s,element:t,frame:c,canPersist:o});let u=new a.MarkdownRenderChild(c);u.onunload=()=>this.renders.delete(d),s.addChild(u)}catch(i){let l=i instanceof Error?i.message:String(i);t.createDiv({cls:"desmos-interactive-error",text:`${p(this.language(),"errorPrefix")}${l}`})}}async handleFrameMessage(e){if(W(e.data)){let t=this.renders.get(e.data.token);if(!t||!t.canPersist)return;try{await this.saveExpressions(t,e.data.expressions),t.frame.contentWindow?.postMessage({type:"desmos-interactive-sync-result",token:e.data.token,ok:!0},"*")}catch(s){let r=s instanceof Error?s.message:String(s);t.frame.contentWindow?.postMessage({type:"desmos-interactive-sync-result",token:e.data.token,ok:!1,message:r},"*")}return}}async saveExpressions(e,t){let s=this.app.vault.getAbstractFileByPath(e.context.sourcePath);if(!(s instanceof a.TFile))throw new Error("the source note is no longer available");await this.app.vault.process(s,r=>_(r,e,t))}parsePayload(e,t){let s=e.trim();if(t||s.startsWith("{"))return{apiUrl:this.apiUrl(),language:this.language(),options:this.defaultGraphOptions(),state:R(s)};let{options:r,equations:i}=$(e,this.defaultGraphOptions());if(i.length===0)throw new Error("add at least one equation below the --- separator");return{apiUrl:this.apiUrl(),language:this.language(),options:r,expressions:i}}apiUrl(){let e=this.settings.apiVersion.trim()||m.apiVersion,t=this.settings.apiKey.trim()||b;return`https://www.desmos.com/api/v${encodeURIComponent(e)}/calculator.js?apiKey=${encodeURIComponent(t)}`}defaultGraphOptions(){return{left:-6,right:6,top:6,bottom:-6,height:this.settings.defaultHeight,expressions:this.settings.expressions,keypad:this.settings.keypad,zoomButtons:this.settings.zoomButtons,lockViewport:!1,showGrid:!0,xAxisNumbers:!0,yAxisNumbers:!0,degreeMode:!1}}},v=class extends a.PluginSettingTab{constructor(t,s){super(t,s);this.plugin=s}display(){let{containerEl:t}=this,s=this.plugin.language();t.empty(),t.createEl("p",{text:p(s,"apiKeyWarning")}),new a.Setting(t).setName(p(s,"apiKeyName")).setDesc(p(s,"apiKeyDescription")).addText(r=>r.setValue(this.plugin.settings.apiKey).onChange(async i=>{this.plugin.settings.apiKey=i.trim()||b,await this.plugin.saveSettings()})),new a.Setting(t).setName(p(s,"apiVersionName")).addText(r=>r.setValue(this.plugin.settings.apiVersion).onChange(async i=>{this.plugin.settings.apiVersion=i.trim()||m.apiVersion,await this.plugin.saveSettings()})),new a.Setting(t).setName(p(s,"graphHeightName")).setDesc(p(s,"graphHeightDescription")).addText(r=>r.setValue(String(this.plugin.settings.defaultHeight)).onChange(async i=>{this.plugin.settings.defaultHeight=P(i,m.defaultHeight,180,1400),await this.plugin.saveSettings()})),new a.Setting(t).setName(p(s,"expressionListName")).addToggle(r=>r.setValue(this.plugin.settings.expressions).onChange(async i=>{this.plugin.settings.expressions=i,await this.plugin.saveSettings()})),new a.Setting(t).setName(p(s,"keypadName")).addToggle(r=>r.setValue(this.plugin.settings.keypad).onChange(async i=>{this.plugin.settings.keypad=i,await this.plugin.saveSettings()})),new a.Setting(t).setName(p(s,"zoomButtonsName")).addToggle(r=>r.setValue(this.plugin.settings.zoomButtons).onChange(async i=>{this.plugin.settings.zoomButtons=i,await this.plugin.saveSettings()}))}};function O(){return[a.moment.locale(),window.localStorage.getItem("language"),document.documentElement.lang,navigator.language].some(e=>e?.toLowerCase().startsWith("zh"))?"zh":"en"}function p(n,e){return z[n][e]}function R(n){try{let e=JSON.parse(n);if(e===null||typeof e!="object"||Array.isArray(e))throw new Error("state must be a JSON object");return e}catch(e){let t=e instanceof Error?e.message:String(e);throw new Error(`invalid desmos-live JSON: ${t}`)}}function $(n,e){let t=n.split(/\r?\n/),s=t.findIndex(o=>o.trim()==="---"),r=s===-1?[]:t.slice(0,s),i=s===-1?t:t.slice(s+1),l={...e};for(let o of r){let c=/^\s*([A-Za-z]+)\s*=\s*(.*?)\s*$/.exec(o);if(!c)throw new Error(`invalid graph option: ${o}`);V(l,c[1],c[2])}let d=i.map((o,c)=>U(o,c+1)).filter(o=>o!==null);return{options:l,equations:d}}function V(n,e,t){let s=e.toLowerCase();if(["left","right","top","bottom"].includes(s)){n[s]=K(t,e);return}if(s==="height"){n.height=P(t,n.height,180,1400);return}if(["expressions","keypad","zoombuttons","lockviewport","grid","xaxisnumbers","yaxisnumbers","degreemode"].includes(s)){let r=q(t,e),i={expressions:"expressions",keypad:"keypad",zoombuttons:"zoomButtons",lockviewport:"lockViewport",grid:"showGrid",xaxisnumbers:"xAxisNumbers",yaxisnumbers:"yAxisNumbers",degreemode:"degreeMode"};n[i[s]]=r;return}throw new Error(`unsupported graph option: ${e}`)}function U(n,e){let t=n.trim();if(!t||t.startsWith("#"))return null;let[s,...r]=t.split("|").map(d=>d.trim());if(!s)throw new Error(`equation ${e} is empty; use \\left|x\\right| instead of |x| when adding modifiers`);let i={id:`line-${e}`,latex:s},l=[];for(let d of r){if(!d)continue;let o=d.toLowerCase();o==="hidden"?i.hidden=!0:o.startsWith("label:")?(i.label=d.slice(6).trim(),i.showLabel=!!i.label):o in w?i.color=w[o]:o.startsWith("#")&&/^#[0-9a-f]{6}$/i.test(o)?i.color=o:["solid","dashed","dotted"].includes(o)?i.lineStyle=o.toUpperCase():["point","open","cross","square","plus","triangle","diamond","star"].includes(o)?i.pointStyle=o.toUpperCase():l.push(d)}return l.length>0&&(i.latex+=l.map(H).join("")),i}function H(n){let e=n.replaceAll("<=",String.raw`\le `).replaceAll(">=",String.raw`\ge `).replaceAll("<",String.raw`\lt `).replaceAll(">",String.raw`\gt `);return String.raw`\left\{${e}\right\}`}function K(n,e){let t=Number(n);if(!Number.isFinite(t))throw new Error(`${e} must be a finite number`);return t}function P(n,e,t,s){let r=Number(n);return Number.isFinite(r)?Math.max(t,Math.min(s,Math.round(r))):e}function q(n,e){if(n.trim().toLowerCase()==="true")return!0;if(n.trim().toLowerCase()==="false")return!1;throw new Error(`${e} must be true or false`)}function F(){return`draw-${Date.now()}-${Math.random().toString(36).slice(2)}`}function W(n){if(!n||typeof n!="object")return!1;let e=n;return e.type==="desmos-interactive-sync"&&typeof e.token=="string"&&Array.isArray(e.expressions)&&e.expressions.every(j)}function j(n){if(!n||typeof n!="object")return!1;let e=n;return typeof e.id=="string"&&typeof e.latex=="string"}function _(n,e,t){return X(n,e,s=>{let r=s.split(`
`),i=r.findIndex(o=>o.trim()==="---"),l=i===-1?[]:r.slice(0,i+1),d=(i===-1?r:r.slice(i+1)).filter(o=>o.trim().startsWith("#"));return[...l,...d,...t.map(J)].join(`
`)})}function J(n){let e=[];if(n.hidden&&e.push("hidden"),n.color){let t=Object.entries(w).find(([,s])=>s.toLowerCase()===n.color?.toLowerCase());e.push(t?t[0]:n.color)}return n.lineStyle&&n.lineStyle!=="SOLID"&&e.push(n.lineStyle.toLowerCase()),n.pointStyle&&n.pointStyle!=="POINT"&&e.push(n.pointStyle.toLowerCase()),n.showLabel&&n.label&&e.push(`label:${n.label}`),e.length>0?`${n.latex}|${e.join("|")}`:n.latex}function X(n,e,t){let s=n.includes(`\r
`)?`\r
`:`
`,r=n.replace(/\r\n/g,`
`),i=e.source.replace(/\r\n/g,`
`).replace(/\n$/,""),l=/(^[ \t]*```desmos-interactive[^\n]*\n)([\s\S]*?)(^[ \t]*```[ \t]*$)/gm,d=[],o=[],c;for(;(c=l.exec(r))!==null;){let y=c[2].replace(/\n$/,""),h={index:c.index,opening:c[1],body:c[2]};d.push(h),y===i&&o.push(h)}if(d.length===0)throw new Error("the graph block is no longer available");let u=e.context.getSectionInfo(e.element),g=(o.length>0?o:d).sort((y,h)=>{if(!u)return y.index-h.index;let A=r.slice(0,y.index).split(`
`).length-1,I=r.slice(0,h.index).split(`
`).length-1;return Math.abs(A-u.lineStart)-Math.abs(I-u.lineStart)})[0],S=g.index+g.opening.length,k=S+g.body.length,T=g.body.replace(/\n$/,""),C=`${t(T)}${g.body.endsWith(`
`)?`
`:""}`,E=r.slice(0,S)+C+r.slice(k);return s===`\r
`?E.replace(/\n/g,`\r
`):E}function Y(n){return`<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body,#graph-shell,#calculator{width:100%;height:100%;margin:0;overflow:hidden;background:#fff}
#graph-shell{position:relative;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.error{padding:14px;font:14px system-ui;color:#b42318}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
</style></head>
<body><div id="graph-shell"><div id="calculator"></div></div><script>
const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("${Q(n)}"), character => character.charCodeAt(0))));
const graphShell = document.getElementById("graph-shell");
const mount = document.getElementById("calculator");
const messages = payload.language === "zh" ? {
  startupError: "\u65E0\u6CD5\u542F\u52A8 Desmos\uFF1A", loadError: "\u65E0\u6CD5\u52A0\u8F7D Desmos API\u3002\u8BF7\u68C0\u67E5\u7F51\u7EDC\u8FDE\u63A5\u548C API \u5BC6\u94A5\u3002"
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
</script></body></html>`}function Q(n){let e=new TextEncoder().encode(JSON.stringify(n)),t="";for(let s of e)t+=String.fromCharCode(s);return btoa(t)}
