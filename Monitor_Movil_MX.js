// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// always-run-in-app: false;
// icon-color: deep-blue; icon-glyph: broadcast-tower;

/**
 * Monitor Móvil MX By JBDA · MULTI-CARRIER (AT&T & TELCEL) · v6.0 TOP 1 Edition
 * -----------------------------------------------------------------------------------------
 * Arquitectura Apple HIG + Ventana macOS (Semáforo siempre visible):
 * 1. Calibración vertical milimétrica en Large Dual (4x4 iPhone): elimina recortes en la barra
 *    de título macOS y pie de página sin sacrificar métricas clave.
 * 2. Layout ExtraLarge (4x8 / iPadOS y Preview XL) estilo Centro de Comando: 2 columnas lado a
 *    lado con gráficas semanales de 7 días + Bento Grid inferior consolidado.
 * 3. Motor gráfico responsivo y ligero: anchos dinámicos según pantalla, hairlines nativos sin
 *    DrawContext extra y escala optimizada para respetar el límite de RAM de WidgetKit (~30 MB).
 * 4. Colorimetría semántica Apple HIG: tarjetas neutras por defecto que solo se tintan en
 *    rojo/ámbar cuando hay consumo elevado o saldo crítico (<15%).
 * 5. Deep Linking individual por tarjeta: tocar una línea sincroniza esa línea al instante.
 * 6. Panel de control WebView en vivo (`onStateUpdated`): cero parpadeos ni cierres de ventana,
 *    y corrección de referencias DOM en el menú principal.
 */

// ======================================================
// CONFIGURACIÓN BASE Y CATÁLOGO DE OPERADORES
// ======================================================

const CARRIERS = {
  att: {
    id: "att",
    name: "AT&T",
    shortName: "AT&T",
    portalURL: "https://miattweb.att.com.mx/",
    brandColor: "#009FDB",
    defaultPlan: "Plan AT&T"
  },
  telcel: {
    id: "telcel",
    name: "Telcel",
    shortName: "Telcel",
    portalURL: "https://www.mitelcel.com/mitelcel/login",
    brandColor: "#38BDF8",
    defaultPlan: "Plan Telcel"
  }
};

const APP_CONFIG = {
  appName: "Monitor Móvil MX",
  brandSignature: "JBDA TELECOM MONITOR",
  settingsFileName: "monitor_movil_mx_settings.json",
  notifyStateFileName: "monitor_movil_mx_notify_state.json",
  refreshIntervalMinutes: 60,
  staleWarningMinutes: 180,
  minAutoSyncMinutes: 5,
  keychainPrefix: "MON_MOVIL_MX_",
  dashboardWaitSeconds: 45,
  loginFormWaitSeconds: 15
};

const fm = FileManager.local();
const docsDir = fm.documentsDirectory();
const cacheDir = fm.cacheDirectory();
const settingsPath = fm.joinPath(docsDir, APP_CONFIG.settingsFileName);
const notifyStatePath = fm.joinPath(docsDir, APP_CONFIG.notifyStateFileName);

function getCachePath(lineIndex) {
  return fm.joinPath(docsDir, `monitor_movil_mx_cache_line_${lineIndex}.json`);
}

function getHistoryPath(lineIndex) {
  return fm.joinPath(docsDir, `monitor_movil_mx_history_line_${lineIndex}.json`);
}

function migrateLegacyStorageIfNeeded() {
  try {
    const legacySettingsList = ["mi_att_jbda_settings.json", "miatt_v18_settings.json"];
    for (const oldFile of legacySettingsList) {
      const legacyPath = fm.joinPath(docsDir, oldFile);
      if (!fm.fileExists(settingsPath) && fm.fileExists(legacyPath)) {
        const parsed = JSON.parse(fm.readString(legacyPath));
        parsed.carriers = parsed.carriers || { 1: "att", 2: "att" };
        fm.writeString(settingsPath, JSON.stringify(parsed, null, 2));
        break;
      }
    }

    const legacyNotifyList = ["mi_att_jbda_notify_state.json", "miatt_v18_notify_state.json"];
    for (const oldNotify of legacyNotifyList) {
      const legacyPath = fm.joinPath(docsDir, oldNotify);
      if (!fm.fileExists(notifyStatePath) && fm.fileExists(legacyPath)) {
        fm.writeString(notifyStatePath, fm.readString(legacyPath));
        break;
      }
    }

    for (const idx of [1, 2]) {
      const legacyCaches = [`mi_att_jbda_cache_line_${idx}.json`, `miatt_v18_cache_line_${idx}.json`];
      const newC = getCachePath(idx);
      for (const oldCName of legacyCaches) {
        const oldC = fm.joinPath(docsDir, oldCName);
        if (!fm.fileExists(newC) && fm.fileExists(oldC)) {
          const cData = JSON.parse(fm.readString(oldC));
          cData.carrier = cData.carrier || "att";
          fm.writeString(newC, JSON.stringify(cData, null, 2));
          break;
        }
      }

      const legacyHistories = [`mi_att_jbda_history_line_${idx}.json`, `miatt_v18_history_line_${idx}.json`];
      const newH = getHistoryPath(idx);
      for (const oldHName of legacyHistories) {
        const oldH = fm.joinPath(docsDir, oldHName);
        if (!fm.fileExists(newH) && fm.fileExists(oldH)) {
          fm.writeString(newH, fm.readString(oldH));
          break;
        }
      }

      const oldPrefixes = ["MI_ATT_JBDA_", "MI_ATT_V18_"];
      const newU = `${APP_CONFIG.keychainPrefix}L${idx}_USER`;
      const newP = `${APP_CONFIG.keychainPrefix}L${idx}_PASS`;
      for (const pref of oldPrefixes) {
        const oldU = `${pref}L${idx}_USER`;
        const oldP = `${pref}L${idx}_PASS`;
        if (!Keychain.contains(newU) && Keychain.contains(oldU)) {
          Keychain.set(newU, Keychain.get(oldU));
        }
        if (!Keychain.contains(newP) && Keychain.contains(oldP)) {
          Keychain.set(newP, Keychain.get(oldP));
        }
      }
    }
  } catch (e) {}
}

if (!fm.fileExists(settingsPath)) {
  migrateLegacyStorageIfNeeded();
}

// ======================================================
// SISTEMA DE TEMAS Y PERSONALIZACIÓN (HOMOLOGADO APPLE HIG)
// ======================================================

const THEMES = {
  macos: {
    name: "macOS Sequoia Dark",
    isLight: false,
    bgStart: "#16171A",
    bgEnd: "#1E2024",
    titleBarBg: "#26282E",
    cardBg: "#FFFFFF",
    cardAlpha: 0.055,
    border: "#FFFFFF",
    borderAlpha: 0.09,
    primary: "#0A84FF",
    danger: "#FF453A",
    warning: "#FF9F0A",
    success: "#30D158",
    gradStops: ["#30D158", "#0A84FF", "#FF9F0A", "#FF453A"],
    textMain: "#F5F5F7",
    textSub: "#98989E",
    textMuted: "#636366",
    trackBg: "#2C2E35"
  },
  att: {
    name: "AT&T Azul",
    isLight: false,
    bgStart: "#0B1622",
    bgEnd: "#132336",
    titleBarBg: "#172A40",
    cardBg: "#FFFFFF",
    cardAlpha: 0.06,
    border: "#FFFFFF",
    borderAlpha: 0.10,
    primary: "#00A8E0",
    danger: "#FF453A",
    warning: "#FF9F0A",
    success: "#30D158",
    gradStops: ["#30D158", "#00A8E0", "#FF9F0A", "#FF453A"],
    textMain: "#FFFFFF",
    textSub: "#9FB3C8",
    textMuted: "#6B8299",
    trackBg: "#1E3349"
  },
  telcel: {
    name: "Telcel Azul Profundo",
    isLight: false,
    bgStart: "#061126",
    bgEnd: "#0D234A",
    titleBarBg: "#112C5C",
    cardBg: "#FFFFFF",
    cardAlpha: 0.065,
    border: "#FFFFFF",
    borderAlpha: 0.11,
    primary: "#38BDF8",
    danger: "#FB7185",
    warning: "#FBBF24",
    success: "#34D399",
    gradStops: ["#34D399", "#38BDF8", "#FBBF24", "#FB7185"],
    textMain: "#FFFFFF",
    textSub: "#BAE6FD",
    textMuted: "#7DD3FC",
    trackBg: "#173566"
  },
  oled: {
    name: "OLED Puro",
    isLight: false,
    bgStart: "#000000",
    bgEnd: "#06080B",
    titleBarBg: "#111319",
    cardBg: "#FFFFFF",
    cardAlpha: 0.055,
    border: "#FFFFFF",
    borderAlpha: 0.09,
    primary: "#0A84FF",
    danger: "#FF453A",
    warning: "#FFD60A",
    success: "#30D158",
    gradStops: ["#30D158", "#0A84FF", "#FFD60A", "#FF453A"],
    textMain: "#FFFFFF",
    textSub: "#98989E",
    textMuted: "#5E626A",
    trackBg: "#1A1D24"
  },
  light: {
    name: "macOS Claro",
    isLight: true,
    bgStart: "#F5F5F7",
    bgEnd: "#EAEAEF",
    titleBarBg: "#E2E2E8",
    cardBg: "#FFFFFF",
    cardAlpha: 0.85,
    border: "#000000",
    borderAlpha: 0.07,
    primary: "#007AFF",
    danger: "#FF3B30",
    warning: "#FF9500",
    success: "#28CD41",
    gradStops: ["#28CD41", "#007AFF", "#FF9500", "#FF3B30"],
    textMain: "#1D1D1F",
    textSub: "#6E6E73",
    textMuted: "#86868B",
    trackBg: "#D8D8DF"
  },
  cyber: {
    name: "Cyber Neon",
    isLight: false,
    bgStart: "#0D0B1E",
    bgEnd: "#181236",
    titleBarBg: "#21194A",
    cardBg: "#FFFFFF",
    cardAlpha: 0.06,
    border: "#FFFFFF",
    borderAlpha: 0.11,
    primary: "#00F0FF",
    danger: "#FF2A85",
    warning: "#FFE600",
    success: "#00FF9D",
    gradStops: ["#00FF9D", "#00F0FF", "#FFE600", "#FF2A85"],
    textMain: "#F8FAFC",
    textSub: "#B8B2D8",
    textMuted: "#736B9E",
    trackBg: "#2B215E"
  },
  emerald: {
    name: "Midnight Emerald",
    isLight: false,
    bgStart: "#061612",
    bgEnd: "#0C2922",
    titleBarBg: "#11382F",
    cardBg: "#FFFFFF",
    cardAlpha: 0.06,
    border: "#FFFFFF",
    borderAlpha: 0.10,
    primary: "#10B981",
    danger: "#F43F5E",
    warning: "#F59E0B",
    success: "#34D399",
    gradStops: ["#34D399", "#10B981", "#F59E0B", "#F43F5E"],
    textMain: "#FFFFFF",
    textSub: "#A7D7C5",
    textMuted: "#5C8F7D",
    trackBg: "#153D33"
  }
};

// ======================================================
// ESCALA TIPOGRÁFICA HOMOLOGADA (APPLE HIG)
// ======================================================

const TYPE_SCALE = {
  windowTitle: 11,
  windowTitleCompact: 10,
  cardTitle: 13,
  cardTitleCompact: 11,
  heroValue: 16.5,
  heroValueCompact: 13,
  metricLabel: 10,
  metricValue: 10.5,
  sectionHeader: 8.2,
  bentoTitle: 10.5,
  bentoSub: 9,
  pill: 8.2,
  pillCompact: 7.6,
  footer: 8.8
};

function getTabularFont(size, style = "regular") {
  if (style === "bold") return Font.boldSystemFont(size);
  if (style === "semibold") return Font.semiboldSystemFont(size);
  if (style === "medium") return Font.mediumSystemFont(size);
  try {
    return Font.monospacedDigitSystemFont(size);
  } catch (e) {
    return Font.systemFont(size);
  }
}

function getResponsiveLayoutMetrics() {
  let screenW = 393;
  try {
    const sz = Device.screenSize();
    if (sz && sz.width > 0) screenW = Math.min(sz.width, sz.height);
  } catch (e) {}

  // Ancho efectivo de widget Large/Medium en iPhone según escala de pantalla
  let baseWidgetW = 329;
  if (screenW >= 428) baseWidgetW = 364;      // Pro Max / Plus
  else if (screenW >= 390) baseWidgetW = 338; // Standard 6.1" (14/15/16/17)
  else if (screenW <= 375) baseWidgetW = 318; // Mini / SE

  return {
    screenW,
    baseWidgetW,
    fullBarW: baseWidgetW - 44,
    innerCardBarW: baseWidgetW - 60,
    halfCardBarW: Math.floor((baseWidgetW - 58) / 2),
    smallBarW: Math.floor(baseWidgetW * 0.42),
    xlColBarW: Math.floor((baseWidgetW * 1.92 - 70) / 2)
  };
}

function readSettings() {
  try {
    if (fm.fileExists(settingsPath)) {
      const parsed = JSON.parse(fm.readString(settingsPath));
      parsed.carriers = parsed.carriers || { 1: "att", 2: "att" };
      parsed.aliases = parsed.aliases || { 1: "Línea 1", 2: "Línea 2" };
      parsed.view = parsed.view === "bar" ? "bar" : "ring";
      return parsed;
    }
  } catch (e) {}
  return {
    configured: false,
    lineCount: 1,
    carriers: { 1: "att", 2: "att" },
    aliases: { 1: "Línea 1", 2: "Línea 2" },
    theme: "macos",
    view: "ring",
    accent: null,
    notificationsEnabled: true
  };
}

function saveSettings(settings) {
  try {
    fm.writeString(settingsPath, JSON.stringify(settings, null, 2));
  } catch (e) {}
}

function getLineCarrierId(settings, lineIndex) {
  const c = settings && settings.carriers && settings.carriers[lineIndex];
  return CARRIERS[c] ? c : "att";
}

function matchLineToken(token, saved) {
  const v = (token || "").trim().toLowerCase();
  if (!v) return null;
  if (v === "0" || v === "todas" || v === "ambas" || v === "all" || v === "dual" || v === "1+2") return "todas";
  if (v === "1" || v === "l1" || v === "linea1" || v === "línea1") return "1";
  if (v === "2" || v === "l2" || v === "linea2" || v === "línea2") return "2";

  const a1 = ((saved.aliases && saved.aliases[1]) || "").trim().toLowerCase();
  const a2 = ((saved.aliases && saved.aliases[2]) || "").trim().toLowerCase();
  if (a1 && v === a1) return "1";
  if (a2 && v === a2) return "2";

  if (v === "att" || v === "at&t" || v === "telcel") {
    const normCarrier = v === "at&t" ? "att" : v;
    const c1 = getLineCarrierId(saved, 1);
    const c2 = saved.lineCount === 2 ? getLineCarrierId(saved, 2) : null;
    if (c1 === normCarrier && c2 !== normCarrier) return "1";
    if (c2 === normCarrier && c1 !== normCarrier) return "2";
  }

  if (/^\d{4,10}$/.test(v)) {
    const c1 = readCache(1);
    const c2 = readCache(2);
    if (c2 && c2.phoneNumber && c2.phoneNumber.endsWith(v)) return "2";
    if (c1 && c1.phoneNumber && c1.phoneNumber.endsWith(v)) return "1";
  }
  return null;
}

function resolveVisualConfig() {
  const saved = readSettings();
  const rawParam = (args.widgetParameter || "").trim();
  const hasSecondLineData = saved.lineCount === 2 || hasLineCredentials(2) || readCache(2) !== null;
  const effectiveLineCount = hasSecondLineData ? 2 : 1;

  const cfg = {
    themeKey: saved.theme || "macos",
    view: saved.view === "bar" ? "bar" : "ring",
    customAccent: saved.accent || null,
    lineSelector: effectiveLineCount === 2 ? "todas" : "1",
    forceSingleLarge: false,
    effectiveLineCount
  };

  if (rawParam) {
    const parts = rawParam.split(/[;,|]+/);
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const eqIdx = trimmed.indexOf("=");

      if (eqIdx === -1) {
        const directLine = matchLineToken(trimmed, saved);
        if (directLine) {
          cfg.lineSelector = directLine;
          continue;
        }
        const low = trimmed.toLowerCase();
        if (THEMES[low]) { cfg.themeKey = low; continue; }
        if (low === "barra" || low === "barras" || low === "bar") { cfg.view = "bar"; continue; }
        if (low === "anillo" || low === "ring" || low === "circulo") { cfg.view = "ring"; continue; }
        if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) { cfg.customAccent = trimmed; continue; }
        continue;
      }

      const k = trimmed.slice(0, eqIdx).trim().toLowerCase();
      const rawV = trimmed.slice(eqIdx + 1).trim();
      const v = rawV.toLowerCase();

      if ((k === "tema" || k === "theme") && THEMES[v]) {
        cfg.themeKey = v;
      } else if (k === "vista" || k === "view" || k === "estilo") {
        if (v === "barra" || v === "barras" || v === "bar") cfg.view = "bar";
        if (v === "anillo" || v === "ring" || v === "circulo") cfg.view = "ring";
      } else if (k === "color" || k === "accent") {
        if (/^#[0-9A-Fa-f]{6}$/.test(rawV)) {
          cfg.customAccent = rawV;
        }
      } else if (k === "solo" || k === "only") {
        const parsedLine = matchLineToken(rawV, saved);
        if (parsedLine === "1" || parsedLine === "2") {
          cfg.lineSelector = parsedLine;
          cfg.forceSingleLarge = true;
        }
      } else if (k === "linea" || k === "line" || k === "operador" || k === "carrier") {
        const parsedLine = matchLineToken(rawV, saved);
        if (parsedLine) {
          cfg.lineSelector = parsedLine;
        }
      }
    }
  }

  if (effectiveLineCount !== 2 && cfg.lineSelector === "todas") {
    cfg.lineSelector = "1";
  }

  const baseTheme = Object.assign({}, THEMES[cfg.themeKey] || THEMES.macos);
  if (cfg.customAccent) {
    baseTheme.primary = cfg.customAccent;
  }

  return {
    ...cfg,
    theme: baseTheme,
    settings: saved
  };
}

// ======================================================
// UTILIDADES GENERALES, SF SYMBOLS Y PERSISTENCIA
// ======================================================

function sleep(seconds) {
  return new Promise(resolve => Timer.schedule(seconds, false, resolve));
}

function getLocalDateKey(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatGB(value) {
  return Number.isFinite(Number(value)) ? Number(value).toFixed(2) : "--";
}

function formatGBShort(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "--";
  return num >= 100 ? num.toFixed(0) : num.toFixed(1);
}

function formatTime(value) {
  const date = new Date(value);
  if (isNaN(date.getTime())) return "--:--";
  return date.toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
}

function formatDateShort(value) {
  const date = new Date(value);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short"
  });
}

function formatCutDateLabel(rawDateStr, daysLeft, baseIso) {
  let raw = (rawDateStr || "").replace(/\s+20\d{2}$/, "").trim();
  if (raw) {
    raw = raw.replace(/-/g, " ").replace(/\s+/g, " ");
    return raw.replace(/\b([a-zA-ZáéíóúÁÉÍÓÚñÑ])([a-zA-ZáéíóúÁÉÍÓÚñÑ]*)/g, (_, first, rest) => first.toUpperCase() + rest.toLowerCase());
  }
  if (daysLeft !== null && daysLeft !== undefined && Number.isFinite(Number(daysLeft))) {
    const baseDate = baseIso ? new Date(baseIso) : new Date();
    const validBase = isNaN(baseDate.getTime()) ? new Date() : baseDate;
    const estD = new Date(validBase.getFullYear(), validBase.getMonth(), validBase.getDate() + Number(daysLeft));
    const formatted = estD.toLocaleDateString("es-MX", { day: "2-digit", month: "short" }).replace(/[.-]/g, " ").replace(/\s+/g, " ").trim();
    return formatted.replace(/\b([a-zA-ZáéíóúÁÉÍÓÚñÑ])([a-zA-ZáéíóúÁÉÍÓÚñÑ]*)/g, (_, first, rest) => first.toUpperCase() + rest.toLowerCase());
  }
  return "";
}

function minutesSince(isoString) {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return 9999;
  return Math.floor((Date.now() - d.getTime()) / 60000);
}

function maskPhone(phone) {
  if (!phone || phone.length < 4) return "";
  return `••${phone.slice(-4)}`;
}

function sanitizePlanName(rawPlan, fallback) {
  if (!rawPlan || /todos\s+los\s+derechos/i.test(rawPlan)) {
    return fallback || "Plan Móvil";
  }
  return rawPlan;
}

function createSFSymbolImage(symbolName, size, weight = "semibold") {
  try {
    const sym = SFSymbol.named(symbolName);
    if (!sym) return null;
    if (weight === "bold") sym.applyFont(Font.boldSystemFont(size));
    else if (weight === "semibold") sym.applyFont(Font.semiboldSystemFont(size));
    else if (weight === "medium") sym.applyFont(Font.mediumSystemFont(size));
    else sym.applyFont(Font.systemFont(size));
    return sym.image;
  } catch (e) {
    return null;
  }
}

function addInlineSymbol(parentStack, symbolName, size, tintHex, weight = "semibold") {
  const imgData = createSFSymbolImage(symbolName, size, weight);
  if (imgData) {
    const img = parentStack.addImage(imgData);
    img.imageSize = new Size(size, size);
    if (tintHex) img.tintColor = new Color(tintHex);
    img.resizable = true;
    return img;
  }
  return null;
}

function addNativeHairline(parentStack, colorHex, alpha) {
  const line = parentStack.addStack();
  line.size = new Size(0, 0.5);
  line.backgroundColor = new Color(colorHex, alpha);
  const filler = line.addStack();
  filler.addSpacer();
  return line;
}

function readCache(lineIndex = 1) {
  try {
    const path = getCachePath(lineIndex);
    if (!fm.fileExists(path)) return null;
    const data = JSON.parse(fm.readString(path));
    if (
      !data ||
      !Number.isFinite(Number(data.totalGB)) ||
      !Number.isFinite(Number(data.consumedGB)) ||
      !Number.isFinite(Number(data.availableGB))
    ) {
      return null;
    }
    return data;
  } catch (error) {
    return null;
  }
}

function saveCache(lineIndex, data) {
  try {
    fm.writeString(getCachePath(lineIndex), JSON.stringify(data, null, 2));
    updateHistory(lineIndex, data);
    return true;
  } catch (error) {
    return false;
  }
}

function updateHistory(lineIndex, data) {
  try {
    const path = getHistoryPath(lineIndex);
    let history = [];
    if (fm.fileExists(path)) {
      history = JSON.parse(fm.readString(path)) || [];
    }
    const todayKey = getLocalDateKey(new Date());
    const idx = history.findIndex(item => item.date === todayKey);
    const entry = {
      date: todayKey,
      consumedGB: Number(data.consumedGB.toFixed(2)),
      availableGB: Number(data.availableGB.toFixed(2)),
      totalGB: Number(data.totalGB.toFixed(2))
    };
    if (idx >= 0) history[idx] = entry;
    else history.push(entry);

    if (history.length > 35) history = history.slice(history.length - 35);
    fm.writeString(path, JSON.stringify(history, null, 2));
  } catch (e) {}
}

function readHistory(lineIndex = 1) {
  try {
    const path = getHistoryPath(lineIndex);
    if (!fm.fileExists(path)) return [];
    return JSON.parse(fm.readString(path)) || [];
  } catch (e) {
    return [];
  }
}

// ======================================================
// GESTIÓN MULTI-LÍNEA DE CREDENCIALES (KEYCHAIN)
// ======================================================

function getLineKeys(lineIndex) {
  return {
    userKey: `${APP_CONFIG.keychainPrefix}L${lineIndex}_USER`,
    passKey: `${APP_CONFIG.keychainPrefix}L${lineIndex}_PASS`
  };
}

function hasLineCredentials(lineIndex) {
  const { userKey, passKey } = getLineKeys(lineIndex);
  return Keychain.contains(userKey) && Keychain.contains(passKey);
}

function getLineCredentials(lineIndex) {
  if (!hasLineCredentials(lineIndex)) return null;
  const { userKey, passKey } = getLineKeys(lineIndex);
  return {
    username: Keychain.get(userKey),
    password: Keychain.get(passKey)
  };
}

function removeLineData(lineIndex) {
  const { userKey, passKey } = getLineKeys(lineIndex);
  if (Keychain.contains(userKey)) Keychain.remove(userKey);
  if (Keychain.contains(passKey)) Keychain.remove(passKey);
  const cPath = getCachePath(lineIndex);
  const hPath = getHistoryPath(lineIndex);
  if (fm.fileExists(cPath)) fm.remove(cPath);
  if (fm.fileExists(hPath)) fm.remove(hPath);
}

// ======================================================
// ADAPTADORES MODULARES POR OPERADOR (PATRÓN STRATEGY)
// ======================================================

const toGB = (numStr, unitStr) => {
  const val = parseFloat(String(numStr).replace(",", "."));
  if (!Number.isFinite(val)) return 0;
  return String(unitStr || "GB").toUpperCase() === "MB" ? val / 1024 : val;
};

const CARRIER_ADAPTERS = {
  att: {
    async inspectState(webView) {
      return await webView.evaluateJavaScript(
        `(() => {
          const visible = el => {
            const style = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
          };
          const body = document.body ? document.body.innerText : "";
          const normalized = body.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/\\s+/g, " ").toLowerCase();
          const authError = /contrasena\\s+incorrecta|usuario\\s+o\\s+contrasena|credenciales\\s+invalidas|cuenta\\s+bloqueada|datos\\s+incorrectos/.test(normalized);
          const pageTitle = (document.title || "").toLowerCase();
          const dashboardTitle = pageTitle.includes("mi at&t web") && pageTitle.includes("dashboard");
          const hasUsageData =
            /has?\\s+consumido\\s+[\\d.,]+\\s*(?:gb|mb)\\s+de\\s+[\\d.,]+\\s*(?:gb|mb)/i.test(normalized) ||
            /total\\s+saldo\\s+internet\\s*:?\\s*[\\d.,]+\\s*(?:gb|mb)/i.test(normalized) ||
            /[\\d.,]+\\s*(?:gb|mb)\\s*disponible/i.test(normalized) ||
            (/disponible\\s+[\\d.,]+\\s*(?:gb|mb)/i.test(normalized) && /consumido\\s+[\\d.,]+\\s*(?:gb|mb)/i.test(normalized));
          const hasAccountMarkers =
            (normalized.includes("mi plan") || normalized.includes("tu saldo es") || normalized.includes("tu plan actual es") || normalized.includes("servicios adicionales")) &&
            (normalized.includes("total saldo internet") || normalized.includes("consumido") || normalized.includes("disponible"));
          const hasDashboard = hasUsageData || (dashboardTitle && hasAccountMarkers);
          const passwordFields = Array.from(document.querySelectorAll('input[type="password"]')).filter(visible);
          return { hasDashboard, hasPassword: passwordFields.length > 0, authError };
        })();`
      );
    },

    async inspectDashboard(webView) {
      return await webView.evaluateJavaScript(
        `(() => {
          const selectors = ["app-my-plan", "app-progress-guage", "app-progress-bar", "app-balance", "app-social-networks"];
          const componentTexts = [];
          const addText = value => {
            if (value === null || value === undefined) return;
            const clean = String(value).replace(/\\s+/g, " ").trim();
            if (clean && !componentTexts.includes(clean)) componentTexts.push(clean);
          };
          for (const selector of selectors) {
            for (const node of document.querySelectorAll(selector)) {
              addText(node.innerText || node.textContent || "");
              node.querySelectorAll("svg text, svg tspan").forEach(el => addText(el.textContent));
              node.querySelectorAll("[aria-label], [title], [data-value], [data-label]").forEach(el => {
                addText(el.getAttribute("aria-label"));
                addText(el.getAttribute("title"));
                addText(el.getAttribute("data-value"));
                addText(el.getAttribute("data-label"));
              });
            }
          }
          const planCandidates = [];
          for (const pNode of document.querySelectorAll("app-my-plan")) {
            pNode.querySelectorAll("h1, h2, h3, h4, .plan-name, .title, strong, span").forEach(el => {
              const txt = (el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim();
              if (txt && txt.length >= 4 && txt.length <= 60 && !/^(mi plan|total saldo|has consumido|internet|disponible|corte)/i.test(txt)) {
                if (!planCandidates.includes(txt)) planCandidates.push(txt);
              }
            });
          }
          return {
            componentText: componentTexts.join("\\n"),
            bodyText: document.body ? (document.body.innerText || "").substring(0, 20000) : "",
            planCandidates,
            timestamp: new Date().toISOString()
          };
        })();`
      );
    },

    extractMetrics(findInSources, bodyText, componentText, timestamp) {
      let consumedGB = null, totalGB = null, availableGB = null, daysLeft = null;

      const consumption = findInSources(/has?\s+consumido\s+([\d.,]+)\s*(GB|MB)\s+de\s+([\d.,]+)\s*(GB|MB)/i);
      if (consumption) {
        consumedGB = toGB(consumption[1], consumption[2]);
        totalGB = toGB(consumption[3], consumption[4]);
      }
      if (totalGB === null) {
        const total = findInSources(/total\s+saldo\s+internet\s*:?\s*([\d.,]+)\s*(GB|MB)/i);
        if (total) totalGB = toGB(total[1], total[2]);
      }
      const available = findInSources(/([\d.,]+)\s*(GB|MB)\s*disponible(?:s)?/i);
      if (available) availableGB = toGB(available[1], available[2]);

      if (consumedGB === null || availableGB === null) {
        const combinedSource = bodyText || componentText;
        const availMatches = Array.from(combinedSource.matchAll(/disponible\s*:?[\s\u00A0]+([\d.,]+)\s*(GB|MB)/gi));
        const consMatches = Array.from(combinedSource.matchAll(/consumido\s*:?[\s\u00A0]+([\d.,]+)\s*(GB|MB)/gi));
        if (availMatches.length > 0 && availableGB === null) {
          availableGB = availMatches.reduce((acc, m) => acc + toGB(m[1], m[2]), 0);
        }
        if (consMatches.length > 0 && consumedGB === null) {
          consumedGB = consMatches.reduce((acc, m) => acc + toGB(m[1], m[2]), 0);
        }
      }

      const days =
        findInSources(/(?:restan|quedan|faltan)?[\s\u00A0]*(\d+)[\s\u00A0]*d[ií]as?[\s\u00A0]*(?:para|de)[\s\u00A0]*(?:tu[\s\u00A0]*)?(?:corte|ciclo|vigencia)/i) ||
        findInSources(/corte[\s\u00A0]*(?:en|:)?[\s\u00A0]*(\d+)[\s\u00A0]*d[ií]as?/i) ||
        findInSources(/\(\s*restan[\s\u00A0]*(\d+)[\s\u00A0]*d[ií]as?\s*\)/i);
      if (days) daysLeft = parseInt(days[1], 10);

      const cutMatch =
        findInSources(/expira\s+el[\s\u00A0]+(\d{1,2}\s+[a-zA-Z]{3,10}(?:\s+\d{4})?)/i) ||
        findInSources(/(?:fecha\s+de\s+corte|corte\s+el)\s*:?\s*(\d{1,2}\s+de\s+[a-zA-Z]+|\d{2}\/\d{2}\/\d{2,4})/i);
      const cutDateText = formatCutDateLabel(cutMatch ? cutMatch[1] : "", daysLeft, timestamp);

      return { consumedGB, totalGB, availableGB, daysLeft, cutDateText };
    }
  },

  telcel: {
    async inspectState(webView) {
      return await webView.evaluateJavaScript(
        `(() => {
          const visible = el => {
            const style = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
          };
          const body = document.body ? document.body.innerText : "";
          const normalized = body.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/\\s+/g, " ").toLowerCase();
          const authError = /contrasena\\s+incorrecta|usuario\\s+o\\s+contrasena|credenciales\\s+invalidas|cuenta\\s+bloqueada|numero\\s+o\\s+contrasena/.test(normalized);
          const passwordFields = Array.from(document.querySelectorAll('input[type="password"]')).filter(visible);
          const hasLoginForm = passwordFields.length > 0;
          const hasUsageData =
            /(?:disponibles?|restantes?)\\s*:?\\s*[\\d.,]+\\s*(?:gb|mb)/i.test(normalized) ||
            /[\\d.,]+\\s*(?:gb|mb)\\s*(?:disponibles?|restantes?)/i.test(normalized) ||
            (/consumidos?\\s*:?\\s*[\\d.,]+\\s*(?:gb|mb)/i.test(normalized) && /de\\s+[\\d.,]+\\s*(?:gb|mb)/i.test(normalized));
          const hasTelcelMarkers =
            (normalized.includes("mi telcel") || normalized.includes("mi plan") || normalized.includes("saldo amigo") || normalized.includes("resumen")) &&
            (normalized.includes("mb") || normalized.includes("gb"));
          const hasDashboard = !hasLoginForm && hasUsageData && hasTelcelMarkers;
          return { hasDashboard, hasPassword: hasLoginForm, authError };
        })();`
      );
    },

    async inspectDashboard(webView) {
      return await webView.evaluateJavaScript(
        `(() => {
          const componentTexts = [];
          const addText = value => {
            if (value === null || value === undefined) return;
            const clean = String(value).replace(/\\s+/g, " ").trim();
            if (clean && !componentTexts.includes(clean)) componentTexts.push(clean);
          };
          document.querySelectorAll("[class*='plan'], [class*='saldo'], [class*='internet'], [class*='datos'], [class*='consumo']").forEach(node => {
            addText(node.innerText || node.textContent || "");
          });
          const planCandidates = [];
          document.querySelectorAll("h1, h2, h3, [class*='plan-name'], [class*='nombre-plan']").forEach(el => {
            const txt = (el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim();
            if (txt && txt.length >= 4 && txt.length <= 60 && /telcel|max|sin\\s*l[ií]mite|amigo|internet|plan/i.test(txt)) {
              if (!planCandidates.includes(txt)) planCandidates.push(txt);
            }
          });
          return {
            componentText: componentTexts.join("\\n"),
            bodyText: document.body ? (document.body.innerText || "").substring(0, 25000) : "",
            planCandidates,
            timestamp: new Date().toISOString()
          };
        })();`
      );
    },

    extractMetrics(findInSources, bodyText, componentText, timestamp) {
      let consumedGB = null, totalGB = null, availableGB = null, daysLeft = null;

      const availTelcel =
        findInSources(/([\d.,]+)\s*(GB|MB)\s*(?:disponibles?|restantes?)/i) ||
        findInSources(/(?:disponibles?|restantes?)\s*:?[\s\u00A0]+([\d.,]+)\s*(GB|MB)/i);
      if (availTelcel) availableGB = toGB(availTelcel[1], availTelcel[2]);

      const consTelcel =
        findInSources(/(?:consumidos?|usados?)\s*:?[\s\u00A0]+([\d.,]+)\s*(GB|MB)(?:\s+de\s+([\d.,]+)\s*(GB|MB))?/i) ||
        findInSources(/([\d.,]+)\s*(GB|MB)\s*consumidos?\s+de\s+([\d.,]+)\s*(GB|MB)/i);
      if (consTelcel) {
        consumedGB = toGB(consTelcel[1], consTelcel[2]);
        if (consTelcel[3]) totalGB = toGB(consTelcel[3], consTelcel[4]);
      }

      if (totalGB === null) {
        const totTelcel =
          findInSources(/(?:total|incluidos|bolsa)\s*:?[\s\u00A0]+([\d.,]+)\s*(GB|MB)/i) ||
          findInSources(/de\s+([\d.,]+)\s*(GB|MB)\s*(?:incluidos|totales)/i);
        if (totTelcel) totalGB = toGB(totTelcel[1], totTelcel[2]);
      }

      const daysTelcel =
        findInSources(/(?:restan|quedan|faltan|vigencia)\s*:?[\s\u00A0]*(\d+)[\s\u00A0]*d[ií]as?/i) ||
        findInSources(/(\d+)[\s\u00A0]*d[ií]as?[\s\u00A0]*(?:restantes|para\s+corte|de\s+vigencia)/i);
      if (daysTelcel) daysLeft = parseInt(daysTelcel[1], 10);

      const cutTelcel =
        findInSources(/(?:fecha\s+de\s+corte|corte|vigencia|expira)\s*:?\s*(\d{1,2}\s*(?:de\s+)?[a-zA-Z]{3,10}(?:\s+\d{2,4})?|\d{2}\/\d{2}\/\d{2,4})/i);
      const cutDateText = formatCutDateLabel(cutTelcel ? cutTelcel[1] : "", daysLeft, timestamp);

      return { consumedGB, totalGB, availableGB, daysLeft, cutDateText };
    }
  }
};

function parseDashboardByCarrier(report, meta) {
  const carrierId = meta.carrier || "att";
  const carrierInfo = CARRIERS[carrierId] || CARRIERS.att;
  const adapter = CARRIER_ADAPTERS[carrierId] || CARRIER_ADAPTERS.att;
  const componentText = report.componentText || "";
  const bodyText = report.bodyText || "";

  if (!componentText.trim() && !bodyText.trim()) {
    throw new Error(`No se pudo leer el portal de ${carrierInfo.name}.`);
  }

  const findInSources = regex => (componentText && componentText.match(regex)) || (bodyText && bodyText.match(regex)) || null;
  let { consumedGB, totalGB, availableGB, daysLeft, cutDateText } = adapter.extractMetrics(findInSources, bodyText, componentText, report.timestamp);

  if (availableGB === null && totalGB !== null && consumedGB !== null) {
    availableGB = Math.max(0, totalGB - consumedGB);
  }
  if (consumedGB === null && totalGB !== null && availableGB !== null) {
    consumedGB = Math.max(0, totalGB - availableGB);
  }
  if (totalGB === null && availableGB !== null && consumedGB !== null) {
    totalGB = Number((availableGB + consumedGB).toFixed(2));
  }

  const moneyMatch = findInSources(/(?:saldo\s+actual|saldo\s+disponible|tiempo\s+aire|saldo\s+amigo)\s*:?\s*\$\s*([\d.,]+)/i);
  const cashBalance = moneyMatch ? parseFloat(moneyMatch[1].replace(",", "")) : null;

  const socialMatch = findInSources(/(redes\s+sociales\s+ilimitadas|whatsapp\s+ilimitado)/i);
  const socialStatus = socialMatch ? "Redes Sociales Ilimitadas" : null;

  let planName = carrierInfo.defaultPlan;
  const isValidPlanTitle = txt => {
    if (!txt) return false;
    const t = txt.trim();
    if (t.length < 4 || t.length > 55) return false;
    if (/todos\s+los\s+derechos|aviso\s+de\s+privacidad|t[eé]rminos|condiciones|mi\s+at&t\s+web|mi\s+telcel|dashboard|bienvenido|cerrar\s+sesi[oó]n/i.test(t)) return false;
    if (/^[\d.,\s]+(gb|mb|d[ií]as)?$/i.test(t)) return false;
    return true;
  };

  if (Array.isArray(report.planCandidates)) {
    const best = report.planCandidates.find(c =>
      isValidPlanTitle(c) && /at&t|telcel|max|sin\s*l[ií]mite|amigo|simple|cons[ií]guelo|prepago|black|armalo|[aá]rmalo|empresarial|plan|lite|unlimited/i.test(c)
    ) || report.planCandidates.find(isValidPlanTitle);
    if (best) planName = best;
  }

  if (planName === carrierInfo.defaultPlan) {
    const ctxMatch = findInSources(/(?:mi\s+plan|tu\s+plan)\s*[:\n\r]+\s*([^\n\r]{4,55})/i);
    if (ctxMatch && isValidPlanTitle(ctxMatch[1])) planName = ctxMatch[1].trim();
  }

  if (!Number.isFinite(consumedGB) || !Number.isFinite(totalGB) || !Number.isFinite(availableGB)) {
    throw new Error(`Indicadores de consumo incompletos (${carrierInfo.name}).`);
  }

  if (totalGB <= 0 || consumedGB < 0 || availableGB < 0 || consumedGB > totalGB + 0.05 || availableGB > totalGB + 0.05) {
    throw new Error("Los datos extraídos no superaron la validación.");
  }

  const percentUsed = Math.min(100, Math.max(0, (consumedGB / totalGB) * 100));

  return {
    success: true,
    carrier: carrierId,
    lineIndex: meta.lineIndex,
    alias: meta.alias,
    phoneNumber: meta.phoneNumber,
    planName,
    totalGB,
    consumedGB,
    availableGB,
    percentUsed,
    daysLeft,
    cutDateText,
    cashBalance,
    socialStatus,
    updatedAt: report.timestamp || new Date().toISOString(),
    fromCache: false
  };
}

// ======================================================
// CONTROL DE SESIÓN WEBVIEW Y LOGIN AUTOMATIZADO
// ======================================================

async function inspectLoginForm(webView) {
  return await webView.evaluateJavaScript(
    `(() => {
      const visible = el => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      };
      const allInputs = Array.from(document.querySelectorAll("input")).filter(visible);
      const password = allInputs.find(el => el.type === "password");
      const candidates = allInputs.filter(el => !["password", "hidden", "submit", "button", "checkbox"].includes(el.type));
      const username = candidates.find(el => {
        const info = [el.name, el.id, el.placeholder, el.getAttribute("aria-label"), el.getAttribute("autocomplete")].join(" ").toLowerCase();
        return /tel|phone|numero|número|user|usuario|mobile|username|celular|linea|línea/.test(info);
      }) || candidates[0];
      return { hasPassword: !!password, hasUsername: !!username };
    })();`
  );
}

async function waitForLoginForm(webView, seconds) {
  const start = Date.now();
  while (Date.now() - start < seconds * 1000) {
    const form = await inspectLoginForm(webView);
    if (form.hasPassword && form.hasUsername) return form;
    await sleep(0.6);
  }
  return await inspectLoginForm(webView);
}

async function attemptLogin(webView, credentials) {
  const userJSON = JSON.stringify(credentials.username);
  const passJSON = JSON.stringify(credentials.password);

  return await webView.evaluateJavaScript(
    `(() => {
      const visible = el => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      };
      const inputs = Array.from(document.querySelectorAll("input")).filter(visible);
      const password = inputs.find(el => el.type === "password");
      const candidates = inputs.filter(el => !["password", "hidden", "submit", "button", "checkbox"].includes(el.type));
      const username = candidates.find(el => {
        const info = [el.name, el.id, el.placeholder, el.getAttribute("aria-label"), el.getAttribute("autocomplete")].join(" ").toLowerCase();
        return /tel|phone|numero|número|user|usuario|mobile|username|celular|linea|línea/.test(info);
      }) || candidates[0];

      if (!username || !password) return { success: false, reason: "No se localizaron los campos visibles." };

      const setValue = (element, value) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        setter.call(element, value);
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
        element.dispatchEvent(new Event("blur", { bubbles: true }));
      };

      setValue(username, ${userJSON});
      setValue(password, ${passJSON});

      const form = password.closest("form");
      const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], [role="button"]')).filter(visible);
      const submit = buttons.find(el => {
        const info = [el.innerText, el.value, el.getAttribute("aria-label")].join(" ").toLowerCase();
        return /ingresar|iniciar|entrar|acceder|login|continuar/.test(info);
      });

      if (submit) {
        submit.click();
        return { success: true };
      }
      if (form) {
        if (form.requestSubmit) form.requestSubmit();
        else form.submit();
        return { success: true };
      }
      return { success: false, reason: "No se identificó el botón de envío." };
    })();`
  );
}

async function waitForDashboard(webView, adapter, seconds) {
  const start = Date.now();
  while (Date.now() - start < seconds * 1000) {
    const elapsed = (Date.now() - start) / 1000;
    const state = await adapter.inspectState(webView);
    if (state && state.authError) {
      const err = new Error("Credenciales incorrectas o cuenta bloqueada.");
      err.fatalAuth = true;
      throw err;
    }
    if (state && state.hasDashboard) return true;
    await sleep(elapsed < 6 ? 0.6 : 1.4);
  }
  return false;
}

async function forceCleanSession(webView) {
  try {
    await webView.evaluateJavaScript(`(() => {
      try {
        localStorage.clear();
        sessionStorage.clear();
        document.cookie.split(";").forEach(c => {
          document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date(0).toUTCString() + ";path=/");
        });
      } catch(e) {}
      const btns = Array.from(document.querySelectorAll("a, button, [role='button'], span, li"));
      const logoutEl = btns.find(el => /cerrar\s*sesi[oó]n|salir|logout|desconectar/i.test((el.innerText || el.textContent || "").trim()));
      if (logoutEl && logoutEl.click) {
        logoutEl.click();
        return true;
      }
      return false;
    })();`);
    await sleep(0.8);
  } catch (e) {}
}

async function executeLineSession(lineIndex, carrierId, alias, credentials, isMultiLine) {
  const carrierInfo = CARRIERS[carrierId] || CARRIERS.att;
  const adapter = CARRIER_ADAPTERS[carrierId] || CARRIER_ADAPTERS.att;
  const webView = new WebView();

  await webView.loadURL(carrierInfo.portalURL);
  await sleep(0.8);

  let state = await adapter.inspectState(webView);
  if (isMultiLine || (state && state.hasDashboard)) {
    await forceCleanSession(webView);
    await webView.loadURL(carrierInfo.portalURL);
    await sleep(0.9);
    state = await adapter.inspectState(webView);
  }

  if (!state || !state.hasDashboard) {
    const form = await waitForLoginForm(webView, APP_CONFIG.loginFormWaitSeconds);
    if (!form.hasUsername || !form.hasPassword) {
      throw new Error(`Portal ${carrierInfo.name} lento o sin conexión.`);
    }

    const loginResult = await attemptLogin(webView, credentials);
    if (!loginResult.success) throw new Error(loginResult.reason);

    const authenticated = await waitForDashboard(webView, adapter, APP_CONFIG.dashboardWaitSeconds);
    if (!authenticated) {
      throw new Error("Tiempo agotado esperando el resumen de cuenta.");
    }
  }

  await sleep(1.0);

  const report = await adapter.inspectDashboard(webView);
  const data = parseDashboardByCarrier(report, {
    carrier: carrierId,
    lineIndex,
    alias,
    phoneNumber: credentials.username
  });

  saveCache(lineIndex, data);
  await evaluateAlerts(lineIndex, data);
  if (isMultiLine) await forceCleanSession(webView);
  return data;
}

async function updateSingleLine(lineIndex, carrierId, alias, isMultiLine) {
  const credentials = getLineCredentials(lineIndex);
  if (!credentials) return { _error: "Sin credenciales configuradas" };

  let lastReason = "Sin respuesta";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await executeLineSession(lineIndex, carrierId, alias, credentials, isMultiLine);
    } catch (error) {
      lastReason = error && error.message ? error.message : String(error);
      if (error && error.fatalAuth) break;
      if (attempt < 2) await sleep(1.2);
    }
  }
  return { _error: lastReason };
}

async function updateAllConfiguredLines(force = true, onlyLineIndex = null) {
  const settings = readSettings();
  const count = settings.lineCount === 2 ? 2 : 1;
  const results = {};

  const indices = onlyLineIndex ? [onlyLineIndex] : (count === 2 ? [1, 2] : [1]);

  for (const i of indices) {
    if (i > count) continue;
    if (!force) {
      const cached = readCache(i);
      if (cached && minutesSince(cached.updatedAt) < APP_CONFIG.minAutoSyncMinutes) {
        results[i] = cached;
        continue;
      }
    }
    const carrierId = getLineCarrierId(settings, i);
    const alias = (settings.aliases && settings.aliases[i]) || `Línea ${i}`;
    results[i] = await updateSingleLine(i, carrierId, alias, count === 2);
    if (indices.length > 1 && i < count) await sleep(1.0);
  }
  return results;
}

// ======================================================
// NOTIFICACIONES INTELIGENTES DE CONSUMO
// ======================================================

async function evaluateAlerts(lineIndex, data) {
  const settings = readSettings();
  if (settings.notificationsEnabled === false) return;

  let state = {};
  try {
    if (fm.fileExists(notifyStatePath)) {
      state = JSON.parse(fm.readString(notifyStatePath)) || {};
    }
  } catch (e) {}

  const today = getLocalDateKey(new Date());
  const phoneTag = (data.phoneNumber || "").slice(-4);
  const key = `L${lineIndex}_${phoneTag}_${today}`;
  if (state[key]) return;

  const percentAvailable = 100 - Number(data.percentUsed || 0);
  let alertTitle = null;
  let alertBody = null;

  if (percentAvailable <= 15) {
    alertTitle = `⚠️ Datos bajos · ${data.alias}`;
    alertBody = `Te quedan ${formatGB(data.availableGB)} GB (${Math.round(percentAvailable)}%) para los próximos ${data.daysLeft ?? "--"} días.`;
  } else if (data.daysLeft !== null && data.daysLeft <= 2 && percentAvailable > 35) {
    alertTitle = `📊 Corte próximo · ${data.alias}`;
    alertBody = `Faltan ${data.daysLeft} días para tu corte y aún tienes ${formatGB(data.availableGB)} GB disponibles.`;
  }

  if (alertTitle && alertBody) {
    try {
      const n = new Notification();
      n.title = alertTitle;
      n.body = alertBody;
      n.sound = "default";
      await n.schedule();
      state[key] = true;
      fm.writeString(notifyStatePath, JSON.stringify(state, null, 2));
    } catch (e) {}
  }
}

// ======================================================
// MOTOR DE GRÁFICOS VECTORIALES OPTIMIZADO + CACHÉ DE LOGOS
// ======================================================

function hexToRgb(hex) {
  const clean = (hex || "#00A8E0").replace("#", "");
  return {
    r: parseInt(clean.substring(0, 2), 16) || 0,
    g: parseInt(clean.substring(2, 4), 16) || 0,
    b: parseInt(clean.substring(4, 6), 16) || 0
  };
}

function rgbToHex(r, g, b) {
  const toHex = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function interpolateColors(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k);
}

function getConsumptionGradientColor(ratio, theme) {
  const stops = (theme && theme.gradStops) || ["#30D158", "#0A84FF", "#FF9F0A", "#FF453A"];
  const r = Math.max(0, Math.min(1, Number(ratio) || 0));
  if (r <= 0.45) return interpolateColors(stops[0], stops[1], r / 0.45);
  if (r <= 0.80) return interpolateColors(stops[1], stops[2], (r - 0.45) / 0.35);
  return interpolateColors(stops[2], stops[3], (r - 0.80) / 0.20);
}

function drawVerticalAccentPill(colorHex, width = 3.5, height = 44) {
  const scale = 2;
  const w = width * scale;
  const h = height * scale;
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = false;
  ctx.setFillColor(new Color(colorHex));
  const path = new Path();
  path.addRoundedRect(new Rect(0, 0, w, h), w / 2, w / 2);
  ctx.addPath(path);
  ctx.fillPath();
  return ctx.getImage();
}

function getCachedCarrierBadge(size, carrierId = "att") {
  const fileName = `badge_v3_${carrierId}_${size}.png`;
  const badgePath = fm.joinPath(cacheDir, fileName);
  if (fm.fileExists(badgePath)) {
    const cachedImg = Image.fromFile(badgePath);
    if (cachedImg) return cachedImg;
  }

  const scale = 2.5;
  const s = size * scale;
  const ctx = new DrawContext();
  ctx.size = new Size(s, s);
  ctx.opaque = false;
  ctx.respectScreenScale = false;

  const cx = s / 2;
  const cy = s / 2;
  const r = s * 0.46;

  if (carrierId === "telcel") {
    ctx.setFillColor(new Color("#002B80"));
    ctx.fillEllipse(new Rect(cx - r, cy - r, r * 2, r * 2));
    ctx.setStrokeColor(new Color("#38BDF8", 0.85));
    ctx.setLineWidth(s * 0.07);
    ctx.strokeEllipse(new Rect(cx - r * 0.86, cy - r * 0.86, r * 1.72, r * 1.72));

    const fontSize = Math.round(s * 0.56);
    ctx.setFont(Font.blackSystemFont(fontSize));
    ctx.setTextColor(new Color("#FFFFFF"));
    ctx.setTextAlignedCenter();
    ctx.drawTextInRect("T", new Rect(0, (s - fontSize * 1.15) / 2, s, fontSize * 1.2));
  } else {
    ctx.setFillColor(new Color("#009FDB"));
    ctx.fillEllipse(new Rect(cx - r, cy - r, r * 2, r * 2));
    ctx.setFillColor(new Color("#5CE1FF", 0.28));
    ctx.fillEllipse(new Rect(cx - r * 0.72, cy - r * 0.78, r * 1.15, r * 0.95));

    const stripes = [
      { yOff: -0.68, curve: -0.10, thick: 0.11, shiftX: -0.06 },
      { yOff: -0.34, curve: -0.06, thick: 0.16, shiftX: -0.04 },
      { yOff:  0.02, curve:  0.02, thick: 0.19, shiftX:  0.00 },
      { yOff:  0.38, curve:  0.08, thick: 0.16, shiftX:  0.04 },
      { yOff:  0.70, curve:  0.12, thick: 0.10, shiftX:  0.06 }
    ];

    const steps = 24;
    for (const st of stripes) {
      const topPts = [], botPts = [];
      for (let i = 0; i <= steps; i++) {
        const u = -1 + (2 * i) / steps;
        const px = cx + (u + st.shiftX * (1 - u * u)) * r;
        const arcY = cy + (st.yOff + st.curve * (1 - u * u)) * r;
        const edgeTaper = Math.sqrt(Math.max(0.05, 1 - Math.min(1, u * u)));
        const halfT = (st.thick * r * 0.5) * (0.45 + 0.55 * edgeTaper);

        const clampPt = (x, y) => {
          const dx = x - cx, dy = y - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const maxR = r * 0.985;
          return dist > maxR && dist > 0
            ? new Point(cx + (dx / dist) * maxR, cy + (dy / dist) * maxR)
            : new Point(x, y);
        };
        topPts.push(clampPt(px, arcY - halfT));
        botPts.push(clampPt(px, arcY + halfT));
      }

      const p = new Path();
      p.move(topPts[0]);
      for (let i = 1; i < topPts.length; i++) p.addLine(topPts[i]);
      for (let i = botPts.length - 1; i >= 0; i--) p.addLine(botPts[i]);
      p.closeSubpath();
      ctx.addPath(p);
      ctx.setFillColor(new Color("#FFFFFF", 0.96));
      ctx.fillPath();
    }
  }

  const img = ctx.getImage();
  try { fm.writeImage(badgePath, img); } catch (e) {}
  return img;
}

function drawRingGauge(size, progress, trackColorHex, progressColorOrStops, strokeWidth, centerTopText, centerBottomText, textMainHex, textSubHex) {
  const scale = 2;
  const s = size * scale;
  const sw = strokeWidth * scale;
  const ctx = new DrawContext();
  ctx.size = new Size(s, s);
  ctx.opaque = false;
  ctx.respectScreenScale = false;

  const center = new Point(s / 2, s / 2);
  const radius = (s - sw) / 2 - 2;

  const drawSolidArc = (startDeg, endDeg, colorHex) => {
    const path = new Path();
    const steps = 36;
    const stepDeg = (endDeg - startDeg) / steps;
    for (let i = 0; i <= steps; i++) {
      const rad = ((startDeg + i * stepDeg) * Math.PI) / 180;
      const x = center.x + radius * Math.cos(rad);
      const y = center.y + radius * Math.sin(rad);
      if (i === 0) path.move(new Point(x, y));
      else path.addLine(new Point(x, y));
    }
    ctx.addPath(path);
    ctx.setStrokeColor(new Color(colorHex));
    ctx.setLineWidth(sw);
    ctx.strokePath();
  };

  drawSolidArc(-90, 270, trackColorHex);

  const clamped = Math.max(0, Math.min(1, progress));
  const isThemeObj = progressColorOrStops && typeof progressColorOrStops === "object" && Array.isArray(progressColorOrStops.gradStops);
  const getColorAt = t => isThemeObj ? getConsumptionGradientColor(t, progressColorOrStops) : String(progressColorOrStops);

  if (clamped > 0.005) {
    const totalDeg = clamped * 360;
    const endAngle = -90 + totalDeg;
    const segments = Math.max(12, Math.round(clamped * 30));
    const degPerSeg = totalDeg / segments;

    const startRad = (-90 * Math.PI) / 180;
    ctx.setFillColor(new Color(getColorAt(0)));
    ctx.fillEllipse(new Rect(center.x + radius * Math.cos(startRad) - sw / 2, center.y + radius * Math.sin(startRad) - sw / 2, sw, sw));

    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const a0 = -90 + i * degPerSeg;
      const a1 = -90 + (i + 1) * degPerSeg + 0.5;
      const r0 = (a0 * Math.PI) / 180;
      const r1 = (a1 * Math.PI) / 180;

      const segPath = new Path();
      segPath.move(new Point(center.x + radius * Math.cos(r0), center.y + radius * Math.sin(r0)));
      segPath.addLine(new Point(center.x + radius * Math.cos(r1), center.y + radius * Math.sin(r1)));
      ctx.addPath(segPath);
      ctx.setStrokeColor(new Color(getColorAt(((t0 + t1) / 2) * clamped)));
      ctx.setLineWidth(sw);
      ctx.strokePath();
    }

    const endRad = (endAngle * Math.PI) / 180;
    ctx.setFillColor(new Color(getColorAt(clamped)));
    ctx.fillEllipse(new Rect(center.x + radius * Math.cos(endRad) - sw / 2, center.y + radius * Math.sin(endRad) - sw / 2, sw, sw));
  }

  if (centerTopText) {
    const topFontSize = Math.round(size * (centerBottomText ? 0.24 : 0.29) * scale);
    ctx.setFont(Font.boldMonospacedSystemFont ? Font.boldMonospacedSystemFont(topFontSize) : Font.boldSystemFont(topFontSize));
    ctx.setTextColor(new Color(textMainHex));
    ctx.setTextAlignedCenter();
    const yPos = centerBottomText ? s * 0.29 : (s - topFontSize * 1.15) / 2;
    ctx.drawTextInRect(centerTopText, new Rect(0, yPos, s, topFontSize * 1.2));
  }

  if (centerBottomText) {
    const botFontSize = Math.round(size * 0.12 * scale);
    ctx.setFont(Font.semiboldSystemFont(botFontSize));
    ctx.setTextColor(new Color(textSubHex));
    ctx.setTextAlignedCenter();
    ctx.drawTextInRect(centerBottomText, new Rect(0, s * 0.56, s, botFontSize * 1.3));
  }

  return ctx.getImage();
}

function drawFluidBar(width, height, progress, trackColorHex, fillColorOrTheme) {
  const scale = 1.5;
  const w = Math.max(20, width) * scale;
  const h = height * scale;
  const r = h / 2;

  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = false;

  const bgPath = new Path();
  bgPath.addRoundedRect(new Rect(0, 0, w, h), r, r);
  ctx.addPath(bgPath);
  ctx.setFillColor(new Color(trackColorHex));
  ctx.fillPath();

  const clamped = Math.max(0, Math.min(1, progress));
  const fillW = Math.max(clamped > 0 ? h : 0, w * clamped);
  const isThemeObj = fillColorOrTheme && typeof fillColorOrTheme === "object" && Array.isArray(fillColorOrTheme.gradStops);

  if (fillW > 0) {
    const fgPath = new Path();
    fgPath.addRoundedRect(new Rect(0, 0, fillW, h), r, r);
    ctx.addPath(fgPath);

    if (!isThemeObj) {
      ctx.setFillColor(new Color(String(fillColorOrTheme)));
      ctx.fillPath();
    } else {
      const endCol = getConsumptionGradientColor(clamped, fillColorOrTheme);
      ctx.setFillColor(new Color(endCol));
      ctx.fillPath();

      if (fillW > h * 1.5) {
        const startCol = getConsumptionGradientColor(0, fillColorOrTheme);
        const startPath = new Path();
        startPath.addRoundedRect(new Rect(0, 0, fillW * 0.55, h), r, r);
        ctx.addPath(startPath);
        ctx.setFillColor(new Color(startCol, 0.45));
        ctx.fillPath();
      }
    }
  }

  return ctx.getImage();
}

// ======================================================
// CÁLCULOS ANALÍTICOS DE CONSUMO
// ======================================================

function drawWeeklyBarChart(width, height, dailyRecords, quotaGB, primaryHex, dangerHex, mutedHex, trackHex) {
  const scale = 1.5;
  const w = Math.max(60, width) * scale;
  const h = height * scale;
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = false;

  const daysLabels = ["D", "L", "M", "X", "J", "V", "S"];
  const maxVal = Math.max(quotaGB ? quotaGB * 1.35 : 0.5, ...dailyRecords.map(r => r.usedGB), 0.25);

  const labelHeight = 13 * scale;
  const topPad = 4 * scale;
  const chartH = h - labelHeight - topPad;
  const count = dailyRecords.length;
  const slotW = w / count;
  const barW = Math.min(18 * scale, slotW * 0.52);

  if (quotaGB !== null && quotaGB > 0 && quotaGB <= maxVal) {
    const qY = topPad + chartH - (quotaGB / maxVal) * chartH;
    ctx.setStrokeColor(new Color(mutedHex, 0.55));
    ctx.setLineWidth(1.2 * scale);
    const dashW = 4 * scale;
    for (let x = 4 * scale; x < w - 4 * scale; x += dashW * 2) {
      const p = new Path();
      p.move(new Point(x, qY));
      p.addLine(new Point(Math.min(w - 4 * scale, x + dashW), qY));
      ctx.addPath(p);
      ctx.strokePath();
    }
  }

  for (let i = 0; i < count; i++) {
    const rec = dailyRecords[i];
    const centerX = slotW * i + slotW / 2;
    const x = centerX - barW / 2;

    const bgP = new Path();
    bgP.addRoundedRect(new Rect(x, topPad, barW, chartH), 3 * scale, 3 * scale);
    ctx.addPath(bgP);
    ctx.setFillColor(new Color(trackHex, 0.55));
    ctx.fillPath();

    if (rec.usedGB > 0) {
      const ratio = Math.min(1, rec.usedGB / maxVal);
      const bH = Math.max(4 * scale, chartH * ratio);
      const y = topPad + chartH - bH;
      const isOver = quotaGB !== null && rec.usedGB > quotaGB * 1.05;
      const fgP = new Path();
      fgP.addRoundedRect(new Rect(x, y, barW, bH), 3 * scale, 3 * scale);
      ctx.addPath(fgP);
      ctx.setFillColor(new Color(isOver ? dangerHex : primaryHex));
      ctx.fillPath();
    }

    const dObj = new Date(rec.date + "T12:00:00");
    const dayLetter = isNaN(dObj.getTime()) ? "•" : daysLabels[dObj.getDay()];
    ctx.setFont(rec.isToday ? Font.boldSystemFont(8.5 * scale) : Font.mediumSystemFont(8.5 * scale));
    ctx.setTextColor(new Color(rec.isToday ? primaryHex : mutedHex));
    ctx.setTextAlignedCenter();
    ctx.drawTextInRect(dayLetter, new Rect(slotW * i, topPad + chartH + 2 * scale, slotW, labelHeight));
  }

  return ctx.getImage();
}

function getLast7DaysConsumption(lineIndex) {
  const history = readHistory(lineIndex);
  const byDate = {};
  for (const h of history) byDate[h.date] = h;

  const days = [];
  const todayStr = getLocalDateKey(new Date());
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(Date.now() - offset * 86400000);
    const key = getLocalDateKey(d);
    const prevD = new Date(Date.now() - (offset + 1) * 86400000);
    const prevKey = getLocalDateKey(prevD);

    let usedGB = 0;
    if (byDate[key] && byDate[prevKey]) {
      const delta = byDate[key].consumedGB - byDate[prevKey].consumedGB;
      usedGB = delta >= 0 ? delta : byDate[key].consumedGB;
    }
    days.push({ date: key, usedGB, isToday: key === todayStr });
  }

  const activeDaysCount = days.filter(d => d.usedGB > 0).length;
  return { days, hasEnoughData: activeDaysCount >= 2 };
}

function computeAnalytics(data, lineIndex = 1) {
  const daysLeft = data.daysLeft !== null && data.daysLeft !== undefined ? Number(data.daysLeft) : null;
  const availableGB = Number(data.availableGB) || 0;
  const consumedGB = Number(data.consumedGB) || 0;
  const totalGB = Number(data.totalGB) || 1;
  const percentUsed = Number(data.percentUsed) || 0;
  const percentAvailable = Math.max(0, 100 - percentUsed);

  const effectiveDays = daysLeft !== null ? Math.max(1, daysLeft) : null;
  const dailyBudgetGB = effectiveDays ? availableGB / effectiveDays : null;

  const now = new Date();
  let cycleLength = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  if (daysLeft !== null) {
    const cutDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysLeft);
    const prevMonthDays = new Date(cutDate.getFullYear(), cutDate.getMonth(), 0).getDate();
    if (prevMonthDays >= 28 && prevMonthDays <= 31) cycleLength = prevMonthDays;
  }
  if (daysLeft !== null && daysLeft > cycleLength) cycleLength = daysLeft;

  let cyclePercentElapsed = null;
  let paceStatus = "normal";
  let paceLabel = "Ritmo óptimo";

  const daysElapsedExact = (daysLeft !== null && daysLeft <= cycleLength)
    ? Math.max(1, cycleLength - daysLeft)
    : 1;

  if (daysLeft !== null && daysLeft <= cycleLength) {
    cyclePercentElapsed = Math.min(100, (daysElapsedExact / cycleLength) * 100);
    const diff = percentUsed - cyclePercentElapsed;

    if (daysElapsedExact <= 1 && percentUsed <= 20) {
      paceStatus = "normal";
      paceLabel = "Inicio de ciclo";
    } else if (diff > 14) {
      paceStatus = "high";
      paceLabel = "Consumo elevado";
    } else if (diff < -10) {
      paceStatus = "good";
      paceLabel = "Buen ahorro";
    } else {
      paceStatus = "normal";
      paceLabel = "Ritmo óptimo";
    }
  }

  const history = readHistory(lineIndex);
  let realDailyAvg = null;
  if (history.length >= 2) {
    const first = history[0];
    const last = history[history.length - 1];
    const deltaGB = last.consumedGB - first.consumedGB;
    const diffDays = Math.max(1, Math.round((new Date(last.date + "T12:00:00") - new Date(first.date + "T12:00:00")) / 86400000));
    if (deltaGB > 0) realDailyAvg = deltaGB / diffDays;
  }

  const daysElapsedEst = daysLeft !== null && daysLeft < cycleLength ? Math.max(1, cycleLength - daysLeft) : 1;
  const avgCyclePace = consumedGB / daysElapsedEst;
  const estimatedDaysRemaining = avgCyclePace > 0.01 ? Math.floor(availableGB / avgCyclePace) : (daysLeft ?? 30);

  const computedCutText = formatCutDateLabel(data.cutDateText, daysLeft, data.updatedAt);

  return {
    daysLeft,
    cutDateText: computedCutText,
    availableGB,
    consumedGB,
    totalGB,
    percentUsed,
    percentAvailable,
    dailyBudgetGB,
    cyclePercentElapsed,
    paceStatus,
    paceLabel,
    realDailyAvg,
    avgCyclePace,
    estimatedDaysRemaining
  };
}

// ======================================================
// COMPONENTES DE INTERFAZ ESTILO VENTANA macOS + APPLE HIG
// ======================================================

function applyGradientBackground(widget, theme) {
  const gradient = new LinearGradient();
  gradient.colors = [new Color(theme.bgStart), new Color(theme.bgEnd)];
  gradient.locations = [0, 1];
  widget.backgroundGradient = gradient;
}

function createStyledCard(parentStack, theme, paddingArr = [9, 11, 9, 11], radius = 11, options = {}) {
  const card = parentStack.addStack();
  card.layoutVertically();
  const tintHex = options.tintHex || null;
  if (tintHex) {
    card.backgroundColor = new Color(tintHex, options.tintAlpha || 0.11);
    card.borderColor = new Color(tintHex, options.borderAlpha || 0.34);
    card.borderWidth = 0.75;
  } else {
    card.backgroundColor = new Color(theme.cardBg, theme.cardAlpha);
    card.borderColor = new Color(options.borderColor || theme.border, options.borderAlpha || theme.borderAlpha);
    card.borderWidth = 0.5;
  }
  card.cornerRadius = radius;
  card.setPadding(paddingArr[0], paddingArr[1], paddingArr[2], paddingArr[3]);
  return card;
}

function renderMacWindowHeader(widget, theme, options = {}) {
  const {
    windowTitle = "Telecom Monitor",
    carrierId = null,
    updatedAt = null,
    compact = false,
    showSimSymbol = false,
    statusBadge = null
  } = options;

  const titleBar = widget.addStack();
  titleBar.centerAlignContent();
  titleBar.backgroundColor = new Color(theme.titleBarBg || theme.cardBg, theme.isLight ? 0.90 : 0.76);
  titleBar.setPadding(compact ? 4.5 : 5, compact ? 10 : 12, compact ? 4.5 : 5, compact ? 10 : 12);

  // Semáforo macOS clásico intacto
  const dotSize = compact ? 7 : 8.5;
  const dotGap = compact ? 4.5 : 5.5;
  const trafficColors = ["#FF5F56", "#FFBD2E", "#27C93F"];

  for (let i = 0; i < trafficColors.length; i++) {
    const dot = titleBar.addStack();
    dot.size = new Size(dotSize, dotSize);
    dot.cornerRadius = dotSize / 2;
    dot.backgroundColor = new Color(trafficColors[i]);
    if (i < trafficColors.length - 1) titleBar.addSpacer(dotGap);
  }

  titleBar.addSpacer();

  if (carrierId) {
    const badgeSize = compact ? 11 : 12;
    const logoImg = getCachedCarrierBadge(badgeSize, carrierId);
    const logoW = titleBar.addImage(logoImg);
    logoW.imageSize = new Size(badgeSize, badgeSize);
    titleBar.addSpacer(5);
  } else if (showSimSymbol) {
    addInlineSymbol(titleBar, "antenna.radiowaves.left.and.right", compact ? 9.5 : 10.5, theme.primary, "semibold");
    titleBar.addSpacer(4.5);
  }

  const titleLbl = titleBar.addText(windowTitle);
  titleLbl.textColor = new Color(theme.textMain);
  titleLbl.font = Font.semiboldSystemFont(compact ? TYPE_SCALE.windowTitleCompact : TYPE_SCALE.windowTitle);
  titleLbl.lineLimit = 1;
  titleLbl.minimumScaleFactor = 0.75;

  if (statusBadge && !compact) {
    titleBar.addSpacer(6);
    const pill = titleBar.addStack();
    pill.centerAlignContent();
    const bCol = statusBadge.color || theme.primary;
    pill.backgroundColor = new Color(bCol, 0.16);
    pill.borderColor = new Color(bCol, 0.42);
    pill.borderWidth = 0.75;
    pill.cornerRadius = 5;
    pill.setPadding(1, 5.5, 1, 5.5);
    const bTxt = pill.addText(statusBadge.text);
    bTxt.textColor = new Color(bCol);
    bTxt.font = Font.boldSystemFont(TYPE_SCALE.pillCompact);
    bTxt.lineLimit = 1;
  } else if (updatedAt && !compact) {
    const isStale = minutesSince(updatedAt) > APP_CONFIG.staleWarningMinutes;
    const syncColor = isStale ? theme.warning : theme.textMuted;
    titleBar.addSpacer(6);
    addInlineSymbol(titleBar, "arrow.clockwise", 8, syncColor, "semibold");
    titleBar.addSpacer(2.5);
    const syncLbl = titleBar.addText(formatTime(updatedAt));
    syncLbl.textColor = new Color(syncColor);
    syncLbl.font = getTabularFont(9.5, "medium");
  }

  addNativeHairline(widget, theme.border, theme.borderAlpha * 1.4);
  return titleBar;
}

// ======================================================
// CONSTRUCCIÓN DE WIDGETS POR TAMAÑO Y LÍNEA
// ======================================================

function createWidget(options = {}) {
  const vCfg = resolveVisualConfig();
  const theme = vCfg.theme;
  const settings = vCfg.settings;
  const layout = getResponsiveLayoutMetrics();
  const widget = new ListWidget();

  widget.tintColor = new Color(theme.primary);

  const encodedScriptName = encodeURIComponent(Script.name());
  const paramSuffix = args.widgetParameter ? `&widgetParam=${encodeURIComponent(args.widgetParameter)}` : "";
  const refreshMs = options.immediateRefresh ? 1000 : APP_CONFIG.refreshIntervalMinutes * 60000;
  const baseRefreshURL = `scriptable:///run?scriptName=${encodedScriptName}&refresh=1${paramSuffix}`;
  widget.url = baseRefreshURL;
  widget.refreshAfterDate = new Date(Date.now() + refreshMs);

  // Detección homologada con Monitor_Vehicular_CDMX (el bloque final es XL por defecto)
  const familyRaw = String(config.widgetFamily || "medium").toLowerCase().replace(/[^a-z]/g, "");
  const isSmall = familyRaw === "small" || familyRaw === "systemsmall";
  const isMedium = familyRaw === "medium" || familyRaw === "systemmedium";
  const isLarge = familyRaw === "large" || familyRaw === "systemlarge";
  const isExtraLarge = familyRaw.includes("extralarge") || familyRaw === "xl";
  const isInline = familyRaw.includes("inline");
  const isRectangular = familyRaw.includes("rectangular");
  const isCircular = familyRaw.includes("circular");

  const data1 = readCache(1);
  const data2 = readCache(2);

  // En Large y ExtraLarge, si existen 2 líneas, siempre mostramos ambas salvo que se pida explícitamente "solo=1" o "solo=2"
  const isDualActive = (isLarge || isExtraLarge)
    ? (vCfg.effectiveLineCount === 2 && !vCfg.forceSingleLarge)
    : (vCfg.effectiveLineCount === 2 && vCfg.lineSelector === "todas");

  const targetLine = vCfg.lineSelector === "2" ? 2 : 1;

  const data = targetLine === 2 ? data2 : data1;
  const lineCarrierId = (data && data.carrier) || getLineCarrierId(settings, targetLine);
  const carrierInfo = CARRIERS[lineCarrierId] || CARRIERS.att;
  const lineAlias = (settings.aliases && settings.aliases[targetLine]) || `Línea ${targetLine}`;
  const monoBold = size => (Font.boldMonospacedSystemFont ? Font.boldMonospacedSystemFont(size) : Font.boldSystemFont(size));

  // ======================================================
  // ACCESORIOS DE PANTALLA DE BLOQUEO (LOCK SCREEN)
  // ======================================================
  if (isCircular) {
    widget.setPadding(2, 2, 2, 2);
    if (data) {
      const usedRatio = Math.max(0, Math.min(1, Number(data.percentUsed || 0) / 100));
      const ringImg = drawRingGauge(56, usedRatio, "#555555", "#FFFFFF", 6, formatGBShort(data.availableGB), "GB", "#FFFFFF", "#CCCCCC");
      const img = widget.addImage(ringImg);
      img.imageSize = new Size(54, 54);
    } else {
      const t = widget.addText(`${carrierInfo.shortName}\n--`);
      t.font = Font.boldSystemFont(11);
      t.centerAlignText();
    }
    return widget;
  }

  if (isInline) {
    const prefix = vCfg.effectiveLineCount === 2 ? `${lineAlias}: ` : "";
    const text = data
      ? `${prefix}${formatGBShort(data.availableGB)} GB · ${data.daysLeft ?? "--"}d`
      : `${APP_CONFIG.appName} · Sin datos`;
    const lbl = widget.addText(text);
    lbl.font = Font.mediumSystemFont(12);
    return widget;
  }

  if (isRectangular) {
    widget.setPadding(4, 6, 4, 6);
    const brandShort = vCfg.effectiveLineCount === 2
      ? `${lineAlias} (${carrierInfo.shortName}) · ${data ? Math.round(data.percentUsed) + "%" : "--"}`
      : `Mi ${carrierInfo.shortName} · JBDA`;
    const title = widget.addText(brandShort);
    title.font = Font.boldSystemFont(10.5);
    if (data) {
      const main = widget.addText(`${formatGB(data.availableGB)} GB libres · ${data.daysLeft ?? "--"}d`);
      main.font = Font.semiboldSystemFont(12.5);
      widget.addSpacer(3);
      const usedRatioLock = Math.max(0, Math.min(1, Number(data.percentUsed || 0) / 100));
      const lockBarImg = drawFluidBar(140, 5, usedRatioLock, "#444444", "#FFFFFF");
      const lockBarW = widget.addImage(lockBarImg);
      lockBarW.imageSize = new Size(140, 5);
    } else {
      widget.addText("Toca para sincronizar");
    }
    return widget;
  }

  widget.setPadding(0, 0, 0, 0);
  applyGradientBackground(widget, theme);

  // ======================================================
  // HELPER TARJETA DE LÍNEA ESTILO APPLE HIG (PARA DUAL / LARGE / XL)
  // ======================================================
  const renderAppleLineDetailCard = (parentStack, idx, lineData, opts = {}) => {
    const {
      padV = 6,
      padH = 10,
      radius = 10,
      ringSize = 46,
      ringStroke = 5,
      accentHeight = 62,
      barWidth = layout.innerCardBarW,
      compactCycleInline = false,
      showCycleComparison = false,
      showWeeklySpark = false,
      chartHeight = 42
    } = opts;

    const alias = (settings.aliases && settings.aliases[idx]) || `Línea ${idx}`;
    const cId = (lineData && lineData.carrier) || getLineCarrierId(settings, idx);
    const cInfo = CARRIERS[cId] || CARRIERS.att;

    // Colorimetría semántica Apple HIG: solo tintar la tarjeta si requiere atención real
    let cardTintOpts = {};
    if (lineData) {
      const stCheck = computeAnalytics(lineData, idx);
      if (stCheck.percentAvailable <= 15) {
        cardTintOpts = { tintHex: theme.danger, tintAlpha: 0.12, borderAlpha: 0.38 };
      } else if (stCheck.paceStatus === "high") {
        cardTintOpts = { tintHex: theme.warning, tintAlpha: 0.09, borderAlpha: 0.32 };
      }
    }

    const card = createStyledCard(parentStack, theme, [padV, padH, padV, padH], radius, cardTintOpts);
    // Deep link individual por tarjeta: toca esa línea para sincronizarla directamente
    card.url = `scriptable:///run?scriptName=${encodedScriptName}&refresh=1&line=${idx}${paramSuffix}`;

    const outerRow = card.addStack();
    outerRow.centerAlignContent();

    const accentImg = outerRow.addImage(drawVerticalAccentPill(cInfo.brandColor, 3.5, accentHeight));
    accentImg.imageSize = new Size(3.5, accentHeight);
    outerRow.addSpacer(8);

    const inner = outerRow.addStack();
    inner.layoutVertically();

    if (!lineData) {
      const emptyTitle = inner.addText(`${alias} · ${cInfo.shortName}`);
      emptyTitle.textColor = new Color(theme.textMain);
      emptyTitle.font = Font.boldSystemFont(12.5);
      inner.addSpacer(3);
      const emptySub = inner.addText("Sin datos sincronizados. Toca para actualizar.");
      emptySub.textColor = new Color(theme.textSub);
      emptySub.font = Font.systemFont(10.5);
      return card;
    }

    const st = computeAnalytics(lineData, idx);
    const usedRatioLine = Math.max(0, Math.min(1, st.percentUsed / 100));
    const gradCol = getConsumptionGradientColor(usedRatioLine, theme);

    const cTop = inner.addStack();
    cTop.centerAlignContent();
    const logoImg = getCachedCarrierBadge(11.5, cId);
    const logoW = cTop.addImage(logoImg);
    logoW.imageSize = new Size(11.5, 11.5);
    cTop.addSpacer(5);

    const nameLbl = cTop.addText(`${alias} ${maskPhone(lineData.phoneNumber)}`);
    nameLbl.textColor = new Color(theme.textMain);
    nameLbl.font = Font.boldSystemFont(TYPE_SCALE.cardTitle);
    nameLbl.lineLimit = 1;
    nameLbl.minimumScaleFactor = 0.8;
    cTop.addSpacer(4.5);

    const carrierBadge = cTop.addText(cInfo.shortName.toUpperCase());
    carrierBadge.textColor = new Color(cInfo.brandColor);
    carrierBadge.font = Font.boldSystemFont(7.8);

    cTop.addSpacer();

    const paceCol = st.paceStatus === "high" ? theme.danger : (st.paceStatus === "good" ? theme.success : theme.primary);
    const pacePill = cTop.addStack();
    pacePill.centerAlignContent();
    pacePill.backgroundColor = new Color(paceCol, 0.14);
    pacePill.borderColor = new Color(paceCol, 0.40);
    pacePill.borderWidth = 0.75;
    pacePill.cornerRadius = 5;
    pacePill.setPadding(1, 5, 1, 5);
    const pSym = st.paceStatus === "high" ? "exclamationmark.triangle.fill" : "checkmark.circle.fill";
    addInlineSymbol(pacePill, pSym, 7.5, paceCol, "bold");
    pacePill.addSpacer(2.5);
    const paceLbl = pacePill.addText(st.paceLabel);
    paceLbl.textColor = new Color(paceCol);
    paceLbl.font = Font.boldSystemFont(7.5);
    paceLbl.lineLimit = 1;

    inner.addSpacer(4);

    if (vCfg.view === "bar") {
      const heroRow = inner.addStack();
      heroRow.bottomAlignContent();

      const bigAvail = heroRow.addText(`${formatGB(st.availableGB)} GB`);
      bigAvail.textColor = new Color(gradCol);
      bigAvail.font = monoBold(16.5);
      bigAvail.lineLimit = 1;

      heroRow.addSpacer(5);
      const ofLbl = heroRow.addText(`libres de ${formatGB(st.totalGB)} GB`);
      ofLbl.textColor = new Color(theme.textSub);
      ofLbl.font = getTabularFont(9, "medium");
      ofLbl.lineLimit = 1;

      heroRow.addSpacer();
      const pctLbl = heroRow.addText(`${Math.round(st.percentUsed)}% usado`);
      pctLbl.textColor = new Color(theme.textSub);
      pctLbl.font = getTabularFont(9, "semibold");

      inner.addSpacer(3.5);
      const barImg = drawFluidBar(barWidth, 5, usedRatioLine, theme.trackBg, theme);
      const barW = inner.addImage(barImg);
      barW.imageSize = new Size(barWidth, 5);
      barW.leftAlignImage();

      inner.addSpacer(4);
      const metaRow = inner.addStack();
      metaRow.centerAlignContent();

      addInlineSymbol(metaRow, "arrow.down.circle.fill", 8, theme.textSub, "medium");
      metaRow.addSpacer(2.5);
      const m1 = metaRow.addText(`${formatGB(st.consumedGB)} GB`);
      m1.textColor = new Color(theme.textSub);
      m1.font = getTabularFont(8.8, "medium");

      metaRow.addSpacer();
      addInlineSymbol(metaRow, "calendar", 8, theme.primary, "semibold");
      metaRow.addSpacer(2.5);
      const m2 = metaRow.addText(st.daysLeft !== null ? `${st.daysLeft}d (${st.cutDateText || ""})` : "--");
      m2.textColor = new Color(theme.primary);
      m2.font = getTabularFont(8.8, "semibold");

      metaRow.addSpacer();
      addInlineSymbol(metaRow, "speedometer", 8, theme.success, "semibold");
      metaRow.addSpacer(2.5);
      const m3 = metaRow.addText(`${st.dailyBudgetGB !== null ? formatGB(st.dailyBudgetGB) : "--"} GB/d`);
      m3.textColor = new Color(theme.success);
      m3.font = getTabularFont(8.8, "semibold");
    } else {
      const cBody = inner.addStack();
      cBody.centerAlignContent();

      const ringImg = drawRingGauge(
        ringSize,
        usedRatioLine,
        theme.trackBg,
        theme,
        ringStroke,
        formatGBShort(st.availableGB),
        "GB LIBRES",
        theme.textMain,
        theme.textSub
      );
      const rView = cBody.addImage(ringImg);
      rView.imageSize = new Size(ringSize, ringSize);

      cBody.addSpacer(9);

      const mCol = cBody.addStack();
      mCol.layoutVertically();

      const addRow = (symName, symCol, k, v, colHex) => {
        const r = mCol.addStack();
        r.centerAlignContent();
        addInlineSymbol(r, symName, 9, symCol, "semibold");
        r.addSpacer(4.5);
        const kl = r.addText(k);
        kl.textColor = new Color(theme.textSub);
        kl.font = Font.systemFont(TYPE_SCALE.metricLabel);
        kl.lineLimit = 1;
        r.addSpacer();
        const vl = r.addText(v);
        vl.textColor = new Color(colHex);
        vl.font = getTabularFont(TYPE_SCALE.metricValue, "semibold");
        vl.lineLimit = 1;
        vl.minimumScaleFactor = 0.8;
      };

      addRow("arrow.down.circle.fill", theme.textSub, "Consumidos", `${formatGB(st.consumedGB)} / ${formatGB(st.totalGB)} GB`, theme.textMain);
      mCol.addSpacer(2);
      addRow("calendar", theme.primary, "Corte de ciclo", st.daysLeft !== null ? `${st.daysLeft} días (${st.cutDateText || ""})` : "--", theme.primary);
      mCol.addSpacer(2);
      addRow("speedometer", theme.success, "Cuota diaria", st.dailyBudgetGB !== null ? `${formatGB(st.dailyBudgetGB)} GB / día` : "--", theme.success);
    }

    // Línea compacta de ciclo y autonomía calibrada para no desbordar Large Dual (4x4)
    if (compactCycleInline && st.cyclePercentElapsed !== null) {
      inner.addSpacer(3.5);
      addNativeHairline(inner, theme.border, theme.borderAlpha * 1.1);
      inner.addSpacer(3);
      const cycRow = inner.addStack();
      cycRow.centerAlignContent();
      const cLbl1 = cycRow.addText(`Ciclo: ${Math.round(st.cyclePercentElapsed)}% · Uso: ${Math.round(st.percentUsed)}%`);
      cLbl1.textColor = new Color(theme.textSub);
      cLbl1.font = getTabularFont(8, "medium");
      cycRow.addSpacer();
      const cLbl2 = cycRow.addText(`Autonomía: ~${st.estimatedDaysRemaining}d`);
      cLbl2.textColor = new Color(st.estimatedDaysRemaining < (st.daysLeft || 0) ? theme.warning : theme.textSub);
      cLbl2.font = getTabularFont(8, "semibold");
    }

    if (showCycleComparison) {
      inner.addSpacer(5.5);
      addNativeHairline(inner, theme.border, theme.borderAlpha * 1.2);
      inner.addSpacer(5);

      const elapsedPct = st.cyclePercentElapsed !== null ? Math.round(st.cyclePercentElapsed) : null;
      const usedPctRound = Math.round(st.percentUsed);

      // Fila explícita Barra 1: Datos consumidos
      const rowDataLbl = inner.addStack();
      rowDataLbl.centerAlignContent();
      const dot1 = rowDataLbl.addText("● ");
      dot1.textColor = new Color(gradCol);
      dot1.font = Font.boldSystemFont(8);
      const lblD = rowDataLbl.addText(`Datos usados: ${usedPctRound}% (${formatGB(st.consumedGB)} GB)`);
      lblD.textColor = new Color(theme.textMain);
      lblD.font = getTabularFont(8.2, "semibold");
      rowDataLbl.addSpacer();
      const lblFree = rowDataLbl.addText(`${Math.round(st.percentAvailable)}% libre`);
      lblFree.textColor = new Color(gradCol);
      lblFree.font = getTabularFont(8.2, "bold");

      inner.addSpacer(2.5);
      const dBar = drawFluidBar(barWidth, 5.5, usedRatioLine, theme.trackBg, theme);
      const dBarW = inner.addImage(dBar);
      dBarW.imageSize = new Size(barWidth, 5.5);
      dBarW.leftAlignImage();

      if (elapsedPct !== null) {
        inner.addSpacer(4);
        // Fila explícita Barra 2: Tiempo transcurrido del mes
        const rowTimeLbl = inner.addStack();
        rowTimeLbl.centerAlignContent();
        const dot2 = rowTimeLbl.addText("● ");
        dot2.textColor = new Color(theme.textSub);
        dot2.font = Font.boldSystemFont(8);
        const lblT = rowTimeLbl.addText(`Tiempo del mes: ${elapsedPct}%`);
        lblT.textColor = new Color(theme.textSub);
        lblT.font = getTabularFont(8.2, "medium");
        rowTimeLbl.addSpacer();
        const lblRemDays = rowTimeLbl.addText(`Restan ${st.daysLeft}d`);
        lblRemDays.textColor = new Color(theme.primary);
        lblRemDays.font = getTabularFont(8.2, "semibold");

        inner.addSpacer(2.5);
        const tBar = drawFluidBar(barWidth, 4.5, st.cyclePercentElapsed / 100, theme.trackBg, theme.textMuted);
        const tBarW = inner.addImage(tBar);
        tBarW.imageSize = new Size(barWidth, 4.5);
        tBarW.leftAlignImage();
      }

      inner.addSpacer(5);
      const projRow = inner.addStack();
      projRow.centerAlignContent();
      const paceCycle = st.avgCyclePace;
      const pLeft = projRow.addText(`Ritmo: ${formatGB(paceCycle)} GB/d`);
      pLeft.textColor = new Color(theme.textSub);
      pLeft.font = getTabularFont(8.5, "medium");

      projRow.addSpacer();

      let projText = "";
      let projCol = theme.success;
      if (st.daysLeft !== null && paceCycle > 0.005) {
        const projectedEndAvailable = st.availableGB - (paceCycle * st.daysLeft);
        if (projectedEndAvailable >= 0.05) {
          projText = `Al corte sobrarán ~${formatGBShort(projectedEndAvailable)} GB`;
          projCol = theme.success;
        } else if (st.paceStatus !== "high" && st.estimatedDaysRemaining >= st.daysLeft - 4) {
          projText = `Ritmo equilibrado (~${st.estimatedDaysRemaining}d)`;
          projCol = theme.primary;
        } else {
          projText = st.availableGB <= 0
            ? "Sin saldo disponible"
            : `Se agotan en ~${st.estimatedDaysRemaining} días`;
          projCol = theme.danger;
        }
      } else {
        projText = `Autonomía est.: ~${st.estimatedDaysRemaining} días`;
        projCol = theme.primary;
      }

      const pRight = projRow.addText(projText);
      pRight.textColor = new Color(projCol);
      pRight.font = getTabularFont(8.5, "bold");
      pRight.lineLimit = 1;
    }

    if (showWeeklySpark) {
      const weekly = getLast7DaysConsumption(idx);
      inner.addSpacer(5.5);
      addNativeHairline(inner, theme.border, theme.borderAlpha * 1.2);
      inner.addSpacer(5);

      const wHead = inner.addStack();
      wHead.centerAlignContent();
      addInlineSymbol(wHead, "chart.bar.fill", 8.5, theme.textMuted, "bold");
      wHead.addSpacer(4);
      const wTitle = wHead.addText("CONSUMO DIARIO (7 DÍAS)");
      wTitle.textColor = new Color(theme.textMuted);
      wTitle.font = Font.boldSystemFont(TYPE_SCALE.sectionHeader);
      wHead.addSpacer();
      const wTag = wHead.addText(
        st.realDailyAvg !== null
          ? `Prom. real: ${formatGB(st.realDailyAvg)} G/d`
          : (st.dailyBudgetGB !== null ? `--- Ideal: ${formatGB(st.dailyBudgetGB)} G/d` : "Historial diario")
      );
      wTag.textColor = new Color(theme.textSub);
      wTag.font = getTabularFont(8.2, "medium");
      wTag.lineLimit = 1;

      inner.addSpacer(4);
      const chartImg = drawWeeklyBarChart(barWidth, chartHeight, weekly.days, st.dailyBudgetGB, cInfo.brandColor, theme.danger, theme.textMuted, theme.trackBg);
      const chartW = inner.addImage(chartImg);
      chartW.imageSize = new Size(barWidth, chartHeight);
      chartW.leftAlignImage();
    }

    return card;
  };

  // ======================================================
  // 1. WIDGET PEQUEÑO DUAL (SMALL · 2x2 · ANILLO O BARRA + TOTAL LIBRE)
  // ======================================================
  if (isSmall && isDualActive) {
    renderMacWindowHeader(widget, theme, {
      windowTitle: "Dual-SIM · MX",
      showSimSymbol: true,
      compact: true
    });

    const content = widget.addStack();
    content.layoutVertically();
    content.setPadding(5, 8, 6, 8);

    const renderSmallDualStrip = (idx, lData) => {
      const alias = (settings.aliases && settings.aliases[idx]) || `Línea ${idx}`;
      const cId = (lData && lData.carrier) || getLineCarrierId(settings, idx);
      const cInfo = CARRIERS[cId] || CARRIERS.att;
      const usedRatio = lData ? Math.max(0, Math.min(1, lData.percentUsed / 100)) : 0;
      const accentCol = getConsumptionGradientColor(usedRatio, theme);

      const card = createStyledCard(content, theme, [4, 7, 4, 7], 8.5);
      card.url = `scriptable:///run?scriptName=${encodedScriptName}&refresh=1&line=${idx}${paramSuffix}`;
      const rowWrap = card.addStack();
      rowWrap.centerAlignContent();

      const accent = rowWrap.addImage(drawVerticalAccentPill(cInfo.brandColor, 3, 28));
      accent.imageSize = new Size(3, 28);
      rowWrap.addSpacer(5.5);

      if (vCfg.view === "ring") {
        const ringImg = drawRingGauge(
          28,
          usedRatio,
          theme.trackBg,
          theme,
          3.6,
          lData ? `${Math.round(lData.percentUsed)}%` : "--",
          null,
          theme.textMain,
          theme.textSub
        );
        const rView = rowWrap.addImage(ringImg);
        rView.imageSize = new Size(28, 28);
        rowWrap.addSpacer(6);

        const infoCol = rowWrap.addStack();
        infoCol.layoutVertically();

        const topRow = infoCol.addStack();
        topRow.centerAlignContent();
        const nameLbl = topRow.addText(alias);
        nameLbl.textColor = new Color(theme.textMain);
        nameLbl.font = Font.boldSystemFont(10);
        nameLbl.lineLimit = 1;
        topRow.addSpacer();
        const daysLbl = topRow.addText(lData && lData.daysLeft !== null ? `${lData.daysLeft}d` : "--d");
        daysLbl.textColor = new Color(theme.textMuted);
        daysLbl.font = getTabularFont(8.5, "medium");

        infoCol.addSpacer(1);

        const botRow = infoCol.addStack();
        botRow.bottomAlignContent();
        const gbVal = botRow.addText(lData ? `${formatGBShort(lData.availableGB)} GB` : "-- GB");
        gbVal.textColor = new Color(accentCol);
        gbVal.font = monoBold(12.5);
        gbVal.lineLimit = 1;
        botRow.addSpacer();
        const freeTag = botRow.addText("libres");
        freeTag.textColor = new Color(theme.textSub);
        freeTag.font = Font.systemFont(8);
      } else {
        const strip = rowWrap.addStack();
        strip.layoutVertically();

        const topRow = strip.addStack();
        topRow.centerAlignContent();

        const nameLbl = topRow.addText(alias);
        nameLbl.textColor = new Color(theme.textMain);
        nameLbl.font = Font.boldSystemFont(10);
        nameLbl.lineLimit = 1;

        topRow.addSpacer();

        const daysLbl = topRow.addText(lData && lData.daysLeft !== null ? `${lData.daysLeft}d` : "--d");
        daysLbl.textColor = new Color(theme.textMuted);
        daysLbl.font = getTabularFont(8.5, "medium");

        strip.addSpacer(1.5);

        const valRow = strip.addStack();
        valRow.bottomAlignContent();

        const gbVal = valRow.addText(lData ? `${formatGBShort(lData.availableGB)} GB` : "-- GB");
        gbVal.textColor = new Color(accentCol);
        gbVal.font = monoBold(13);
        gbVal.lineLimit = 1;

        valRow.addSpacer();

        const pctLbl = valRow.addText(lData ? `${Math.round(lData.percentUsed)}%` : "");
        pctLbl.textColor = new Color(theme.textSub);
        pctLbl.font = getTabularFont(8.5, "semibold");

        strip.addSpacer(2.5);

        const barImg = drawFluidBar(layout.smallBarW - 22, 4, usedRatio, theme.trackBg, theme);
        const barView = strip.addImage(barImg);
        barView.imageSize = new Size(layout.smallBarW - 22, 4);
      }
    };

    renderSmallDualStrip(1, data1);
    content.addSpacer(4);
    renderSmallDualStrip(2, data2);
    content.addSpacer(4);

    const sumAvail = (Number(data1?.availableGB) || 0) + (Number(data2?.availableGB) || 0);
    const sumTotal = (Number(data1?.totalGB) || 0) + (Number(data2?.totalGB) || 0);
    const sumConsumed = (Number(data1?.consumedGB) || 0) + (Number(data2?.consumedGB) || 0);
    const sumRatio = sumTotal > 0 ? Math.max(0, Math.min(1, sumConsumed / sumTotal)) : 0;
    const sumCol = getConsumptionGradientColor(sumRatio, theme);

    const miniFootCard = createStyledCard(content, theme, [4, 7, 4, 7], 8);
    const mfRow = miniFootCard.addStack();
    mfRow.centerAlignContent();
    const mfLbl = mfRow.addText(`Total: ${formatGBShort(sumAvail)} GB`);
    mfLbl.textColor = new Color(sumCol);
    mfLbl.font = getTabularFont(9, "bold");
    mfRow.addSpacer();
    const mfPct = mfRow.addText(`${Math.round(sumRatio * 100)}%`);
    mfPct.textColor = new Color(theme.textSub);
    mfPct.font = getTabularFont(8.5, "semibold");

    miniFootCard.addSpacer(2.5);
    const mfBar = drawFluidBar(layout.smallBarW - 10, 4, sumRatio, theme.trackBg, theme);
    const mfBarW = miniFootCard.addImage(mfBar);
    mfBarW.imageSize = new Size(layout.smallBarW - 10, 4);

    return widget;
  }

  // ======================================================
  // 2. WIDGET MEDIANO DUAL (MEDIUM · 2x4 · 2 LÍNEAS)
  // ======================================================
  if (isMedium && isDualActive) {
    const latestSync = (data1 && data1.updatedAt) || (data2 && data2.updatedAt);
    renderMacWindowHeader(widget, theme, {
      windowTitle: "Telecom Monitor · Multi-Línea",
      showSimSymbol: true,
      updatedAt: latestSync,
      compact: false
    });

    const content = widget.addStack();
    content.layoutVertically();
    content.setPadding(6, 10, 7, 10);

    const cols = content.addStack();
    cols.centerAlignContent();

    const renderHalfCard = (idx, lData) => {
      const alias = (settings.aliases && settings.aliases[idx]) || `Línea ${idx}`;
      const cId = (lData && lData.carrier) || getLineCarrierId(settings, idx);
      const cInfo = CARRIERS[cId] || CARRIERS.att;

      const card = createStyledCard(cols, theme, [6, 8, 6, 8], 10);
      card.url = `scriptable:///run?scriptName=${encodedScriptName}&refresh=1&line=${idx}${paramSuffix}`;
      const rowWrap = card.addStack();
      rowWrap.centerAlignContent();

      const accent = rowWrap.addImage(drawVerticalAccentPill(cInfo.brandColor, 3, 58));
      accent.imageSize = new Size(3, 58);
      rowWrap.addSpacer(6.5);

      const innerCard = rowWrap.addStack();
      innerCard.layoutVertically();

      const hRow = innerCard.addStack();
      hRow.centerAlignContent();
      const logoImg = getCachedCarrierBadge(11.5, cId);
      const logoW = hRow.addImage(logoImg);
      logoW.imageSize = new Size(11.5, 11.5);
      hRow.addSpacer(4);
      const lbl = hRow.addText(`${alias} ${lData ? maskPhone(lData.phoneNumber) : ""}`);
      lbl.textColor = new Color(theme.textMain);
      lbl.font = Font.boldSystemFont(10.5);
      lbl.lineLimit = 1;
      lbl.minimumScaleFactor = 0.78;
      hRow.addSpacer();

      const cTag = hRow.addText(cInfo.shortName);
      cTag.textColor = new Color(cInfo.brandColor);
      cTag.font = Font.boldSystemFont(8);

      innerCard.addSpacer(4.5);

      if (!lData) {
        const noD = innerCard.addText("Sin datos");
        noD.textColor = new Color(theme.textSub);
        noD.font = Font.systemFont(11);
        return;
      }

      const st = computeAnalytics(lData, idx);
      const usedRatioLine = Math.max(0, Math.min(1, st.percentUsed / 100));
      const gradCol = getConsumptionGradientColor(usedRatioLine, theme);

      if (vCfg.view === "ring") {
        const midRow = innerCard.addStack();
        midRow.centerAlignContent();

        const rImg = drawRingGauge(
          48,
          usedRatioLine,
          theme.trackBg,
          theme,
          5.2,
          formatGBShort(st.availableGB),
          "GB",
          theme.textMain,
          theme.textSub
        );
        const rW = midRow.addImage(rImg);
        rW.imageSize = new Size(48, 48);

        midRow.addSpacer(6.5);

        const infoCol = midRow.addStack();
        infoCol.layoutVertically();

        const d1 = infoCol.addText(`${formatGBShort(st.consumedGB)}/${formatGBShort(st.totalGB)} GB`);
        d1.textColor = new Color(theme.textMain);
        d1.font = getTabularFont(10.5, "semibold");
        d1.lineLimit = 1;
        d1.minimumScaleFactor = 0.78;

        infoCol.addSpacer(2.5);
        const d2 = infoCol.addText(`Corte: ${st.daysLeft ?? "--"}d`);
        d2.textColor = new Color(theme.primary);
        d2.font = getTabularFont(10.5, "semibold");
        d2.lineLimit = 1;

        infoCol.addSpacer(2.5);
        const d3 = infoCol.addText(`${st.dailyBudgetGB !== null ? formatGB(st.dailyBudgetGB) : "--"} G/d`);
        d3.textColor = new Color(theme.success);
        d3.font = getTabularFont(10, "semibold");
        d3.lineLimit = 1;
      } else {
        const valRow = innerCard.addStack();
        valRow.bottomAlignContent();
        const bigAvail = valRow.addText(`${formatGBShort(st.availableGB)} GB`);
        bigAvail.textColor = new Color(gradCol);
        bigAvail.font = monoBold(16.5);
        bigAvail.lineLimit = 1;
        valRow.addSpacer();
        const pctTxt = valRow.addText(`${Math.round(st.percentUsed)}%`);
        pctTxt.textColor = new Color(theme.textSub);
        pctTxt.font = getTabularFont(10, "bold");

        innerCard.addSpacer(4);
        const barImg = drawFluidBar(layout.halfCardBarW, 5.5, usedRatioLine, theme.trackBg, theme);
        const barW = innerCard.addImage(barImg);
        barW.imageSize = new Size(layout.halfCardBarW, 5.5);

        innerCard.addSpacer(4);
        const metaRow = innerCard.addStack();
        const m1 = metaRow.addText(`Corte: ${st.daysLeft ?? "--"}d`);
        m1.textColor = new Color(theme.primary);
        m1.font = getTabularFont(9.5, "bold");
        metaRow.addSpacer();
        const m2 = metaRow.addText(`${st.dailyBudgetGB !== null ? formatGB(st.dailyBudgetGB) : "--"} G/d`);
        m2.textColor = new Color(theme.success);
        m2.font = getTabularFont(9.5, "semibold");
      }
    };

    renderHalfCard(1, data1);
    cols.addSpacer(7);
    renderHalfCard(2, data2);

    content.addSpacer(5);

    const sumAvail = (Number(data1?.availableGB) || 0) + (Number(data2?.availableGB) || 0);
    const sumTotal = (Number(data1?.totalGB) || 0) + (Number(data2?.totalGB) || 0);
    const sumConsumed = (Number(data1?.consumedGB) || 0) + (Number(data2?.consumedGB) || 0);
    const sumRatio = sumTotal > 0 ? Math.max(0, Math.min(1, sumConsumed / sumTotal)) : 0;
    const sumColor = getConsumptionGradientColor(sumRatio, theme);

    const bottomBarBox = createStyledCard(content, theme, [5, 10, 5, 10], 8.5);
    const bRow = bottomBarBox.addStack();
    bRow.centerAlignContent();

    const bLeft = bRow.addText(`Total libre: ${formatGB(sumAvail)} GB`);
    bLeft.textColor = new Color(sumColor);
    bLeft.font = getTabularFont(10.5, "bold");

    bRow.addSpacer();

    const bRight = bRow.addText(`${formatGB(sumConsumed)} / ${formatGB(sumTotal)} GB (${Math.round(sumRatio * 100)}%)`);
    bRight.textColor = new Color(theme.textSub);
    bRight.font = getTabularFont(9.5, "semibold");

    bottomBarBox.addSpacer(3.5);
    const sumBarImg = drawFluidBar(layout.fullBarW, 5.5, sumRatio, theme.trackBg, theme);
    const sumBarW = bottomBarBox.addImage(sumBarImg);
    sumBarW.imageSize = new Size(layout.fullBarW, 5.5);

    return widget;
  }

  // Helper para el Bento Grid Dual-SIM (usado en Large y XL sin redundancias)
  const renderDualBentoSection = (parentStack, isXLMode = false) => {
    const sumAvail = (Number(data1?.availableGB) || 0) + (Number(data2?.availableGB) || 0);
    const sumTotal = (Number(data1?.totalGB) || 0) + (Number(data2?.totalGB) || 0);
    const sumConsumed = (Number(data1?.consumedGB) || 0) + (Number(data2?.consumedGB) || 0);
    const sumUsedRatio = sumTotal > 0 ? Math.max(0, Math.min(1, sumConsumed / sumTotal)) : 0;
    const sumFreePct = sumTotal > 0 ? Math.max(0, Math.round((sumAvail / sumTotal) * 100)) : 0;
    const sumGradColor = getConsumptionGradientColor(sumUsedRatio, theme);

    const st1 = data1 ? computeAnalytics(data1, 1) : null;
    const st2 = data2 ? computeAnalytics(data2, 2) : null;
    const totalDailyQuota = (st1?.dailyBudgetGB || 0) + (st2?.dailyBudgetGB || 0);
    const totalAvgPace = (st1?.avgCyclePace || 0) + (st2?.avgCyclePace || 0);

    const padV = isXLMode ? 9 : 7.5;
    const bentoGrid = parentStack.addStack();
    bentoGrid.centerAlignContent();

    // Columna Izquierda: Consolidado Dual-SIM
    const leftBox = createStyledCard(bentoGrid, theme, [padV, 10, padV, 10], 10);
    const lTop = leftBox.addStack();
    lTop.centerAlignContent();
    addInlineSymbol(lTop, "chart.pie.fill", 8, theme.textMuted, "bold");
    lTop.addSpacer(3.5);
    const lTitle = lTop.addText("CONSOLIDADO");
    lTitle.textColor = new Color(theme.textMuted);
    lTitle.font = Font.boldSystemFont(TYPE_SCALE.sectionHeader);
    lTop.addSpacer();
    const lPct = lTop.addText(`${Math.round(sumUsedRatio * 100)}% usado`);
    lPct.textColor = new Color(sumGradColor);
    lPct.font = getTabularFont(8.5, "bold");

    leftBox.addSpacer(4);
    const lHero = leftBox.addStack();
    lHero.bottomAlignContent();
    const lBig = lHero.addText(`${formatGB(sumAvail)} GB`);
    lBig.textColor = new Color(sumGradColor);
    lBig.font = monoBold(isXLMode ? 16 : 15);
    lHero.addSpacer(4);
    const lSub = lHero.addText(`libres (${sumFreePct}%)`);
    lSub.textColor = new Color(theme.textSub);
    lSub.font = getTabularFont(TYPE_SCALE.bentoSub, "medium");
    lHero.addSpacer();

    leftBox.addSpacer(4.5);
    const lBar = drawFluidBar(layout.halfCardBarW, 5, sumUsedRatio, theme.trackBg, theme);
    const lBarW = leftBox.addImage(lBar);
    lBarW.imageSize = new Size(layout.halfCardBarW, 5);
    lBarW.leftAlignImage();

    leftBox.addSpacer(4.5);
    const lBot = leftBox.addStack();
    const lBotTxt = lBot.addText(`Usado: ${formatGB(sumConsumed)} / ${formatGB(sumTotal)} GB`);
    lBotTxt.textColor = new Color(theme.textSub);
    lBotTxt.font = getTabularFont(8.5, "medium");
    lBotTxt.lineLimit = 1;
    lBot.addSpacer();

    bentoGrid.addSpacer(7);

    // Columna Derecha: Balance y Próximo Corte
    const rightBox = createStyledCard(bentoGrid, theme, [padV, 10, padV, 10], 10);
    const rTop = rightBox.addStack();
    rTop.centerAlignContent();
    addInlineSymbol(rTop, "waveform.path.ecg", 8, theme.textMuted, "bold");
    rTop.addSpacer(3.5);
    const rTitle = rTop.addText("BALANCE DUAL");
    rTitle.textColor = new Color(theme.textMuted);
    rTitle.font = Font.boldSystemFont(TYPE_SCALE.sectionHeader);
    rTop.addSpacer();
    const rTag = rTop.addText("Combinado");
    rTag.textColor = new Color(theme.primary);
    rTag.font = Font.boldSystemFont(8);

    rightBox.addSpacer(4);
    const rHero = rightBox.addStack();
    rHero.bottomAlignContent();
    const rBig = rHero.addText(`${formatGB(totalDailyQuota)} GB/d`);
    rBig.textColor = new Color(theme.success);
    rBig.font = monoBold(isXLMode ? 16 : 15);
    rHero.addSpacer(4);
    const rSub = rHero.addText("ideal");
    rSub.textColor = new Color(theme.textSub);
    rSub.font = getTabularFont(TYPE_SCALE.bentoSub, "medium");
    rHero.addSpacer();

    rightBox.addSpacer(4.5);
    const rMid = rightBox.addStack();
    const rMidL = rMid.addText("Ritmo actual:");
    rMidL.textColor = new Color(theme.textSub);
    rMidL.font = Font.systemFont(8.5);
    rMid.addSpacer();
    const rMidV = rMid.addText(`${formatGB(totalAvgPace)} GB/d`);
    rMidV.textColor = new Color(totalAvgPace > totalDailyQuota ? theme.warning : theme.textMain);
    rMidV.font = getTabularFont(8.5, "bold");

    rightBox.addSpacer(3);
    const rBot = rightBox.addStack();
    const rBotL = rBot.addText("Próx. corte:");
    rBotL.textColor = new Color(theme.textSub);
    rBotL.font = Font.systemFont(8.5);
    rBot.addSpacer();
    const nextCutDays = Math.min(st1?.daysLeft ?? 999, st2?.daysLeft ?? 999);
    const nextCutLabel = (st1 && st2)
      ? (st1.daysLeft <= st2.daysLeft ? `${st1.daysLeft}d (${st1.cutDateText})` : `${st2.daysLeft}d (${st2.cutDateText})`)
      : (nextCutDays < 999 ? `${nextCutDays}d` : "--");
    const rBotV = rBot.addText(nextCutLabel);
    rBotV.textColor = new Color(theme.primary);
    rBotV.font = getTabularFont(8.5, "bold");
    rBotV.lineLimit = 1;
  };

  // ======================================================
  // 3. WIDGET GRANDE DUAL (LARGE · 4x4 · LLENO DE BORDE A BORDE SIN VACÍOS)
  // ======================================================
  if (isLarge && isDualActive) {
    renderMacWindowHeader(widget, theme, {
      windowTitle: "Telecom Monitor · Multi-Línea",
      showSimSymbol: true,
      updatedAt: (data1 && data1.updatedAt) || (data2 && data2.updatedAt),
      compact: false
    });

    const content = widget.addStack();
    content.layoutVertically();
    content.setPadding(7, 11, 6, 11);

    renderAppleLineDetailCard(content, 1, data1, {
      padV: 6.5,
      padH: 9.5,
      ringSize: 48,
      ringStroke: 5,
      accentHeight: 68,
      barWidth: layout.innerCardBarW,
      compactCycleInline: true
    });

    content.addSpacer(6.5);

    renderAppleLineDetailCard(content, 2, data2, {
      padV: 6.5,
      padH: 9.5,
      ringSize: 48,
      ringStroke: 5,
      accentHeight: 68,
      barWidth: layout.innerCardBarW,
      compactCycleInline: true
    });

    content.addSpacer(6.5);

    // Bento Grid inferior de 2 columnas para aprovechar todo el espacio inferior sin vacíos
    renderDualBentoSection(content, false);

    content.addSpacer();
    const footer = content.addStack();
    footer.centerAlignContent();
    const fLeft = footer.addText("Monitor Dual-SIM · Toca una línea para actualizar");
    fLeft.textColor = new Color(theme.textMuted);
    fLeft.font = Font.systemFont(TYPE_SCALE.footer);
    footer.addSpacer();
    addInlineSymbol(footer, "arrow.clockwise", 7.5, theme.primary, "semibold");
    footer.addSpacer(3);
    const fRight = footer.addText("Sincronizar");
    fRight.textColor = new Color(theme.primary);
    fRight.font = Font.semiboldSystemFont(TYPE_SCALE.footer);

    return widget;
  }

  // ======================================================
  // 4. WIDGET EXTRA GRANDE DUAL (EXTRA LARGE · VERTICAL 4x6 · CLARIDAD TOTAL)
  // ======================================================
  if (isExtraLarge && isDualActive) {
    renderMacWindowHeader(widget, theme, {
      windowTitle: "Telecom Monitor · Multi-Línea",
      showSimSymbol: true,
      updatedAt: (data1 && data1.updatedAt) || (data2 && data2.updatedAt),
      compact: false,
      statusBadge: { text: "DUAL-SIM", color: theme.success }
    });

    const xlContent = widget.addStack();
    xlContent.layoutVertically();
    xlContent.setPadding(12, 12, 10, 12);

    renderAppleLineDetailCard(xlContent, 1, data1, {
      padV: 9.5,
      padH: 11,
      radius: 11,
      ringSize: 58,
      ringStroke: 5.8,
      accentHeight: 156,
      barWidth: layout.innerCardBarW,
      compactCycleInline: false,
      showCycleComparison: true,
      showWeeklySpark: false
    });

    xlContent.addSpacer(10.5);

    renderAppleLineDetailCard(xlContent, 2, data2, {
      padV: 9.5,
      padH: 11,
      radius: 11,
      ringSize: 58,
      ringStroke: 5.8,
      accentHeight: 156,
      barWidth: layout.innerCardBarW,
      compactCycleInline: false,
      showCycleComparison: true,
      showWeeklySpark: false
    });

    xlContent.addSpacer(9);

    // Bento Grid inferior de 2 columnas (Consolidado + Balance Dual-SIM)
    renderDualBentoSection(xlContent, true);

    xlContent.addSpacer(9);

    // Tarjeta inferior de recomendación inteligente (llena el espacio restante del XL con valor accionable)
    const st1Rec = data1 ? computeAnalytics(data1, 1) : null;
    const st2Rec = data2 ? computeAnalytics(data2, 2) : null;
    const a1Name = (settings.aliases && settings.aliases[1]) || "Línea 1";
    const a2Name = (settings.aliases && settings.aliases[2]) || "Línea 2";

    let recLineLabel = a1Name;
    let recDetail = "Sin datos suficientes";
    let recAccent = theme.primary;

    if (st1Rec && st2Rec) {
      if (st1Rec.availableGB <= 0.1 && st2Rec.availableGB <= 0.1) {
        recLineLabel = "Ambas líneas sin saldo";
        recDetail = "Activa ahorro de datos o recarga";
        recAccent = theme.danger;
      } else if (st2Rec.percentAvailable > st1Rec.percentAvailable + 10 || st1Rec.paceStatus === "high") {
        recLineLabel = `${a2Name} ${maskPhone(data2.phoneNumber)}`;
        recDetail = `${Math.round(st2Rec.percentAvailable)}% libre · ${formatGB(st2Rec.dailyBudgetGB)} GB/d`;
        recAccent = theme.success;
      } else {
        recLineLabel = `${a1Name} ${maskPhone(data1.phoneNumber)}`;
        recDetail = `${Math.round(st1Rec.percentAvailable)}% libre · ${formatGB(st1Rec.dailyBudgetGB)} GB/d`;
        recAccent = theme.success;
      }
    } else if (st1Rec) {
      recLineLabel = `${a1Name} ${maskPhone(data1.phoneNumber)}`;
      recDetail = `${Math.round(st1Rec.percentAvailable)}% libre`;
    }

    const recCard = createStyledCard(xlContent, theme, [8, 11, 8, 11], 10, {
      tintHex: recAccent,
      tintAlpha: 0.08,
      borderAlpha: 0.28
    });
    const recRow = recCard.addStack();
    recRow.centerAlignContent();
    addInlineSymbol(recRow, "sparkles", 9.5, recAccent, "bold");
    recRow.addSpacer(5);
    const recTitle = recRow.addText("Usar hoy para datos:");
    recTitle.textColor = new Color(theme.textSub);
    recTitle.font = Font.systemFont(9.5);
    recRow.addSpacer(4);
    const recVal = recRow.addText(recLineLabel);
    recVal.textColor = new Color(theme.textMain);
    recVal.font = Font.boldSystemFont(9.8);
    recVal.lineLimit = 1;
    recRow.addSpacer();
    const recSub = recRow.addText(recDetail);
    recSub.textColor = new Color(recAccent);
    recSub.font = getTabularFont(9, "bold");
    recSub.lineLimit = 1;

    xlContent.addSpacer();
    const footer = xlContent.addStack();
    footer.centerAlignContent();
    const fLeft = footer.addText(`${APP_CONFIG.brandSignature} · Dual-SIM`);
    fLeft.textColor = new Color(theme.textMuted);
    fLeft.font = Font.systemFont(TYPE_SCALE.footer);
    footer.addSpacer();
    addInlineSymbol(footer, "arrow.clockwise", 8, theme.primary, "semibold");
    footer.addSpacer(3);
    const fRight = footer.addText("Toca una línea para sincronizar");
    fRight.textColor = new Color(theme.primary);
    fRight.font = Font.semiboldSystemFont(TYPE_SCALE.footer);

    return widget;
  }

  // ======================================================
  // ESTADO SIN CONFIGURAR (1 LÍNEA)
  // ======================================================
  if (!data) {
    renderMacWindowHeader(widget, theme, {
      windowTitle: `${carrierInfo.name} · Sin configurar`,
      carrierId: lineCarrierId,
      compact: isSmall
    });
    const content = widget.addStack();
    content.layoutVertically();
    content.setPadding(14, 14, 14, 14);
    const title = content.addText(`${APP_CONFIG.appName} · ${lineAlias}`);
    title.textColor = new Color(theme.primary);
    title.font = Font.boldSystemFont(13);
    content.addSpacer(6);
    const msg = content.addText("Sin datos en caché. Toca la ventana para configurar y sincronizar.");
    msg.textColor = new Color(theme.textSub);
    msg.font = Font.systemFont(11.5);
    return widget;
  }

  const stats = computeAnalytics(data, targetLine);
  const progressRatio = stats.percentUsed / 100;
  const ringAccentColor = getConsumptionGradientColor(progressRatio, theme);
  const displayTitle = vCfg.effectiveLineCount === 2
    ? `${lineAlias} · ${carrierInfo.shortName}`
    : sanitizePlanName(data.planName, `${carrierInfo.name} · Resumen`);

  // ======================================================
  // 5. WIDGET PEQUEÑO INDIVIDUAL (SMALL · 2x2 · 1 LÍNEA)
  // ======================================================
  if (isSmall) {
    renderMacWindowHeader(widget, theme, {
      windowTitle: vCfg.effectiveLineCount === 2 ? lineAlias : `${carrierInfo.shortName} · ${stats.daysLeft ?? "--"}d`,
      carrierId: lineCarrierId,
      compact: true
    });

    const content = widget.addStack();
    content.layoutVertically();
    content.setPadding(8, 12, 9, 12);

    if (vCfg.view === "ring") {
      const centerRow = content.addStack();
      centerRow.addSpacer();
      const ringImg = drawRingGauge(
        74,
        progressRatio,
        theme.trackBg,
        theme,
        7.5,
        formatGBShort(stats.availableGB),
        "GB DISP.",
        theme.textMain,
        theme.textSub
      );
      const imgWidget = centerRow.addImage(ringImg);
      imgWidget.imageSize = new Size(74, 74);
      centerRow.addSpacer();
    } else {
      content.addSpacer(2);
      const bigNum = content.addText(`${formatGB(stats.availableGB)} GB`);
      bigNum.textColor = new Color(ringAccentColor);
      bigNum.font = monoBold(22);
      bigNum.minimumScaleFactor = 0.75;
      bigNum.lineLimit = 1;

      const subNum = content.addText(`de ${formatGB(stats.totalGB)} GB totales`);
      subNum.textColor = new Color(theme.textSub);
      subNum.font = getTabularFont(10.5, "regular");
      subNum.lineLimit = 1;

      content.addSpacer(6);

      const barImg = drawFluidBar(layout.smallBarW - 10, 7, progressRatio, theme.trackBg, theme);
      const barView = content.addImage(barImg);
      barView.imageSize = new Size(layout.smallBarW - 10, 7);
    }

    content.addSpacer();

    const footer = content.addStack();
    footer.centerAlignContent();

    const quotaShort = stats.dailyBudgetGB !== null ? ` · ${formatGB(stats.dailyBudgetGB)}G/d` : "";
    const usedLbl = footer.addText(`${Math.round(stats.percentUsed)}%${quotaShort}`);
    usedLbl.textColor = new Color(ringAccentColor);
    usedLbl.font = getTabularFont(9.5, "semibold");
    usedLbl.lineLimit = 1;

    footer.addSpacer();

    const timeLbl = footer.addText(vCfg.effectiveLineCount === 2 && stats.daysLeft !== null ? `${stats.daysLeft}d` : formatTime(data.updatedAt));
    timeLbl.textColor = new Color(theme.textMuted);
    timeLbl.font = getTabularFont(9.5, "regular");

    return widget;
  }

  // ======================================================
  // 6. WIDGET MEDIANO INDIVIDUAL (MEDIUM · 2x4 · 1 LÍNEA)
  // ======================================================
  if (isMedium) {
    const macTitle = vCfg.effectiveLineCount === 2
      ? `${carrierInfo.name} · ${lineAlias} ${maskPhone(data.phoneNumber)}`
      : `${displayTitle}`;

    renderMacWindowHeader(widget, theme, {
      windowTitle: macTitle,
      carrierId: lineCarrierId,
      updatedAt: data.updatedAt,
      compact: false
    });

    const content = widget.addStack();
    content.layoutVertically();
    content.setPadding(6, 12, 7, 12);

    const body = content.addStack();
    body.centerAlignContent();

    const leftCol = body.addStack();
    leftCol.layoutVertically();
    leftCol.centerAlignContent();

    if (vCfg.view === "ring") {
      const ringImg = drawRingGauge(
        66,
        progressRatio,
        theme.trackBg,
        theme,
        7.2,
        `${Math.round(stats.percentUsed)}%`,
        "USADO",
        theme.textMain,
        theme.textSub
      );
      const imgW = leftCol.addImage(ringImg);
      imgW.imageSize = new Size(66, 66);
    } else {
      const pctBig = leftCol.addText(`${Math.round(stats.percentUsed)}%`);
      pctBig.textColor = new Color(ringAccentColor);
      pctBig.font = monoBold(23);
      pctBig.lineLimit = 1;

      const pctSub = leftCol.addText("consumido");
      pctSub.textColor = new Color(theme.textSub);
      pctSub.font = Font.systemFont(10);

      leftCol.addSpacer(4);
      const miniBar = drawFluidBar(98, 6.5, progressRatio, theme.trackBg, theme);
      const miniBarW = leftCol.addImage(miniBar);
      miniBarW.imageSize = new Size(98, 6.5);
    }

    body.addSpacer(10);

    const vSep = body.addStack();
    vSep.size = new Size(1, 58);
    vSep.backgroundColor = new Color(theme.border, theme.borderAlpha * 1.4);

    body.addSpacer(10);

    const rightCol = body.addStack();
    rightCol.layoutVertically();

    const addMetricRow = (symName, symCol, label, value, valueColorHex) => {
      const row = rightCol.addStack();
      row.centerAlignContent();
      addInlineSymbol(row, symName, 9.5, symCol, "semibold");
      row.addSpacer(4.5);
      const l = row.addText(label);
      l.textColor = new Color(theme.textSub);
      l.font = Font.systemFont(10.5);
      l.lineLimit = 1;
      row.addSpacer(4);
      const v = row.addText(value);
      v.textColor = new Color(valueColorHex || theme.textMain);
      v.font = getTabularFont(11, "bold");
      v.minimumScaleFactor = 0.72;
      v.lineLimit = 1;
    };

    addMetricRow("arrow.down.circle.fill", theme.textSub, "Consumidos", `${formatGB(stats.consumedGB)} / ${formatGB(stats.totalGB)} GB`, theme.textMain);
    rightCol.addSpacer(3.5);
    addMetricRow(
      "calendar",
      theme.primary,
      "Corte",
      stats.daysLeft !== null ? `${stats.daysLeft} días (${stats.cutDateText || ""})` : "--",
      theme.primary
    );
    rightCol.addSpacer(3.5);
    addMetricRow(
      "speedometer",
      stats.paceStatus === "high" ? theme.warning : theme.success,
      "Cuota diaria",
      stats.dailyBudgetGB !== null ? `${formatGB(stats.dailyBudgetGB)} GB / día` : "--",
      stats.paceStatus === "high" ? theme.warning : theme.success
    );

    content.addSpacer(5);

    const bottomBar = createStyledCard(content, theme, [5, 10, 5, 10], 8.5);
    const bTop = bottomBar.addStack();
    bTop.centerAlignContent();

    const availTxt = bTop.addText(`Disponible: ${formatGB(stats.availableGB)} GB`);
    availTxt.textColor = new Color(ringAccentColor);
    availTxt.font = getTabularFont(10.5, "bold");
    availTxt.lineLimit = 1;

    bTop.addSpacer();

    const paceBadge = bTop.addText(
      data.cashBalance !== null
        ? `$${Number(data.cashBalance).toFixed(2)} · ${stats.paceLabel}`
        : `${Math.round(stats.percentAvailable)}% libre · ${stats.paceLabel}`
    );
    paceBadge.textColor = new Color(stats.paceStatus === "high" ? theme.warning : theme.textSub);
    paceBadge.font = getTabularFont(9.5, "semibold");
    paceBadge.lineLimit = 1;

    bottomBar.addSpacer(3.5);
    const singleBarImg = drawFluidBar(layout.fullBarW, 5.5, progressRatio, theme.trackBg, theme);
    const singleBarW = bottomBar.addImage(singleBarImg);
    singleBarW.imageSize = new Size(layout.fullBarW, 5.5);

    return widget;
  }

  // ======================================================
  // 7. WIDGET GRANDE & EXTRA GRANDE INDIVIDUAL (LARGE / EXTRA LARGE · 1 LÍNEA)
  // ======================================================
  const largeWindowTitle = vCfg.effectiveLineCount === 2
    ? `${carrierInfo.name} · ${lineAlias} ${maskPhone(data.phoneNumber)}`
    : `${sanitizePlanName(data.planName, carrierInfo.defaultPlan)}`;

  renderMacWindowHeader(widget, theme, {
    windowTitle: largeWindowTitle,
    carrierId: lineCarrierId,
    updatedAt: data.updatedAt,
    compact: false
  });

  const content = widget.addStack();
  content.layoutVertically();
  content.setPadding(isExtraLarge ? 14 : 10, isExtraLarge ? 16 : 14, isExtraLarge ? 12 : 10, isExtraLarge ? 16 : 14);

  const subHeader = content.addStack();
  subHeader.centerAlignContent();

  const subBrand = subHeader.addText(APP_CONFIG.brandSignature);
  subBrand.textColor = new Color(theme.textMuted);
  subBrand.font = Font.boldSystemFont(9.5);

  subHeader.addSpacer();

  const paceColor =
    stats.paceStatus === "high"
      ? theme.danger
      : stats.paceStatus === "good"
        ? theme.success
        : theme.primary;
  const pacePill = subHeader.addStack();
  pacePill.centerAlignContent();
  pacePill.backgroundColor = new Color(paceColor, 0.14);
  pacePill.borderColor = new Color(paceColor, 0.40);
  pacePill.borderWidth = 0.75;
  pacePill.cornerRadius = 6;
  pacePill.setPadding(2.5, 8, 2.5, 8);
  const paceSym = stats.paceStatus === "high" ? "exclamationmark.triangle.fill" : "checkmark.circle.fill";
  addInlineSymbol(pacePill, paceSym, 8.5, paceColor, "bold");
  pacePill.addSpacer(4);
  const paceTxt = pacePill.addText(stats.paceLabel);
  paceTxt.textColor = new Color(paceColor);
  paceTxt.font = Font.boldSystemFont(9);

  content.addSpacer(isExtraLarge ? 12 : 8);

  if (vCfg.view === "bar") {
    const mainCard = createStyledCard(content, theme, [11, 13, 11, 13], 11);

    const mTop = mainCard.addStack();
    mTop.bottomAlignContent();
    const bigFree = mTop.addText(`${formatGB(stats.availableGB)} GB`);
    bigFree.textColor = new Color(ringAccentColor);
    bigFree.font = monoBold(isExtraLarge ? 28 : 24);
    bigFree.lineLimit = 1;

    mTop.addSpacer(6);
    const freeSub = mTop.addText(`disponibles de ${formatGB(stats.totalGB)} GB`);
    freeSub.textColor = new Color(theme.textSub);
    freeSub.font = getTabularFont(11, "regular");

    mTop.addSpacer();
    const pctBadge = mTop.addText(`${Math.round(stats.percentUsed)}%`);
    pctBadge.textColor = new Color(ringAccentColor);
    pctBadge.font = getTabularFont(14, "bold");

    mainCard.addSpacer(6);
    const heroBarImg = drawFluidBar(layout.fullBarW, 9, progressRatio, theme.trackBg, theme);
    const heroBarW = mainCard.addImage(heroBarImg);
    heroBarW.imageSize = new Size(layout.fullBarW, 9);

    content.addSpacer(isExtraLarge ? 11 : 8);

    const dualRow = content.addStack();
    dualRow.centerAlignContent();

    const createMiniCard = (parentStack, symName, titleTxt, valueTxt, subTxt, accentHex) => {
      const card = createStyledCard(parentStack, theme, [9, 11, 9, 11], 10);
      const tRow = card.addStack();
      tRow.centerAlignContent();
      addInlineSymbol(tRow, symName, 8.5, theme.textMuted, "bold");
      tRow.addSpacer(4);
      const t = tRow.addText(titleTxt);
      t.textColor = new Color(theme.textMuted);
      t.font = Font.boldSystemFont(8.5);
      tRow.addSpacer();

      card.addSpacer(3);
      const val = card.addText(valueTxt);
      val.textColor = new Color(accentHex);
      val.font = monoBold(isExtraLarge ? 15 : 13.5);
      val.lineLimit = 1;

      if (subTxt) {
        const sub = card.addText(subTxt);
        sub.textColor = new Color(theme.textSub);
        sub.font = getTabularFont(9.5, "regular");
        sub.lineLimit = 1;
      }
    };

    createMiniCard(dualRow, "arrow.down.circle.fill", "CONSUMIDO", `${formatGB(stats.consumedGB)} GB`, `Bolsa de ${formatGB(stats.totalGB)} GB`, theme.textMain);
    dualRow.addSpacer(8);
    createMiniCard(dualRow, "speedometer", "CUOTA DIARIA", stats.dailyBudgetGB !== null ? `${formatGB(stats.dailyBudgetGB)} GB/d` : "--", `Para ${stats.daysLeft ?? "--"} días restantes`, theme.success);
  } else {
    const heroSection = content.addStack();
    heroSection.centerAlignContent();

    const ringDim = isExtraLarge ? 116 : 96;
    const ringImg = drawRingGauge(
      ringDim,
      progressRatio,
      theme.trackBg,
      theme,
      isExtraLarge ? 11 : 9.5,
      formatGBShort(stats.availableGB),
      "GB LIBRES",
      theme.textMain,
      theme.textSub
    );
    const ringView = heroSection.addImage(ringImg);
    ringView.imageSize = new Size(ringDim, ringDim);

    heroSection.addSpacer(14);

    const cardsCol = heroSection.addStack();
    cardsCol.layoutVertically();

    const createStatCard = (symName, titleTxt, valueTxt, subTxt, accentHex) => {
      const card = createStyledCard(cardsCol, theme, [isExtraLarge ? 10 : 7.5, 12, isExtraLarge ? 10 : 7.5, 12], 10);
      const topR = card.addStack();
      topR.centerAlignContent();
      addInlineSymbol(topR, symName, 8.5, theme.textMuted, "bold");
      topR.addSpacer(4);
      const t = topR.addText(titleTxt);
      t.textColor = new Color(theme.textMuted);
      t.font = Font.boldSystemFont(8.5);
      topR.addSpacer();

      card.addSpacer(2.5);
      const val = card.addText(valueTxt);
      val.textColor = new Color(accentHex);
      val.font = monoBold(isExtraLarge ? 16 : 14.5);

      if (subTxt) {
        const sub = card.addText(subTxt);
        sub.textColor = new Color(theme.textSub);
        sub.font = getTabularFont(9.5, "regular");
      }
    };

    createStatCard(
      "arrow.down.circle.fill",
      "CONSUMIDO DEL CICLO",
      `${formatGB(stats.consumedGB)} GB`,
      `${Math.round(stats.percentUsed)}% de ${formatGB(stats.totalGB)} GB totales`,
      theme.textMain
    );

    cardsCol.addSpacer(7);

    createStatCard(
      "speedometer",
      "DISPONIBILIDAD DIARIA",
      stats.dailyBudgetGB !== null ? `${formatGB(stats.dailyBudgetGB)} GB / día` : "--",
      stats.realDailyAvg !== null
        ? `Tu promedio real: ${formatGB(stats.realDailyAvg)} GB/día`
        : `Para rendir ${stats.daysLeft ?? "--"} días restantes`,
      theme.success
    );
  }

  content.addSpacer(isExtraLarge ? 12 : 8);

  const cycleBox = createStyledCard(content, theme, [isExtraLarge ? 11 : 8.5, 12, isExtraLarge ? 11 : 8.5, 12], 10);

  const cHeader = cycleBox.addStack();
  cHeader.centerAlignContent();
  addInlineSymbol(cHeader, "calendar.badge.clock", 9, theme.textMuted, "bold");
  cHeader.addSpacer(4);
  const cTitle = cHeader.addText("PROGRESO DEL CICLO DE FACTURACIÓN");
  cTitle.textColor = new Color(theme.textMuted);
  cTitle.font = Font.boldSystemFont(8.5);
  cHeader.addSpacer();
  const cCut = cHeader.addText(
    stats.daysLeft !== null ? `Corte: ${stats.cutDateText} (${stats.daysLeft}d)` : "Sin fecha de corte"
  );
  cCut.textColor = new Color(theme.primary);
  cCut.font = getTabularFont(9.5, "semibold");

  cycleBox.addSpacer(5);

  const dBarImg = drawFluidBar(layout.fullBarW, 7, progressRatio, theme.trackBg, theme);
  const dBarW = cycleBox.addImage(dBarImg);
  dBarW.imageSize = new Size(layout.fullBarW, 7);

  if (stats.cyclePercentElapsed !== null) {
    cycleBox.addSpacer(4);
    const tBarImg = drawFluidBar(layout.fullBarW, 5, stats.cyclePercentElapsed / 100, theme.trackBg, theme.textMuted);
    const tBarW = cycleBox.addImage(tBarImg);
    tBarW.imageSize = new Size(layout.fullBarW, 5);

    cycleBox.addSpacer(4.5);
    const legend = cycleBox.addStack();
    const l1 = legend.addText(`● Datos usados: ${Math.round(stats.percentUsed)}%`);
    l1.textColor = new Color(ringAccentColor);
    l1.font = getTabularFont(9, "medium");
    legend.addSpacer(12);
    const l2 = legend.addText(`● Tiempo transcurrido: ${Math.round(stats.cyclePercentElapsed)}%`);
    l2.textColor = new Color(theme.textSub);
    l2.font = getTabularFont(9, "medium");
  }

  content.addSpacer(isExtraLarge ? 11 : 8);

  const weekly = getLast7DaysConsumption(targetLine);
  if (isExtraLarge || weekly.hasEnoughData) {
    const chartBox = createStyledCard(content, theme, [isExtraLarge ? 11 : 8.5, 12, isExtraLarge ? 11 : 8.5, 12], 10);
    const wHead = chartBox.addStack();
    wHead.centerAlignContent();
    addInlineSymbol(wHead, "chart.bar.fill", 9, theme.textMuted, "bold");
    wHead.addSpacer(4);
    const wTitle = wHead.addText("CONSUMO DIARIO (ÚLTIMOS 7 DÍAS)");
    wTitle.textColor = new Color(theme.textMuted);
    wTitle.font = Font.boldSystemFont(8.5);
    wHead.addSpacer();
    const wLegend = wHead.addText("--- Cuota ideal");
    wLegend.textColor = new Color(theme.textSub);
    wLegend.font = Font.systemFont(8.5);

    chartBox.addSpacer(5);
    const chartH = isExtraLarge ? 56 : 38;
    const chartImg = drawWeeklyBarChart(layout.fullBarW, chartH, weekly.days, stats.dailyBudgetGB, theme.primary, theme.danger, theme.textMuted, theme.trackBg);
    const chartW = chartBox.addImage(chartImg);
    chartW.imageSize = new Size(layout.fullBarW, chartH);
  }

  if (isExtraLarge || !weekly.hasEnoughData) {
    if (isExtraLarge) content.addSpacer(11);
    const perfBox = createStyledCard(content, theme, [isExtraLarge ? 11 : 8.5, 12, isExtraLarge ? 11 : 8.5, 12], 10);
    const pHead = perfBox.addStack();
    pHead.centerAlignContent();
    addInlineSymbol(pHead, "waveform.path.ecg", 9, theme.textMuted, "bold");
    pHead.addSpacer(4);
    const pTitle = pHead.addText("ANÁLISIS DE RENDIMIENTO DEL PLAN");
    pTitle.textColor = new Color(theme.textMuted);
    pTitle.font = Font.boldSystemFont(8.5);
    pHead.addSpacer();
    const pTag = pHead.addText(
      data.cashBalance !== null
        ? `Saldo: $${Number(data.cashBalance).toFixed(2)}`
        : data.socialStatus
          ? "Redes Ilimitadas"
          : `Bolsa: ${formatGB(stats.totalGB)} GB`
    );
    pTag.textColor = new Color(theme.success);
    pTag.font = Font.semiboldSystemFont(8.5);

    perfBox.addSpacer(6);

    const grid = perfBox.addStack();
    grid.centerAlignContent();

    const col1 = grid.addStack();
    col1.layoutVertically();
    const c1Val = col1.addText(`${Math.round(stats.percentAvailable)}%`);
    c1Val.textColor = new Color(ringAccentColor);
    c1Val.font = monoBold(isExtraLarge ? 15.5 : 14);
    const c1Sub = col1.addText("Saldo intacto");
    c1Sub.textColor = new Color(theme.textMuted);
    c1Sub.font = Font.systemFont(9);

    grid.addSpacer();

    const col2 = grid.addStack();
    col2.layoutVertically();
    const c2Val = col2.addText(`${formatGB(stats.avgCyclePace)} GB/d`);
    c2Val.textColor = new Color(theme.textMain);
    c2Val.font = monoBold(isExtraLarge ? 15.5 : 14);
    const c2Sub = col2.addText("Ritmo acumulado");
    c2Sub.textColor = new Color(theme.textMuted);
    c2Sub.font = Font.systemFont(9);

    grid.addSpacer();

    const col3 = grid.addStack();
    col3.layoutVertically();
    const c3Val = col3.addText(stats.availableGB <= 0 ? "0 días" : `~${stats.estimatedDaysRemaining} días`);
    c3Val.textColor = new Color(stats.availableGB <= 0 ? theme.danger : theme.primary);
    c3Val.font = monoBold(isExtraLarge ? 15.5 : 14);
    const c3Sub = col3.addText("Autonomía est.");
    c3Sub.textColor = new Color(theme.textMuted);
    c3Sub.font = Font.systemFont(9);
  }

  content.addSpacer();

  const footer = content.addStack();
  footer.centerAlignContent();
  const upd = footer.addText(`Actualizado ${formatDateShort(data.updatedAt)} · ${formatTime(data.updatedAt)}`);
  upd.textColor = new Color(theme.textMuted);
  upd.font = getTabularFont(9, "regular");
  footer.addSpacer();
  addInlineSymbol(footer, "arrow.clockwise", 8, theme.primary, "semibold");
  footer.addSpacer(3);
  const tapHint = footer.addText("Toca para sincronizar");
  tapHint.textColor = new Color(theme.primary);
  tapHint.font = Font.semiboldSystemFont(9);

  return widget;
}

// ======================================================
// PANEL DE CONTROL NATIVO APPLE HIG (WKWebView EN VIVO SIN PARPADEO)
// ======================================================

function buildAppleHIGAppHTML(initialStateJSON, startInWizard = false) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<style>
  :root {
    --bg: #F2F2F7;
    --card: #FFFFFF;
    --card-elevated: #FFFFFF;
    --text: #000000;
    --text-sec: #8E8E93;
    --sep: rgba(60, 60, 67, 0.14);
    --blue: #007AFF;
    --green: #34C759;
    --red: #FF3B30;
    --orange: #FF9500;
    --purple: #AF52DE;
    --indigo: #5856D6;
    --seg-bg: rgba(118, 118, 128, 0.12);
    --seg-thumb: #FFFFFF;
    --input-bg: rgba(118, 118, 128, 0.08);
    --nav-bg: rgba(242, 242, 247, 0.82);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #000000;
      --card: #1C1C1E;
      --card-elevated: #2C2C2E;
      --text: #FFFFFF;
      --text-sec: #8E8E93;
      --sep: rgba(84, 84, 88, 0.36);
      --blue: #0A84FF;
      --green: #30D158;
      --red: #FF453A;
      --orange: #FF9F0A;
      --purple: #BF5AF2;
      --indigo: #5E5CE6;
      --seg-bg: rgba(118, 118, 128, 0.24);
      --seg-thumb: #3A3A3C;
      --input-bg: rgba(118, 118, 128, 0.18);
      --nav-bg: rgba(28, 28, 30, 0.82);
    }
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", sans-serif; }
  body { margin: 0; padding: 0; background: var(--bg); color: var(--text); overflow-x: hidden; user-select: none; -webkit-user-select: none; }

  .screen {
    position: fixed; inset: 0; background: var(--bg);
    overflow-y: auto; -webkit-overflow-scrolling: touch;
    transition: transform 0.34s cubic-bezier(0.28, 0.84, 0.42, 1), opacity 0.28s ease;
    padding-bottom: calc(34px + env(safe-area-inset-bottom));
  }
  .screen.hidden-right { transform: translateX(100%); pointer-events: none; }
  .screen.hidden-left { transform: translateX(-28%); opacity: 0.5; pointer-events: none; }

  .nav-bar {
    position: sticky; top: 0; z-index: 20;
    background: var(--nav-bg);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    border-bottom: 0.5px solid var(--sep);
    padding: calc(10px + env(safe-area-inset-top)) 16px 10px;
    display: flex; align-items: center; justify-content: space-between;
    min-height: 46px;
  }
  .nav-btn {
    color: var(--blue); font-size: 16px; font-weight: 400;
    background: none; border: none; padding: 4px 0; cursor: pointer;
    display: flex; align-items: center; gap: 4px;
  }
  .nav-btn.bold { font-weight: 600; }
  .nav-title { font-size: 16px; font-weight: 600; letter-spacing: -0.2px; }

  .large-title-wrap { padding: 14px 20px 6px; }
  .large-title { font-size: 30px; font-weight: 700; letter-spacing: -0.6px; margin: 0; }
  .large-subtitle { font-size: 13px; color: var(--text-sec); margin: 3px 0 0; }

  .section-header {
    font-size: 12px; font-weight: 600; color: var(--text-sec);
    text-transform: uppercase; letter-spacing: 0.4px;
    padding: 18px 20px 6px 32px;
  }
  .group-card {
    margin: 0 16px; background: var(--card);
    border-radius: 14px; overflow: hidden;
  }
  .row {
    display: flex; align-items: center; justify-content: space-between;
    padding: 12px 16px; min-height: 48px; position: relative;
    transition: background 0.15s ease;
  }
  .row.tappable:active { background: var(--seg-bg); }
  .row:not(:last-child)::after {
    content: ""; position: absolute; left: 54px; right: 0; bottom: 0;
    height: 0.5px; background: var(--sep);
  }
  .row.no-icon:not(:last-child)::after { left: 16px; }
  .row-left { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
  .icon-badge {
    width: 28px; height: 28px; border-radius: 7px;
    display: flex; align-items: center; justify-content: center;
    color: #FFFFFF; flex-shrink: 0;
  }
  .row-text { display: flex; flex-direction: column; min-width: 0; }
  .row-title { font-size: 16px; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row-sub { font-size: 12px; color: var(--text-sec); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row-right { display: flex; align-items: center; gap: 6px; color: var(--text-sec); font-size: 15px; flex-shrink: 0; }
  .chevron { font-size: 17px; font-weight: 600; opacity: 0.45; }

  .lines-grid { display: flex; flex-direction: column; gap: 10px; margin: 10px 16px 0; }
  .health-card {
    background: var(--card); border-radius: 16px; padding: 14px 16px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.04);
  }
  .hc-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .hc-carrier { display: flex; align-items: center; gap: 9px; }
  .carrier-logo-wrap {
    width: 26px; height: 26px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; overflow: hidden;
  }
  .hc-alias { font-size: 16px; font-weight: 600; }
  .hc-phone { font-size: 13px; color: var(--text-sec); font-weight: 400; }
  .hc-sync-btn {
    background: var(--seg-bg); border: none; border-radius: 14px;
    padding: 5px 10px; font-size: 12px; font-weight: 600; color: var(--blue);
    display: flex; align-items: center; gap: 4px; cursor: pointer;
  }
  .hc-sync-btn:active { opacity: 0.6; }
  .hc-main { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8px; }
  .hc-gb { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.5px; }
  .hc-gb span { font-size: 14px; font-weight: 600; color: var(--text-sec); }
  .hc-meta { font-size: 12.5px; color: var(--text-sec); font-variant-numeric: tabular-nums; }
  .progress-track { width: 100%; height: 8px; background: var(--seg-bg); border-radius: 99px; overflow: hidden; }
  .progress-fill { height: 100%; border-radius: 99px; transition: width 0.45s ease, background 0.3s ease; }
  .hc-foot { display: flex; justify-content: space-between; margin-top: 7px; font-size: 11.5px; color: var(--text-sec); }

  .ios-switch {
    position: relative; width: 51px; height: 31px;
    background: var(--seg-bg); border-radius: 99px;
    transition: background 0.25s ease; cursor: pointer; flex-shrink: 0;
  }
  .ios-switch.on { background: var(--green); }
  .ios-switch::after {
    content: ""; position: absolute; top: 2px; left: 2px;
    width: 27px; height: 27px; border-radius: 50%; background: #FFF;
    box-shadow: 0 2px 5px rgba(0,0,0,0.22);
    transition: transform 0.25s cubic-bezier(0.3, 1.3, 0.3, 1);
  }
  .ios-switch.on::after { transform: translateX(20px); }

  .seg-control {
    display: flex; background: var(--seg-bg); border-radius: 9px; padding: 2px;
    position: relative;
  }
  .seg-btn {
    flex: 1; border: none; background: transparent; color: var(--text);
    font-size: 12.5px; font-weight: 600; padding: 6px 8px; border-radius: 7px;
    cursor: pointer; transition: all 0.2s ease; z-index: 1;
  }
  .seg-btn.active {
    background: var(--seg-thumb);
    box-shadow: 0 1px 3px rgba(0,0,0,0.14);
  }

  .preview-stage {
    margin: 12px 16px; border-radius: 22px; padding: 18px 16px;
    background: radial-gradient(circle at 20% 20%, #3B82F6 0%, #1D4ED8 45%, #0F172A 100%);
    box-shadow: 0 10px 25px rgba(0,0,0,0.18);
  }
  .mac-widget-sim {
    border-radius: 18px; overflow: hidden;
    border: 1px solid rgba(255,255,255,0.16);
    box-shadow: 0 8px 20px rgba(0,0,0,0.32);
    transition: all 0.28s ease;
  }
  .mac-sim-bar {
    padding: 7px 12px; display: flex; align-items: center; justify-content: space-between;
    border-bottom: 1px solid rgba(255,255,255,0.1);
  }
  .mac-dots { display: flex; gap: 5px; }
  .mac-dots i { width: 8px; height: 8px; border-radius: 50%; display: block; }
  .mac-sim-title { font-size: 11px; font-weight: 600; }
  .mac-sim-body { padding: 12px 14px; display: flex; align-items: center; gap: 14px; }
  .sim-ring {
    width: 64px; height: 64px; border-radius: 50%;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    position: relative; flex-shrink: 0;
  }
  .sim-ring-inner {
    width: 48px; height: 48px; border-radius: 50%;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
  }
  .sim-bar-box {
    width: 90px; flex-shrink: 0; display: none; flex-direction: column;
  }
  .sim-metrics { flex: 1; display: flex; flex-direction: column; gap: 5px; font-size: 11.5px; }
  .sim-row { display: flex; justify-content: space-between; }
  .sim-bottom-bar {
    margin: 0 12px 12px; padding: 7px 10px; border-radius: 9px;
    border: 1px solid rgba(255,255,255,0.12);
  }

  .theme-grid {
    display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;
    margin: 12px 16px;
  }
  .theme-tile {
    background: var(--card); border-radius: 14px; padding: 12px;
    border: 2px solid transparent; cursor: pointer;
    transition: transform 0.15s ease, border-color 0.2s ease;
  }
  .theme-tile:active { transform: scale(0.97); }
  .theme-tile.selected { border-color: var(--blue); }
  .tt-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .tt-swatch {
    width: 32px; height: 32px; border-radius: 9px;
    border: 1px solid rgba(128,128,128,0.25);
    display: flex; align-items: center; justify-content: center;
  }
  .tt-check {
    width: 20px; height: 20px; border-radius: 50%; background: var(--blue);
    color: #FFF; font-size: 12px; font-weight: 700;
    display: flex; align-items: center; justify-content: center;
    opacity: 0; transition: opacity 0.2s ease;
  }
  .theme-tile.selected .tt-check { opacity: 1; }
  .tt-name { font-size: 13.5px; font-weight: 600; margin-bottom: 6px; }
  .tt-grad { height: 5px; border-radius: 99px; width: 100%; }

  .form-group { padding: 10px 16px; display: flex; flex-direction: column; gap: 6px; }
  .form-label { font-size: 12px; font-weight: 600; color: var(--text-sec); }
  .ios-input {
    width: 100%; background: var(--input-bg); border: 1px solid transparent;
    border-radius: 10px; padding: 11px 12px; font-size: 15px; color: var(--text);
    outline: none; transition: border-color 0.2s ease;
  }
  .ios-input:focus { border-color: var(--blue); }
  .input-status { display: flex; align-items: center; justify-content: space-between; }
  .pill-row { display: flex; gap: 8px; }
  .carrier-pill {
    flex: 1; padding: 9px; border-radius: 10px; border: 1.5px solid var(--sep);
    background: var(--input-bg); color: var(--text); font-size: 14px; font-weight: 600;
    text-align: center; cursor: pointer; transition: all 0.2s ease;
    display: flex; align-items: center; justify-content: center; gap: 7px;
  }
  .carrier-pill.active-att { border-color: #009FDB; background: rgba(0, 159, 219, 0.14); color: #009FDB; }
  .carrier-pill.active-telcel { border-color: #38BDF8; background: rgba(0, 43, 128, 0.22); color: #38BDF8; }

  .primary-action-btn {
    margin: 18px 16px 0; width: calc(100% - 32px);
    background: var(--blue); color: #FFFFFF; border: none;
    border-radius: 13px; padding: 14px; font-size: 16px; font-weight: 600;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;
  }
  .primary-action-btn:active { opacity: 0.78; }
  .primary-action-btn:disabled { opacity: 0.45; cursor: not-allowed; }

  @keyframes spin { to { transform: rotate(360deg); } }
  .spinner {
    width: 15px; height: 15px; border: 2px solid currentColor;
    border-top-color: transparent; border-radius: 50%;
    animation: spin 0.75s linear infinite; display: inline-block;
  }

  .toast {
    position: fixed; top: calc(14px + env(safe-area-inset-top)); left: 50%;
    transform: translate(-50%, -140%); z-index: 100;
    background: var(--card-elevated); color: var(--text);
    padding: 10px 18px; border-radius: 99px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.24);
    border: 0.5px solid var(--sep);
    font-size: 13.5px; font-weight: 600;
    transition: transform 0.32s cubic-bezier(0.28, 0.84, 0.42, 1);
    white-space: nowrap;
  }
  .toast.show { transform: translate(-50%, 0); }

  .code-pill {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    background: var(--seg-bg); padding: 2px 7px; border-radius: 6px;
    font-size: 12.5px; color: var(--blue); font-weight: 600;
    word-break: break-all;
  }
</style>
</head>
<body>

<div id="toast" class="toast">Listo</div>

<!-- ==================== PANTALLA 1: MENÚ PRINCIPAL ==================== -->
<div id="screen-main" class="screen">
  <div class="nav-bar">
    <span style="width:60px"></span>
    <span class="nav-title">JBDA Monitor</span>
    <button class="nav-btn bold" onclick="closeApp()">Listo</button>
  </div>

  <div class="large-title-wrap">
    <h1 class="large-title">Monitor Móvil MX</h1>
    <p class="large-subtitle" id="header-subtitle">Panel de Control · iOS & macOS Style</p>
  </div>

  <div id="lines-container" class="lines-grid"></div>

  <div class="section-header">Sincronización</div>
  <div class="group-card">
    <div class="row tappable" onclick="triggerSync(null)">
      <div class="row-left">
        <div class="icon-badge" style="background: var(--green);">
          <span id="global-sync-icon">↻</span>
        </div>
        <div class="row-text">
          <span class="row-title" id="global-sync-title" style="color: var(--green); font-weight: 600;">Sincronizar todas las líneas</span>
          <span class="row-sub">Consulta saldo en tiempo real y actualiza widgets</span>
        </div>
      </div>
    </div>
  </div>

  <div class="section-header">Apariencia del Widget</div>
  <div class="group-card">
    <div class="row tappable" onclick="navigateTo('screen-themes')">
      <div class="row-left">
        <div class="icon-badge" style="background: var(--purple);">🎨</div>
        <div class="row-text">
          <span class="row-title">Tema visual</span>
          <span class="row-sub">Paletas con vista previa en vivo</span>
        </div>
      </div>
      <div class="row-right">
        <span id="current-theme-label">macOS Sequoia Dark</span>
        <span class="chevron">›</span>
      </div>
    </div>

    <div class="row">
      <div class="row-left">
        <div class="icon-badge" style="background: var(--blue);">◔</div>
        <div class="row-text">
          <span class="row-title">Estilo gráfico</span>
          <span class="row-sub">Anillo circular o Barra fluida</span>
        </div>
      </div>
      <div class="seg-control" style="width: 142px;">
        <button id="seg-ring" class="seg-btn active" onclick="setGraphView('ring')">Anillo</button>
        <button id="seg-bar" class="seg-btn" onclick="setGraphView('bar')">Barra</button>
      </div>
    </div>

    <div class="row tappable" onclick="navigateTo('screen-preview')">
      <div class="row-left">
        <div class="icon-badge" style="background: var(--indigo);"></div>
        <div class="row-text">
          <span class="row-title">Previsualizar widgets nativos</span>
          <span class="row-sub">Small, Medium, Large, XL y Lock Screen</span>
        </div>
      </div>
      <div class="row-right">
        <span>Abrir</span>
        <span class="chevron">›</span>
      </div>
    </div>
  </div>

  <div class="section-header">Líneas y Automatización</div>
  <div class="group-card">
    <div class="row tappable" onclick="navigateTo('screen-aliases')">
      <div class="row-left">
        <div class="icon-badge" style="background: var(--orange);">✎</div>
        <div class="row-text">
          <span class="row-title">Etiquetas de las líneas</span>
          <span class="row-sub">Personaliza nombres sin pedir contraseñas</span>
        </div>
      </div>
      <div class="row-right">
        <span id="line-count-badge">1 línea</span>
        <span class="chevron">›</span>
      </div>
    </div>

    <div class="row">
      <div class="row-left">
        <div class="icon-badge" style="background: var(--red);">🔔</div>
        <div class="row-text">
          <span class="row-title">Alertas de saldo bajo</span>
          <span class="row-sub">Notifica con ≤15% libre o ≤2 días</span>
        </div>
      </div>
      <div id="notif-switch" class="ios-switch on" onclick="toggleNotifications()"></div>
    </div>

    <div class="row tappable" onclick="navigateTo('screen-help')">
      <div class="row-left">
        <div class="icon-badge" style="background: #8E8E93;">?</div>
        <div class="row-text">
          <span class="row-title">Guía de parámetros y Siri</span>
          <span class="row-sub">Toque rápido, filtros y Atajos de iOS</span>
        </div>
      </div>
      <div class="row-right">
        <span class="chevron">›</span>
      </div>
    </div>

    <div class="row tappable" onclick="openWizard()">
      <div class="row-left">
        <div class="icon-badge" style="background: var(--red);">⚙</div>
        <div class="row-text">
          <span class="row-title">Configurar líneas y credenciales</span>
          <span class="row-sub">Operador (AT&T / Telcel), número y clave</span>
        </div>
      </div>
      <div class="row-right">
        <span class="chevron">›</span>
      </div>
    </div>
  </div>
</div>

<!-- ==================== PANTALLA 2: SELECTOR DE TEMAS EN VIVO ==================== -->
<div id="screen-themes" class="screen hidden-right">
  <div class="nav-bar">
    <button class="nav-btn" onclick="goBack()">‹ Ajustes</button>
    <span class="nav-title">Tema Visual</span>
    <button class="nav-btn bold" onclick="applyThemeAndBack()">Aplicar</button>
  </div>

  <div class="preview-stage">
    <div id="live-mac-window" class="mac-widget-sim">
      <div id="live-mac-bar" class="mac-sim-bar">
        <div class="mac-dots">
          <i style="background:#FF5F56"></i>
          <i style="background:#FFBD2E"></i>
          <i style="background:#27C93F"></i>
        </div>
        <span id="live-mac-title" class="mac-sim-title">Telecom Monitor · Vista Previa</span>
      </div>
      <div class="mac-sim-body">
        <div id="live-sim-ring" class="sim-ring">
          <div id="live-sim-ring-inner" class="sim-ring-inner">
            <strong id="live-sim-gb" style="font-size:14px;">3.8</strong>
            <span id="live-sim-unit" style="font-size:8px; opacity:0.75;">GB</span>
          </div>
        </div>
        <div id="live-sim-bar-box" class="sim-bar-box">
          <strong id="live-bar-pct" style="font-size:21px; line-height:1;">24%</strong>
          <span id="live-bar-sub" style="font-size:9.5px; margin:2px 0 5px;">consumido</span>
          <div id="live-mini-track" style="height:6px; border-radius:99px; overflow:hidden;">
            <div id="live-mini-fill" style="width:24%; height:100%; border-radius:99px;"></div>
          </div>
        </div>
        <div class="sim-metrics">
          <div class="sim-row">
            <span id="live-lbl-1">Consumidos</span>
            <strong id="live-val-1">1.20 / 5.00 GB</strong>
          </div>
          <div class="sim-row">
            <span id="live-lbl-2">Corte</span>
            <strong id="live-val-2">18 días</strong>
          </div>
          <div class="sim-row">
            <span id="live-lbl-3">Cuota diaria</span>
            <strong id="live-val-3">0.21 GB/día</strong>
          </div>
        </div>
      </div>
      <div id="live-bottom-box" class="sim-bottom-bar">
        <div style="display:flex; justify-content:space-between; font-size:10px; margin-bottom:5px;">
          <strong id="live-bottom-avail">Disponible: 3.80 GB</strong>
          <span id="live-bottom-pct">76% libre</span>
        </div>
        <div id="live-track" style="height:6px; border-radius:99px; overflow:hidden;">
          <div id="live-fill" style="width:24%; height:100%; border-radius:99px;"></div>
        </div>
      </div>
    </div>
  </div>

  <div style="padding: 0 16px; display:flex; justify-content:space-between; align-items:center;">
    <span class="section-header" style="padding:0;">Selecciona una paleta</span>
    <div class="seg-control" style="width: 136px;">
      <button id="prev-seg-ring" class="seg-btn active" onclick="previewToggleView('ring')">Anillo</button>
      <button id="prev-seg-bar" class="seg-btn" onclick="previewToggleView('bar')">Barra</button>
    </div>
  </div>

  <div id="theme-grid" class="theme-grid"></div>
</div>

<!-- ==================== PANTALLA 3: ETIQUETAS DE LÍNEAS ==================== -->
<div id="screen-aliases" class="screen hidden-right">
  <div class="nav-bar">
    <button class="nav-btn" onclick="goBack()">‹ Ajustes</button>
    <span class="nav-title">Etiquetas</span>
    <button class="nav-btn bold" onclick="saveAliases()">Guardar</button>
  </div>

  <div class="section-header">Personalizar nombres visibles</div>
  <div class="group-card">
    <div class="form-group">
      <label class="form-label">Nombre para Línea 1</label>
      <input id="input-alias-1" class="ios-input" type="text" placeholder="Ej. Personal">
    </div>
    <div id="alias-2-wrap" class="form-group" style="border-top: 0.5px solid var(--sep);">
      <label class="form-label">Nombre para Línea 2</label>
      <input id="input-alias-2" class="ios-input" type="text" placeholder="Ej. Trabajo">
    </div>
  </div>
</div>

<!-- ==================== PANTALLA 4: ESTUDIO DE PREVISUALIZACIÓN POR TAMAÑO ==================== -->
<div id="screen-preview" class="screen hidden-right">
  <div class="nav-bar">
    <button class="nav-btn" onclick="goBack()">‹ Ajustes</button>
    <span class="nav-title">Vista Previa</span>
    <span style="width:60px"></span>
  </div>

  <div style="margin: 12px 16px 8px;">
    <div class="seg-control">
      <button id="sz-small" class="seg-btn" onclick="setPreviewSize('small')">Small</button>
      <button id="sz-medium" class="seg-btn active" onclick="setPreviewSize('medium')">Medium</button>
      <button id="sz-large" class="seg-btn" onclick="setPreviewSize('large')">Large</button>
      <button id="sz-xl" class="seg-btn" onclick="setPreviewSize('xl')">XL</button>
      <button id="sz-lock" class="seg-btn" onclick="setPreviewSize('lock')">Lock</button>
    </div>
  </div>

  <div id="size-preview-stage" class="preview-stage" style="min-height: 250px; display:flex; flex-direction:column; align-items:center; justify-content:center;">
    <div id="size-preview-mount" style="width:100%; display:flex; justify-content:center;"></div>
  </div>

  <div id="preview-line-selector-wrap" style="margin: 10px 16px; display:none;">
    <div class="seg-control">
      <button id="pl-todas" class="seg-btn active" onclick="setPreviewLine('todas')">Ambas (Dual)</button>
      <button id="pl-1" class="seg-btn" onclick="setPreviewLine('1')">Línea 1</button>
      <button id="pl-2" class="seg-btn" onclick="setPreviewLine('2')">Línea 2</button>
    </div>
  </div>

  <div class="section-header">Información del formato</div>
  <div class="group-card" style="padding: 12px 16px; font-size: 13px; color: var(--text-sec); line-height: 1.45;" id="preview-size-desc">
    Widget Mediano (2x4): Muestra el resumen ejecutivo en ventana macOS con barra inferior consolidada.
  </div>
</div>

<!-- ==================== PANTALLA 5: GUÍA DE PARÁMETROS Y SIRI ==================== -->
<div id="screen-help" class="screen hidden-right">
  <div class="nav-bar">
    <button class="nav-btn" onclick="goBack()">‹ Ajustes</button>
    <span class="nav-title">Guía de Widgets</span>
    <span style="width:60px"></span>
  </div>

  <div class="section-header">Toque rápido para actualizar</div>
  <div class="group-card" style="padding: 14px 16px; font-size: 14px; line-height: 1.5;">
    1. Mantén presionado el widget en tu pantalla de inicio y toca <strong>Editar widget</strong>.<br>
    2. En <strong>When Interacting</strong>, selecciona <strong>Open URL</strong>.<br>
    3. Al tocar una tarjeta de línea, se sincronizará esa línea al instante y volverá al inicio.
  </div>

  <div class="section-header">Integración con Siri y Atajos (Shortcuts)</div>
  <div class="group-card" style="padding: 14px 16px; font-size: 13.5px; line-height: 1.5;">
    Crea un atajo en iOS con la acción <strong>Abrir URL</strong> pegando este enlace:<br>
    <div id="siri-shortcut-url" class="code-pill" style="margin-top:8px;">scriptable:///run?scriptName=${encodeURIComponent(Script.name())}&action=check</div>
    <button type="button" onclick="copyShortcutURL()" style="margin-top:10px; width:100%; background:rgba(0,122,255,0.14); color:var(--blue); border:1px solid rgba(0,122,255,0.35); border-radius:9px; padding:8px 12px; font-size:13px; font-weight:600; cursor:pointer;">
      Copiar enlace para Atajos
    </button>
  </div>

  <div class="section-header">Parámetros soportados (Parameter)</div>
  <div class="group-card">
    <div class="row no-icon">
      <div class="row-text">
        <span class="row-title"><span class="code-pill">0</span> o vacío</span>
        <span class="row-sub">Muestra ambas líneas juntas (Modo Dual)</span>
      </div>
    </div>
    <div class="row no-icon">
      <div class="row-text">
        <span class="row-title"><span class="code-pill">solo=1</span> o <span class="code-pill">1</span> (<span id="help-a1">Personal</span>)</span>
        <span class="row-sub">Muestra únicamente la Línea 1</span>
      </div>
    </div>
    <div class="row no-icon">
      <div class="row-text">
        <span class="row-title"><span class="code-pill">solo=2</span> o <span class="code-pill">2</span> (<span id="help-a2">Trabajo</span>)</span>
        <span class="row-sub">Muestra únicamente la Línea 2</span>
      </div>
    </div>
    <div class="row no-icon">
      <div class="row-text">
        <span class="row-title"><span class="code-pill">att</span> o <span class="code-pill">telcel</span></span>
        <span class="row-sub">Filtra directamente por compañía telefónica</span>
      </div>
    </div>
  </div>
</div>

<!-- ==================== PANTALLA 6: ASISTENTE UNIFICADO (SETUP WIZARD) ==================== -->
<div id="screen-wizard" class="screen hidden-right">
  <div class="nav-bar">
    <button id="wiz-cancel-btn" class="nav-btn" onclick="goBack()">Cancelar</button>
    <span class="nav-title">Configurar Líneas</span>
    <span style="width:60px"></span>
  </div>

  <div class="large-title-wrap">
    <h1 class="large-title" style="font-size:24px;">Cuentas Telefónicas</h1>
    <p class="large-subtitle">Tus credenciales se guardan cifradas en el Keychain de iOS.</p>
  </div>

  <div style="margin: 10px 16px;">
    <div class="seg-control">
      <button id="wiz-cnt-1" class="seg-btn active" onclick="setWizardCount(1)">1 Línea</button>
      <button id="wiz-cnt-2" class="seg-btn" onclick="setWizardCount(2)">2 Líneas (Dual-SIM)</button>
    </div>
  </div>

  <div class="section-header">Línea Principal (1)</div>
  <div class="group-card">
    <div class="form-group">
      <label class="form-label">Operador</label>
      <div class="pill-row">
        <div id="w-c1-att" class="carrier-pill active-att" onclick="setWizCarrier(1, 'att')">AT&T México</div>
        <div id="w-c1-telcel" class="carrier-pill" onclick="setWizCarrier(1, 'telcel')">Telcel</div>
      </div>
    </div>
    <div class="form-group" style="border-top: 0.5px solid var(--sep);">
      <label class="form-label">Etiqueta</label>
      <input id="w-alias-1" class="ios-input" type="text" placeholder="Ej. Personal">
    </div>
    <div class="form-group" style="border-top: 0.5px solid var(--sep);">
      <div class="input-status">
        <label class="form-label">Número a 10 dígitos</label>
        <span id="w-phone1-ok" style="font-size:12px; color:var(--green); font-weight:600; display:none;">✓ 10 dígitos</span>
      </div>
      <input id="w-phone-1" class="ios-input" type="tel" maxlength="10" placeholder="5512345678" oninput="validateWizard()">
    </div>
    <div class="form-group" style="border-top: 0.5px solid var(--sep);">
      <label class="form-label">Contraseña del portal</label>
      <input id="w-pass-1" class="ios-input" type="password" placeholder="••••••••" oninput="validateWizard()">
    </div>
  </div>

  <div id="wiz-line2-section" style="display:none;">
    <div class="section-header">Segunda Línea (2)</div>
    <div class="group-card">
      <div class="form-group">
        <label class="form-label">Operador</label>
        <div class="pill-row">
          <div id="w-c2-att" class="carrier-pill active-att" onclick="setWizCarrier(2, 'att')">AT&T México</div>
          <div id="w-c2-telcel" class="carrier-pill" onclick="setWizCarrier(2, 'telcel')">Telcel</div>
        </div>
      </div>
      <div class="form-group" style="border-top: 0.5px solid var(--sep);">
        <label class="form-label">Etiqueta</label>
        <input id="w-alias-2" class="ios-input" type="text" placeholder="Ej. Trabajo">
      </div>
      <div class="form-group" style="border-top: 0.5px solid var(--sep);">
        <div class="input-status">
          <label class="form-label">Número a 10 dígitos</label>
          <span id="w-phone2-ok" style="font-size:12px; color:var(--green); font-weight:600; display:none;">✓ 10 dígitos</span>
        </div>
        <input id="w-phone-2" class="ios-input" type="tel" maxlength="10" placeholder="5587654321" oninput="validateWizard()">
      </div>
      <div class="form-group" style="border-top: 0.5px solid var(--sep);">
        <label class="form-label">Contraseña del portal</label>
        <input id="w-pass-2" class="ios-input" type="password" placeholder="••••••••" oninput="validateWizard()">
      </div>
    </div>
  </div>

  <button id="wiz-save-btn" class="primary-action-btn" onclick="submitWizard()">Guardar y Sincronizar</button>
</div>

<script>
  let STATE = ${initialStateJSON};
  let navStack = ["screen-main"];
  let draftTheme = STATE.settings.theme || "macos";
  let draftView = STATE.settings.view === "bar" ? "bar" : "ring";
  let wizCount = STATE.settings.lineCount || 1;
  let wizCarriers = {
    1: (STATE.settings.carriers && STATE.settings.carriers[1]) || "att",
    2: (STATE.settings.carriers && STATE.settings.carriers[2]) || "att"
  };

  function getCarrierLogoSVG(carrierId, size = 26) {
    if (carrierId === "telcel") {
      return \`<svg width="\${size}" height="\${size}" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="18" cy="18" r="18" fill="#002B80"/>
        <circle cx="18" cy="18" r="15.2" stroke="#38BDF8" stroke-width="2" stroke-opacity="0.9"/>
        <path d="M11.5 11.5H24.5V14.8H19.8V25.5H16.2V14.8H11.5V11.5Z" fill="#FFFFFF"/>
      </svg>\`;
    }
    return \`<svg width="\${size}" height="\${size}" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="attGrad" cx="35%" cy="25%" r="75%">
          <stop offset="0%" stop-color="#4CE0FF"/>
          <stop offset="45%" stop-color="#009FDB"/>
          <stop offset="100%" stop-color="#006699"/>
        </radialGradient>
        <clipPath id="attClip">
          <circle cx="18" cy="18" r="17"/>
        </clipPath>
      </defs>
      <circle cx="18" cy="18" r="17" fill="url(#attGrad)"/>
      <g clip-path="url(#attClip)" fill="#FFFFFF" fill-opacity="0.95">
        <path d="M2 7.2C9.5 5.4 24.5 5.4 34 7.2V9.3C24.5 7.6 9.5 7.6 2 9.3V7.2Z"/>
        <path d="M0.5 12.2C9.5 10.7 25.5 10.7 35.5 12.2V15.1C25.5 13.7 9.5 13.7 0.5 15.1V12.2Z"/>
        <path d="M0 17.8C10.5 17.2 25.5 17.2 36 17.8V21.2C25.5 20.6 10.5 20.6 0 21.2V17.8Z"/>
        <path d="M1.2 23.8C10.5 24.7 25.5 24.7 34.8 23.8V26.6C25.5 27.4 10.5 27.4 1.2 26.6V23.8Z"/>
        <path d="M4.5 29.2C11.5 30.5 24.5 30.5 31.5 29.2V31.1C24.5 32.2 11.5 32.2 4.5 31.1V29.2Z"/>
      </g>
    </svg>\`;
  }

  function sendBridge(action, payload = {}) {
    window.location.href = "jbda://action?data=" + encodeURIComponent(JSON.stringify({ action, ...payload }));
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function onStateUpdated(newState, toastMsg) {
    STATE = newState;
    document.getElementById("global-sync-icon").textContent = "↻";
    document.getElementById("global-sync-title").textContent = "Sincronizar todas las líneas";
    const wBtn = document.getElementById("wiz-save-btn");
    if (wBtn) {
      wBtn.disabled = false;
      wBtn.textContent = "Guardar y Sincronizar";
    }
    renderMain();
    if (toastMsg) showToast(toastMsg);
  }

  function copyShortcutURL() {
    const urlText = document.getElementById("siri-shortcut-url").textContent.trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(urlText).catch(() => {});
    }
    sendBridge("copyText", { text: urlText });
    showToast("Enlace copiado al portapapeles");
  }

  function navigateTo(screenId) {
    const current = navStack[navStack.length - 1];
    if (current === screenId) return;
    document.getElementById(current).classList.add("hidden-left");
    const target = document.getElementById(screenId);
    target.classList.remove("hidden-right", "hidden-left");
    navStack.push(screenId);

    if (screenId === "screen-themes") {
      draftTheme = STATE.settings.theme || "macos";
      draftView = STATE.settings.view === "bar" ? "bar" : "ring";
      renderThemeStudio();
    } else if (screenId === "screen-preview") {
      previewLineMode = STATE.settings.lineCount === 2 ? "todas" : "1";
      renderSizePreview();
    } else if (screenId === "screen-aliases") {
      document.getElementById("input-alias-1").value = STATE.settings.aliases?.[1] || "Línea 1";
      document.getElementById("input-alias-2").value = STATE.settings.aliases?.[2] || "Línea 2";
      document.getElementById("alias-2-wrap").style.display = STATE.settings.lineCount === 2 ? "flex" : "none";
    }
  }

  function goBack() {
    if (navStack.length <= 1) return;
    const closing = navStack.pop();
    const prev = navStack[navStack.length - 1];
    document.getElementById(closing).classList.add("hidden-right");
    document.getElementById(prev).classList.remove("hidden-left");
  }

  function closeApp() {
    sendBridge("close");
  }

  let currentPreviewSize = "medium";
  let previewLineMode = STATE.settings.lineCount === 2 ? "todas" : "1";

  function setPreviewSize(sz) {
    currentPreviewSize = sz;
    renderSizePreview();
  }

  function setPreviewLine(mode) {
    previewLineMode = mode;
    renderSizePreview();
  }

  function renderSizePreview() {
    ["small", "medium", "large", "xl", "lock"].forEach(k => {
      document.getElementById("sz-" + k).classList.toggle("active", currentPreviewSize === k);
    });

    const isDualCapable = STATE.settings.lineCount === 2;
    const lineWrap = document.getElementById("preview-line-selector-wrap");
    lineWrap.style.display = isDualCapable ? "block" : "none";
    if (isDualCapable) {
      ["todas", "1", "2"].forEach(m => {
        document.getElementById("pl-" + m).classList.toggle("active", previewLineMode === m);
      });
    }

    const t = STATE.themes[STATE.settings.theme] || STATE.themes.macos;
    const viewMode = STATE.settings.view === "bar" ? "bar" : "ring";
    const c1 = STATE.caches[1] || { availableGB: 3.8, consumedGB: 1.2, totalGB: 5.0, percentUsed: 24, daysLeft: 18, carrier: "att", phoneNumber: "5512348030" };
    const c2 = STATE.caches[2] || { availableGB: 2.5, consumedGB: 1.5, totalGB: 4.0, percentUsed: 38, daysLeft: 12, carrier: "telcel", phoneNumber: "5587655070" };
    const a1 = STATE.settings.aliases?.[1] || "Personal";
    const a2 = STATE.settings.aliases?.[2] || "Trabajo";
    const isDual = isDualCapable && previewLineMode === "todas";
    const activeData = previewLineMode === "2" ? c2 : c1;
    const activeAlias = previewLineMode === "2" ? a2 : a1;

    const mount = document.getElementById("size-preview-mount");
    const getBrandCol = (cId) => cId === "telcel" ? "#38BDF8" : "#009FDB";
    const getBrandTag = (cId) => cId === "telcel" ? "TELCEL" : "AT&T";
    const desc = document.getElementById("preview-size-desc");

    const buildTrafficBar = (title, badgeTxt = "") => \`
      <div style="background:\${t.titleBarBg || t.bgStart}; padding:6px 11px; display:flex; align-items:center; justify-content:space-between; border-bottom:0.5px solid rgba(255,255,255,0.12);">
        <div style="display:flex; gap:4.5px;">
          <i style="width:7.5px; height:7.5px; border-radius:50%; background:#FF5F56; display:block;"></i>
          <i style="width:7.5px; height:7.5px; border-radius:50%; background:#FFBD2E; display:block;"></i>
          <i style="width:7.5px; height:7.5px; border-radius:50%; background:#27C93F; display:block;"></i>
        </div>
        <div style="display:flex; align-items:center; gap:5px;">
          <span style="font-size:10px; font-weight:600; color:\${t.textMain};">\${title}</span>
          \${badgeTxt ? \`<span style="font-size:7.5px; font-weight:800; color:\${t.success}; background:\${t.success}24; border:0.5px solid \${t.success}60; padding:1px 5px; border-radius:4px;">\${badgeTxt}</span>\` : ""}
        </div>
      </div>\`;

    if (currentPreviewSize === "lock") {
      desc.textContent = "Pantalla de Bloqueo (Circular y Rectangular): Diseñados en alto contraste para integrarse con el reloj de iOS.";
      const pct = Math.round(activeData.percentUsed || 0);
      mount.innerHTML = \`
        <div style="display:flex; flex-direction:column; align-items:center; gap:14px; color:#FFF; padding:8px 0;">
          <div style="font-size:44px; font-weight:700; letter-spacing:-1px; line-height:1; opacity:0.92;">09:41</div>
          <div style="display:flex; align-items:center; gap:16px;">
            <div style="width:62px; height:62px; border-radius:50%; background:conic-gradient(#FFFFFF 0% \${pct}%, rgba(255,255,255,0.22) \${pct}% 100%); display:flex; align-items:center; justify-content:center;">
              <div style="width:48px; height:48px; border-radius:50%; background:#1E293B; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                <strong style="font-size:13px;">\${Number(activeData.availableGB).toFixed(1)}</strong>
                <span style="font-size:8px; opacity:0.8;">GB</span>
              </div>
            </div>
            <div style="background:rgba(255,255,255,0.14); backdrop-filter:blur(10px); border-radius:12px; padding:8px 12px; width:165px;">
              <div style="font-size:10px; font-weight:700; opacity:0.85;">\${activeAlias} · \${pct}%</div>
              <div style="font-size:12px; font-weight:600; margin:2px 0 5px;">\${Number(activeData.availableGB).toFixed(2)} GB libres · \${activeData.daysLeft ?? "--"}d</div>
              <div style="height:4px; background:rgba(255,255,255,0.25); border-radius:99px; overflow:hidden;">
                <div style="width:\${pct}%; height:100%; background:#FFF;"></div>
              </div>
            </div>
          </div>
        </div>\`;
      return;
    }

    if (currentPreviewSize === "small") {
      desc.textContent = "Widget Pequeño (2x2): Soporta modo Anillo circular o Barra fluida e incluye barra consolidada inferior en modo Dual-SIM.";
      if (isDual) {
        const sumAvail = Number(c1.availableGB) + Number(c2.availableGB);
        const sumTot = Number(c1.totalGB) + Number(c2.totalGB);
        const sumCons = Number(c1.consumedGB) + Number(c2.consumedGB);
        const sumPct = sumTot > 0 ? Math.round((sumCons / sumTot) * 100) : 0;
        const renderSmallDualTile = (alias, d) => {
          const p = Math.round(d.percentUsed || 0);
          return viewMode === "ring" ? \`
            <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:8px; padding:4px 7px; display:flex; align-items:center; gap:5.5px;">
              <div style="width:3px; height:26px; border-radius:99px; background:\${getBrandCol(d.carrier)}; flex-shrink:0;"></div>
              <div style="width:27px; height:27px; border-radius:50%; background:conic-gradient(\${t.gradStops[0]} 0%, \${t.primary} \${p}%, \${t.trackBg} \${p}% 100%); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                <div style="width:19px; height:19px; border-radius:50%; background:\${t.bgEnd}; display:flex; align-items:center; justify-content:center;">
                  <strong style="font-size:7.5px; color:\${t.textMain};">\${p}%</strong>
                </div>
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; justify-content:space-between; font-size:9px; color:\${t.textMain}; font-weight:700;"><span>\${alias}</span><span style="color:\${t.textMuted}; font-weight:500;">\${d.daysLeft ?? "--"}d</span></div>
                <div style="display:flex; justify-content:space-between; align-items:baseline;">
                  <strong style="font-size:12px; color:\${t.primary};">\${Number(d.availableGB).toFixed(1)} GB</strong>
                  <span style="font-size:7.5px; color:\${t.textSub};">libres</span>
                </div>
              </div>
            </div>\` : \`
            <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:8px; padding:4px 7px; display:flex; gap:5.5px;">
              <div style="width:3px; border-radius:99px; background:\${getBrandCol(d.carrier)};"></div>
              <div style="flex:1;">
                <div style="display:flex; justify-content:space-between; font-size:9px; color:\${t.textMain}; font-weight:700;"><span>\${alias}</span><span style="color:\${t.textMuted}; font-weight:500;">\${d.daysLeft ?? "--"}d</span></div>
                <div style="display:flex; justify-content:space-between; align-items:baseline; margin:1px 0 2px;">
                  <strong style="font-size:12.5px; color:\${t.primary};">\${Number(d.availableGB).toFixed(1)} GB</strong>
                  <span style="font-size:8.5px; color:\${t.textSub};">\${p}%</span>
                </div>
                <div style="height:4px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:\${p}%; height:100%; background:\${t.primary};"></div></div>
              </div>
            </div>\`;
        };
        mount.innerHTML = \`
          <div style="width:168px; height:168px; border-radius:22px; overflow:hidden; background:linear-gradient(180deg,\${t.bgStart},\${t.bgEnd}); border:1px solid rgba(255,255,255,0.16); box-shadow:0 10px 24px rgba(0,0,0,0.35); display:flex; flex-direction:column;">
            \${buildTrafficBar("Dual-SIM · MX")}
            <div style="padding:5px 8px; flex:1; display:flex; flex-direction:column; justify-content:space-between;">
              \${renderSmallDualTile(a1, c1)}
              \${renderSmallDualTile(a2, c2)}
              <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:7px; padding:3.5px 7px;">
                <div style="display:flex; justify-content:space-between; font-size:8.5px; margin-bottom:2.5px;">
                  <strong style="color:\${t.success};">Total: \${sumAvail.toFixed(1)} GB</strong>
                  <span style="color:\${t.textSub};">\${sumPct}%</span>
                </div>
                <div style="height:3.5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:\${sumPct}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
              </div>
            </div>
          </div>\`;
      } else {
        const pct = Math.round(activeData.percentUsed || 0);
        mount.innerHTML = \`
          <div style="width:168px; height:168px; border-radius:22px; overflow:hidden; background:linear-gradient(180deg,\${t.bgStart},\${t.bgEnd}); border:1px solid rgba(255,255,255,0.16); box-shadow:0 10px 24px rgba(0,0,0,0.35); display:flex; flex-direction:column;">
            \${buildTrafficBar(activeAlias + " · " + (activeData.daysLeft ?? "--") + "d")}
            <div style="padding:10px 12px; flex:1; display:flex; flex-direction:column; align-items:center; justify-content:space-between;">
              \${viewMode === "ring" ? \`
                <div style="width:74px; height:74px; border-radius:50%; background:conic-gradient(\${t.gradStops[0]} 0%, \${t.primary} \${pct}%, \${t.trackBg} \${pct}% 100%); display:flex; align-items:center; justify-content:center; margin-top:4px;">
                  <div style="width:56px; height:56px; border-radius:50%; background:\${t.bgEnd}; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                    <strong style="font-size:15px; color:\${t.textMain};">\${Number(activeData.availableGB).toFixed(1)}</strong>
                    <span style="font-size:8px; color:\${t.textSub};">GB DISP.</span>
                  </div>
                </div>\` : \`
                <div style="width:100%; margin-top:8px;">
                  <div style="font-size:22px; font-weight:700; color:\${t.primary};">\${Number(activeData.availableGB).toFixed(2)} GB</div>
                  <div style="font-size:10px; color:\${t.textSub}; margin-bottom:8px;">de \${Number(activeData.totalGB).toFixed(2)} GB totales</div>
                  <div style="height:7px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:\${pct}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
                </div>\`}
              <div style="width:100%; display:flex; justify-content:space-between; font-size:9.5px; color:\${t.textSub};">
                <strong style="color:\${t.primary};">\${pct}% usado</strong>
                <span>\${activeData.daysLeft ?? "--"}d</span>
              </div>
            </div>
          </div>\`;
      }
      return;
    }

    if (currentPreviewSize === "medium") {
      desc.textContent = "Widget Mediano (2x4): Ventana macOS panorámica con barra lateral de acento por operador y barra inferior consolidada.";
      if (isDual) {
        const sumAvail = Number(c1.availableGB) + Number(c2.availableGB);
        const sumCons = Number(c1.consumedGB) + Number(c2.consumedGB);
        const sumTot = Number(c1.totalGB) + Number(c2.totalGB);
        const sumPct = sumTot > 0 ? Math.round((sumCons / sumTot) * 100) : 0;
        const renderMiniDualCard = (alias, d) => {
          const p = Math.round(d.percentUsed || 0);
          return \`
            <div style="flex:1; background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:6px 8px; display:flex; gap:6.5px;">
              <div style="width:3px; border-radius:99px; background:\${getBrandCol(d.carrier)}; flex-shrink:0;"></div>
              <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:5px;">
                <div style="display:flex; align-items:center; gap:4px;">
                  \${getCarrierLogoSVG(d.carrier || "att", 12)}
                  <strong style="font-size:10.5px; color:\${t.textMain};">\${alias}</strong>
                </div>
                <span style="font-size:8px; font-weight:800; color:\${getBrandCol(d.carrier)};">\${getBrandTag(d.carrier)}</span>
              </div>
              \${viewMode === "ring" ? \`
                <div style="display:flex; align-items:center; gap:6.5px;">
                  <div style="width:44px; height:44px; border-radius:50%; background:conic-gradient(\${t.gradStops[0]} 0%, \${t.primary} \${p}%, \${t.trackBg} \${p}% 100%); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                    <div style="width:33px; height:33px; border-radius:50%; background:\${t.bgEnd}; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                      <strong style="font-size:10px; color:\${t.textMain};">\${Number(d.availableGB).toFixed(1)}</strong>
                      <span style="font-size:6.5px; color:\${t.textSub};">GB</span>
                    </div>
                  </div>
                  <div style="font-size:9.5px; line-height:1.35;">
                    <div style="color:\${t.textMain}; font-weight:600;">\${Number(d.consumedGB).toFixed(1)}/\${Number(d.totalGB).toFixed(1)}G</div>
                    <div style="color:\${t.primary}; font-weight:600;">Corte: \${d.daysLeft ?? "--"}d</div>
                    <div style="color:\${t.success}; font-weight:600;">\${(Number(d.availableGB)/Math.max(1, d.daysLeft||1)).toFixed(2)} G/d</div>
                  </div>
                </div>\` : \`
                <div style="display:flex; justify-content:space-between; align-items:baseline;">
                  <strong style="font-size:15px; color:\${t.primary};">\${Number(d.availableGB).toFixed(1)} GB</strong>
                  <span style="font-size:9.5px; color:\${t.textSub};">\${p}%</span>
                </div>
                <div style="height:5px; background:\${t.trackBg}; border-radius:99px; margin:4px 0; overflow:hidden;"><div style="width:\${p}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
                <div style="display:flex; justify-content:space-between; font-size:9px; color:\${t.primary};"><span>Corte: \${d.daysLeft ?? "--"}d</span><span style="color:\${t.success};">\${(Number(d.availableGB)/Math.max(1, d.daysLeft||1)).toFixed(2)} G/d</span></div>\`}
              </div>
            </div>\`;
        };
        mount.innerHTML = \`
          <div style="width:100%; max-width:330px; border-radius:20px; overflow:hidden; background:linear-gradient(180deg,\${t.bgStart},\${t.bgEnd}); border:1px solid rgba(255,255,255,0.16); box-shadow:0 10px 24px rgba(0,0,0,0.35);">
            \${buildTrafficBar("Telecom Monitor · Multi-Línea")}
            <div style="padding:8px 10px;">
              <div style="display:flex; gap:7px; margin-bottom:6px;">
                \${renderMiniDualCard(a1, c1)}
                \${renderMiniDualCard(a2, c2)}
              </div>
              <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:8px; padding:5px 9px;">
                <div style="display:flex; justify-content:space-between; font-size:9.5px; margin-bottom:4px;">
                  <strong style="color:\${t.success};">Total libre: \${sumAvail.toFixed(2)} GB</strong>
                  <span style="color:\${t.textSub};">\${sumCons.toFixed(2)} / \${sumTot.toFixed(2)} GB (\${sumPct}%)</span>
                </div>
                <div style="height:5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:\${sumPct}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
              </div>
            </div>
          </div>\`;
      } else {
        const p = Math.round(activeData.percentUsed || 0);
        mount.innerHTML = \`
          <div style="width:100%; max-width:330px; border-radius:20px; overflow:hidden; background:linear-gradient(180deg,\${t.bgStart},\${t.bgEnd}); border:1px solid rgba(255,255,255,0.16); box-shadow:0 10px 24px rgba(0,0,0,0.35);">
            \${buildTrafficBar(activeAlias)}
            <div style="padding:8px 12px;">
              <div style="display:flex; align-items:center; gap:12px; margin-bottom:7px;">
                \${viewMode === "ring" ? \`
                  <div style="width:62px; height:62px; border-radius:50%; background:conic-gradient(\${t.gradStops[0]} 0%, \${t.primary} \${p}%, \${t.trackBg} \${p}% 100%); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                    <div style="width:46px; height:46px; border-radius:50%; background:\${t.bgEnd}; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                      <strong style="font-size:13px; color:\${t.textMain};">\${p}%</strong>
                      <span style="font-size:7px; color:\${t.textSub};">USADO</span>
                    </div>
                  </div>\` : \`
                  <div style="width:96px; flex-shrink:0;">
                    <div style="font-size:22px; font-weight:700; color:\${t.primary};">\${p}%</div>
                    <div style="font-size:9.5px; color:\${t.textSub}; margin-bottom:4px;">consumido</div>
                    <div style="height:6px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:\${p}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
                  </div>\`}
                <div style="flex:1; border-left:0.5px solid rgba(255,255,255,0.12); padding-left:10px; font-size:10.5px; display:flex; flex-direction:column; gap:4px;">
                  <div style="display:flex; justify-content:space-between;"><span style="color:\${t.textSub};">Consumidos</span><strong style="color:\${t.textMain};">\${Number(activeData.consumedGB).toFixed(2)} / \${Number(activeData.totalGB).toFixed(2)} GB</strong></div>
                  <div style="display:flex; justify-content:space-between;"><span style="color:\${t.textSub};">Corte</span><strong style="color:\${t.primary};">\${activeData.daysLeft ?? "--"} días</strong></div>
                  <div style="display:flex; justify-content:space-between;"><span style="color:\${t.textSub};">Cuota diaria</span><strong style="color:\${t.success};">\${(Number(activeData.availableGB)/Math.max(1, activeData.daysLeft||1)).toFixed(2)} GB/día</strong></div>
                </div>
              </div>
              <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:8px; padding:5px 9px;">
                <div style="display:flex; justify-content:space-between; font-size:9.5px; margin-bottom:4px;">
                  <strong style="color:\${t.primary};">Disponible: \${Number(activeData.availableGB).toFixed(2)} GB</strong>
                  <span style="color:\${t.textSub};">\${100 - p}% libre</span>
                </div>
                <div style="height:5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:\${p}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
              </div>
            </div>
          </div>\`;
      }
      return;
    }

    const isXL = currentPreviewSize === "xl";
    desc.textContent = isXL
      ? (isDual
          ? "Widget Extra Grande Dual (Vertical iOS 26+): Doble barra comparativa etiquetada (Datos vs. Tiempo), proyección al corte, Bento Grid y recomendación inteligente."
          : "Widget Extra Grande Individual (Vertical iOS 26+): Panel completo con gráfica de 7 días, progreso de ciclo y análisis de rendimiento.")
      : (isDual
          ? "Widget Grande Dual (4x4 iPhone): Calibración vertical exacta con barra macOS visible, ambas líneas, ciclo y Consumo Consolidado."
          : "Widget Grande Individual (4x4 iPhone): Dashboard ejecutivo con progreso de ciclo y análisis de rendimiento.");

    if (isDual) {
      const sumAvail = Number(c1.availableGB) + Number(c2.availableGB);
      const sumCons = Number(c1.consumedGB) + Number(c2.consumedGB);
      const sumTot = Number(c1.totalGB) + Number(c2.totalGB);
      const sumPct = sumTot > 0 ? Math.round((sumCons / sumTot) * 100) : 0;

      const renderLargeDualRow = (alias, d) => {
        const p = Math.round(d.percentUsed || 0);
        const bCol = getBrandCol(d.carrier);
        const phoneTag = d.phoneNumber ? " ••" + String(d.phoneNumber).slice(-4) : "";
        const qDay = (Number(d.availableGB) / Math.max(1, d.daysLeft || 1)).toFixed(2);
        const extraInnerHTML = isXL ? \`
          <div style="margin-top:6px; padding-top:5px; border-top:0.5px solid rgba(255,255,255,0.09); display:flex; flex-direction:column; gap:3.5px;">
            <div style="display:flex; justify-content:space-between; font-size:8px;">
              <span style="color:\${t.textMain}; font-weight:600;"><i style="color:\${t.primary};">●</i> Datos usados: \${p}% (\${Number(d.consumedGB).toFixed(2)} GB)</span>
              <strong style="color:\${t.primary};">\${100 - p}% libre</strong>
            </div>
            <div style="height:5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:\${p}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
            <div style="display:flex; justify-content:space-between; font-size:8px;">
              <span style="color:\${t.textSub};"><i>●</i> Tiempo del mes: 25%</span>
              <strong style="color:\${t.primary};">Restan \${d.daysLeft ?? "--"}d</strong>
            </div>
            <div style="height:4px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:25%; height:100%; background:\${t.textMuted};"></div></div>
            <div style="display:flex; justify-content:space-between; font-size:8px; margin-top:1px;">
              <span style="color:\${t.textSub};">Ritmo: 0.14 GB/d</span>
              <strong style="color:\${t.success};">Al corte sobrarán ~0.8 GB</strong>
            </div>
          </div>\` : \`
          <div style="margin-top:4px; padding-top:3.5px; border-top:0.5px solid rgba(255,255,255,0.09); display:flex; justify-content:space-between; font-size:8px; color:\${t.textSub};">
            <span>Ciclo: 25% · Uso: \${p}%</span>
            <strong>Autonomía: ~\${d.daysLeft ?? "--"}d</strong>
          </div>\`;

        return \`
          <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:11px; padding:7.5px 10px; display:flex; gap:8px;">
            <div style="width:3.5px; border-radius:99px; background:\${bCol}; flex-shrink:0;"></div>
            <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:5px;">
                <div style="display:flex; align-items:center; gap:5px; min-width:0;">
                  \${getCarrierLogoSVG(d.carrier || "att", 12)}
                  <strong style="font-size:11.5px; color:\${t.textMain}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">\${alias}\${phoneTag}</strong>
                  <span style="font-size:8px; font-weight:800; color:\${bCol};">\${getBrandTag(d.carrier)}</span>
                </div>
                <span style="font-size:7.5px; font-weight:700; color:\${t.primary}; background:\${t.primary}22; padding:1.5px 5px; border-radius:4px; flex-shrink:0;">Ritmo óptimo</span>
              </div>
              \${viewMode === "bar" ? \`
                <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:3px;">
                  <div><strong style="font-size:15px; color:\${t.primary};">\${Number(d.availableGB).toFixed(2)} GB</strong> <span style="font-size:8.5px; color:\${t.textSub};">libres de \${Number(d.totalGB).toFixed(2)} GB</span></div>
                  <strong style="font-size:8.5px; color:\${t.textSub};">\${p}% usado</strong>
                </div>
                <div style="height:4.5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden; margin-bottom:4px;"><div style="width:\${p}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
                <div style="display:flex; justify-content:space-between; font-size:8.5px;">
                  <span style="color:\${t.textSub};">Cons: \${Number(d.consumedGB).toFixed(2)} GB</span>
                  <strong style="color:\${t.primary};">Corte: \${d.daysLeft ?? "--"}d</strong>
                  <strong style="color:\${t.success};">\${qDay} GB/d</strong>
                </div>\` : \`
                <div style="display:flex; align-items:center; gap:10px;">
                  <div style="width:48px; height:48px; border-radius:50%; background:conic-gradient(\${t.gradStops[0]} 0%, \${t.primary} \${p}%, \${t.trackBg} \${p}% 100%); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                    <div style="width:36px; height:36px; border-radius:50%; background:\${t.bgEnd}; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                      <strong style="font-size:11px; color:\${t.textMain};">\${Number(d.availableGB).toFixed(1)}</strong>
                      <span style="font-size:5.5px; color:\${t.textSub};">GB LIBRES</span>
                    </div>
                  </div>
                  <div style="flex:1; display:flex; flex-direction:column; gap:2.5px; font-size:9.5px;">
                    <div style="display:flex; justify-content:space-between;"><span style="color:\${t.textSub};">Consumidos</span><strong style="color:\${t.textMain};">\${Number(d.consumedGB).toFixed(2)} / \${Number(d.totalGB).toFixed(2)} GB</strong></div>
                    <div style="display:flex; justify-content:space-between;"><span style="color:\${t.textSub};">Corte de ciclo</span><strong style="color:\${t.primary};">\${d.daysLeft ?? "--"} días</strong></div>
                    <div style="display:flex; justify-content:space-between;"><span style="color:\${t.textSub};">Cuota diaria</span><strong style="color:\${t.success};">\${qDay} GB / día</strong></div>
                  </div>
                </div>\`}
              \${extraInnerHTML}
            </div>
          </div>\`;
      };

      const bentoSectionHTML = \`
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px;">
          <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:7px 9px;">
            <div style="display:flex; justify-content:space-between; font-size:7.5px; margin-bottom:3px;">
              <span style="color:\${t.textMuted}; font-weight:700;">CONSOLIDADO</span>
              <strong style="color:\${t.primary};">\${sumPct}% usado</strong>
            </div>
            <div style="font-size:14px; font-weight:700; color:\${t.primary}; margin-bottom:4px;">\${sumAvail.toFixed(2)} GB <span style="font-size:8.5px; color:\${t.textSub}; font-weight:400;">libres (\${100 - sumPct}%)</span></div>
            <div style="height:4.5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden; margin-bottom:4px;"><div style="width:\${sumPct}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
            <div style="font-size:8px; color:\${t.textSub};">Usado: \${sumCons.toFixed(2)} / \${sumTot.toFixed(2)} GB</div>
          </div>
          <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:7px 9px;">
            <div style="display:flex; justify-content:space-between; font-size:7.5px; margin-bottom:3px;">
              <span style="color:\${t.textMuted}; font-weight:700;">BALANCE DUAL</span>
              <strong style="color:\${t.primary};">Combinado</strong>
            </div>
            <div style="font-size:14px; font-weight:700; color:\${t.success}; margin-bottom:4px;">\${((Number(c1.availableGB)/Math.max(1,c1.daysLeft||1))+(Number(c2.availableGB)/Math.max(1,c2.daysLeft||1))).toFixed(2)} GB/d <span style="font-size:8.5px; color:\${t.textSub}; font-weight:400;">ideal</span></div>
            <div style="display:flex; justify-content:space-between; font-size:8px; color:\${t.textSub}; margin-bottom:2px;"><span>Ritmo actual:</span><strong style="color:\${t.textMain};">0.24 GB/d</strong></div>
            <div style="display:flex; justify-content:space-between; font-size:8px; color:\${t.textSub};"><span>Próx. corte:</span><strong style="color:\${t.primary};">\${Math.min(c1.daysLeft||99, c2.daysLeft||99)}d</strong></div>
          </div>
        </div>\`;

      const xlRecBarHTML = isXL ? \`
        <div style="background:\${t.success}16; border:0.5px solid \${t.success}48; border-radius:9px; padding:6px 10px; display:flex; justify-content:space-between; align-items:center; font-size:8.5px;">
          <span><span style="color:\${t.textSub};">Usar hoy para datos:</span> <strong style="color:\${t.textMain};">\${a2}</strong></span>
          <strong style="color:\${t.success};">\${Math.round(100 - (c2.percentUsed || 0))}% libre</strong>
        </div>\` : "";

      mount.innerHTML = \`
        <div style="width:100%; max-width:342px; border-radius:22px; overflow:hidden; background:linear-gradient(180deg,\${t.bgStart},\${t.bgEnd}); border:1px solid rgba(255,255,255,0.16); box-shadow:0 10px 24px rgba(0,0,0,0.35);">
          \${buildTrafficBar("Telecom Monitor · Multi-Línea", isXL ? "DUAL-SIM" : "")}
          <div style="padding:9px 11px; display:flex; flex-direction:column; gap:7px;">
            \${renderLargeDualRow(a1, c1)}
            \${renderLargeDualRow(a2, c2)}
            \${bentoSectionHTML}
            \${xlRecBarHTML}
            <div style="display:flex; justify-content:space-between; font-size:8.5px; color:\${t.textMuted}; padding-top:1px;">
              <span>\${isXL ? "JBDA TELECOM MONITOR · Dual-SIM" : "Monitor Dual-SIM · Toca una línea"}</span>
              <span style="color:\${t.primary}; font-weight:600;">↻ Sincronizar</span>
            </div>
          </div>
        </div>\`;
      return;
    }

    const p = Math.round(activeData.percentUsed || 0);
    const bCol = getBrandCol(activeData.carrier);
    const dailyQuota = (Number(activeData.availableGB) / Math.max(1, activeData.daysLeft || 1)).toFixed(2);
    const xlExtraChart = isXL ? \`
      <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:8px 11px;">
        <div style="display:flex; justify-content:space-between; font-size:8.5px; margin-bottom:5px;">
          <span style="color:\${t.textMuted}; font-weight:700;">CONSUMO DIARIO (ÚLTIMOS 7 DÍAS)</span>
          <span style="color:\${t.textSub};">--- Cuota ideal</span>
        </div>
        <div style="display:flex; align-items:flex-end; gap:6px; height:28px;">
          \${[40, 65, 30, 85, 55, 70, 50].map(h => \`<div style="flex:1; height:\${h}%; background:\${t.primary}; border-radius:3px;"></div>\`).join("")}
        </div>
      </div>\` : "";

    mount.innerHTML = \`
      <div style="width:100%; max-width:340px; border-radius:22px; overflow:hidden; background:linear-gradient(180deg,\${t.bgStart},\${t.bgEnd}); border:1px solid rgba(255,255,255,0.16); box-shadow:0 10px 24px rgba(0,0,0,0.35);">
        \${buildTrafficBar(activeAlias + " · " + getBrandTag(activeData.carrier))}
        <div style="padding:11px 14px; display:flex; flex-direction:column; gap:8.5px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:9px; font-weight:700; color:\${t.textMuted}; letter-spacing:0.4px;">JBDA TELECOM MONITOR</span>
            <span style="font-size:9px; font-weight:700; color:\${t.primary}; background:\${t.primary}22; border:0.5px solid \${t.primary}55; padding:2px 7px; border-radius:6px;">Ritmo óptimo</span>
          </div>
          <div style="display:flex; align-items:center; gap:13px;">
            <div style="width:82px; height:82px; border-radius:50%; background:conic-gradient(\${t.gradStops[0]} 0%, \${t.primary} \${p}%, \${t.trackBg} \${p}% 100%); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
              <div style="width:62px; height:62px; border-radius:50%; background:\${t.bgEnd}; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                <strong style="font-size:17px; color:\${t.textMain};">\${Number(activeData.availableGB).toFixed(1)}</strong>
                <span style="font-size:8px; color:\${t.textSub};">GB LIBRES</span>
              </div>
            </div>
            <div style="flex:1; display:flex; flex-direction:column; gap:7px;">
              <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:7px 10px;">
                <div style="font-size:8.5px; color:\${t.textMuted}; font-weight:700;">CONSUMIDO DEL CICLO</div>
                <strong style="font-size:13.5px; color:\${t.textMain};">\${Number(activeData.consumedGB).toFixed(2)} GB (\${p}%)</strong>
              </div>
              <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:7px 10px;">
                <div style="font-size:8.5px; color:\${t.textMuted}; font-weight:700;">DISPONIBILIDAD DIARIA</div>
                <strong style="font-size:13.5px; color:\${t.success};">\${dailyQuota} GB / día</strong>
              </div>
            </div>
          </div>
          <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:8px 11px;">
            <div style="display:flex; justify-content:space-between; font-size:9px; margin-bottom:5px;">
              <span style="color:\${t.textMuted}; font-weight:700;">PROGRESO DEL CICLO DE FACTURACIÓN</span>
              <strong style="color:\${t.primary};">Corte: \${activeData.daysLeft ?? "--"}d</strong>
            </div>
            <div style="height:6.5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden; margin-bottom:4px;"><div style="width:\${p}%; height:100%; background:linear-gradient(90deg,\${t.gradStops.join(",")});"></div></div>
            <div style="height:4.5px; background:\${t.trackBg}; border-radius:99px; overflow:hidden;"><div style="width:45%; height:100%; background:\${t.textMuted};"></div></div>
          </div>
          \${xlExtraChart}
          <div style="background:rgba(255,255,255,0.055); border:0.5px solid rgba(255,255,255,0.09); border-radius:10px; padding:8px 11px;">
            <div style="display:flex; justify-content:space-between; font-size:8.5px; margin-bottom:6px;">
              <span style="color:\${t.textMuted}; font-weight:700;">ANÁLISIS DE RENDIMIENTO DEL PLAN</span>
              <strong style="color:\${bCol};">\${getBrandTag(activeData.carrier)} · \${Number(activeData.totalGB).toFixed(0)} GB</strong>
            </div>
            <div style="display:flex; justify-content:space-between; text-align:left;">
              <div><strong style="font-size:13px; color:\${t.primary};">\${100 - p}%</strong><div style="font-size:8.5px; color:\${t.textMuted};">Saldo intacto</div></div>
              <div><strong style="font-size:13px; color:\${t.textMain};">0.18 GB/d</strong><div style="font-size:8.5px; color:\${t.textMuted};">Ritmo acumulado</div></div>
              <div><strong style="font-size:13px; color:\${t.primary};">~\${activeData.daysLeft ?? "--"} días</strong><div style="font-size:8.5px; color:\${t.textMuted};">Autonomía est.</div></div>
            </div>
          </div>
        </div>
      </div>\`;
  }

  function renderMain() {
    const s = STATE.settings;
    const tObj = STATE.themes[s.theme] || STATE.themes.macos;
    const isBar = s.view === "bar";
    document.getElementById("current-theme-label").textContent = tObj.name;
    document.getElementById("line-count-badge").textContent = s.lineCount === 2 ? "2 líneas" : "1 línea";

    document.getElementById("seg-ring").classList.toggle("active", !isBar);
    document.getElementById("seg-bar").classList.toggle("active", isBar);
    document.getElementById("notif-switch").classList.toggle("on", s.notificationsEnabled !== false);

    const h1 = document.getElementById("help-a1");
    const h2 = document.getElementById("help-a2");
    if (h1) h1.textContent = s.aliases?.[1] || "Personal";
    if (h2) h2.textContent = s.aliases?.[2] || "Trabajo";

    const container = document.getElementById("lines-container");
    container.innerHTML = "";
    const count = s.lineCount === 2 ? 2 : 1;

    for (let i = 1; i <= count; i++) {
      const cache = STATE.caches[i];
      const alias = s.aliases?.[i] || ("Línea " + i);
      const cId = (cache && cache.carrier) || (s.carriers && s.carriers[i]) || "att";
      const isTelcel = cId === "telcel";
      const carrierName = isTelcel ? "Telcel" : "AT&T";
      const logoSVG = getCarrierLogoSVG(cId, 26);

      const card = document.createElement("div");
      card.className = "health-card";

      if (cache) {
        const pctUsed = Math.min(100, Math.max(0, Number(cache.percentUsed || 0)));
        const fillCol = pctUsed > 80 ? tObj.danger : (pctUsed > 50 ? tObj.warning : tObj.primary);
        const phoneMask = cache.phoneNumber ? " ••" + cache.phoneNumber.slice(-4) : "";

        card.innerHTML = \`
          <div class="hc-top">
            <div class="hc-carrier">
              <div class="carrier-logo-wrap">\${logoSVG}</div>
              <div>
                <div class="hc-alias">\${alias} <span class="hc-phone">\${carrierName}\${phoneMask}</span></div>
              </div>
            </div>
            <button class="hc-sync-btn" id="sync-btn-\${i}" onclick="triggerSync(\${i})">↻ Actualizar</button>
          </div>
          <div class="hc-main">
            <div class="hc-gb" style="color:\${fillCol}">\${Number(cache.availableGB).toFixed(2)} <span>GB libres</span></div>
            <div class="hc-meta">\${Number(cache.consumedGB).toFixed(2)} / \${Number(cache.totalGB).toFixed(2)} GB (\${Math.round(pctUsed)}%)</div>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:\${pctUsed}%; background: linear-gradient(90deg, \${tObj.gradStops[0]}, \${fillCol});"></div>
          </div>
          <div class="hc-foot">
            <span>Corte: <strong>\${cache.daysLeft ?? "--"} días</strong></span>
            <span>Actualizado: \${cache.timeLabel || "Reciente"}</span>
          </div>
        \`;
      } else {
        card.innerHTML = \`
          <div class="hc-top">
            <div class="hc-carrier">
              <div class="carrier-logo-wrap">\${logoSVG}</div>
              <div class="hc-alias">\${alias} <span class="hc-phone">(\${carrierName})</span></div>
            </div>
            <button class="hc-sync-btn" id="sync-btn-\${i}" onclick="triggerSync(\${i})">↻ Sincronizar</button>
          </div>
          <div style="font-size:13px; color:var(--text-sec); padding: 4px 0;">Sin datos sincronizados todavía.</div>
        \`;
      }
      container.appendChild(card);
    }

    if (STATE.initialToast) {
      showToast(STATE.initialToast);
      STATE.initialToast = null;
    }
  }

  function triggerSync(lineIdx) {
    if (lineIdx) {
      const btn = document.getElementById("sync-btn-" + lineIdx);
      if (btn) btn.innerHTML = '<span class="spinner"></span>';
    } else {
      document.getElementById("global-sync-icon").innerHTML = '<span class="spinner"></span>';
      document.getElementById("global-sync-title").textContent = "Consultando portal...";
    }
    sendBridge("sync", { lineIndex: lineIdx });
  }

  function setGraphView(view) {
    STATE.settings.view = view;
    draftView = view;
    renderMain();
    sendBridge("saveSetting", { key: "view", value: view });
    showToast(view === "ring" ? "Gráfico: Anillo" : "Gráfico: Barra");
  }

  function toggleNotifications() {
    const next = STATE.settings.notificationsEnabled === false;
    STATE.settings.notificationsEnabled = next;
    renderMain();
    sendBridge("saveSetting", { key: "notificationsEnabled", value: next });
    showToast(next ? "Alertas activadas" : "Alertas desactivadas");
  }

  /* ==================== THEME STUDIO ==================== */
  function previewToggleView(v) {
    draftView = v;
    renderThemeStudio();
  }

  function selectDraftTheme(key) {
    draftTheme = key;
    renderThemeStudio();
  }

  function applyThemeAndBack() {
    STATE.settings.theme = draftTheme;
    STATE.settings.view = draftView;
    sendBridge("saveThemeAndView", { theme: draftTheme, view: draftView });
    renderMain();
    goBack();
    showToast("Tema aplicado: " + (STATE.themes[draftTheme]?.name || draftTheme));
  }

  function renderThemeStudio() {
    const t = STATE.themes[draftTheme] || STATE.themes.macos;
    const c1 = STATE.caches[1];
    const isBar = draftView === "bar";

    document.getElementById("prev-seg-ring").classList.toggle("active", !isBar);
    document.getElementById("prev-seg-bar").classList.toggle("active", isBar);

    const win = document.getElementById("live-mac-window");
    win.style.background = \`linear-gradient(180deg, \${t.bgStart}, \${t.bgEnd})\`;
    win.style.color = t.textMain;

    const bar = document.getElementById("live-mac-bar");
    bar.style.background = t.titleBarBg || t.bgStart;
    document.getElementById("live-mac-title").style.color = t.textMain;

    const avail = c1 ? Number(c1.availableGB) : 3.8;
    const used = c1 ? Number(c1.consumedGB) : 1.2;
    const total = c1 ? Number(c1.totalGB) : 5.0;
    const pctUsed = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 24;
    const days = c1 && c1.daysLeft !== null ? c1.daysLeft : 18;

    const ringEl = document.getElementById("live-sim-ring");
    const barBoxEl = document.getElementById("live-sim-bar-box");

    if (isBar) {
      ringEl.style.display = "none";
      barBoxEl.style.display = "flex";
      document.getElementById("live-bar-pct").textContent = pctUsed + "%";
      document.getElementById("live-bar-pct").style.color = t.primary;
      document.getElementById("live-bar-sub").style.color = t.textSub;
      document.getElementById("live-mini-track").style.background = t.trackBg;
      const miniFill = document.getElementById("live-mini-fill");
      miniFill.style.width = pctUsed + "%";
      miniFill.style.background = \`linear-gradient(90deg, \${t.gradStops.join(",")})\`;
    } else {
      ringEl.style.display = "flex";
      barBoxEl.style.display = "none";
      document.getElementById("live-sim-gb").textContent = avail.toFixed(1);
      document.getElementById("live-sim-unit").textContent = "GB";
      document.getElementById("live-sim-gb").style.color = t.textMain;
      document.getElementById("live-sim-unit").style.color = t.textSub;
      ringEl.style.background = \`conic-gradient(\${t.gradStops[0]} 0%, \${t.primary} \${pctUsed}%, \${t.trackBg} \${pctUsed}% 100%)\`;
      document.getElementById("live-sim-ring-inner").style.background = t.bgEnd;
    }

    ["live-lbl-1", "live-lbl-2", "live-lbl-3"].forEach(id => {
      document.getElementById(id).style.color = t.textSub;
    });
    document.getElementById("live-val-1").textContent = \`\${used.toFixed(2)} / \${total.toFixed(2)} GB\`;
    document.getElementById("live-val-1").style.color = t.textMain;
    document.getElementById("live-val-2").textContent = \`\${days} días\`;
    document.getElementById("live-val-2").style.color = t.primary;
    document.getElementById("live-val-3").textContent = \`\${(avail / Math.max(1, days)).toFixed(2)} GB/día\`;
    document.getElementById("live-val-3").style.color = t.success;

    const bBox = document.getElementById("live-bottom-box");
    bBox.style.background = \`rgba(255,255,255,\${t.cardAlpha})\`;
    document.getElementById("live-bottom-avail").textContent = \`Disponible: \${avail.toFixed(2)} GB\`;
    document.getElementById("live-bottom-avail").style.color = t.primary;
    document.getElementById("live-bottom-pct").textContent = \`\${100 - pctUsed}% libre\`;
    document.getElementById("live-bottom-pct").style.color = t.textSub;

    const track = document.getElementById("live-track");
    track.style.background = t.trackBg;
    const fill = document.getElementById("live-fill");
    fill.style.width = pctUsed + "%";
    fill.style.background = \`linear-gradient(90deg, \${t.gradStops.join(",")})\`;

    const grid = document.getElementById("theme-grid");
    grid.innerHTML = "";
    Object.keys(STATE.themes).forEach(k => {
      const item = STATE.themes[k];
      const tile = document.createElement("div");
      tile.className = "theme-tile" + (k === draftTheme ? " selected" : "");
      tile.onclick = () => selectDraftTheme(k);
      tile.innerHTML = \`
        <div class="tt-header">
          <div class="tt-swatch" style="background: linear-gradient(135deg, \${item.bgStart}, \${item.bgEnd});">
            <span style="width:12px; height:12px; border-radius:50%; background:\${item.primary}; display:block;"></span>
          </div>
          <div class="tt-check">✓</div>
        </div>
        <div class="tt-name">\${item.name}</div>
        <div class="tt-grad" style="background: linear-gradient(90deg, \${item.gradStops.join(",")});"></div>
      \`;
      grid.appendChild(tile);
    });
  }

  /* ==================== ALIASES ==================== */
  function saveAliases() {
    const a1 = document.getElementById("input-alias-1").value.trim() || "Línea 1";
    const a2 = document.getElementById("input-alias-2").value.trim() || "Línea 2";
    STATE.settings.aliases[1] = a1;
    STATE.settings.aliases[2] = a2;
    sendBridge("saveAliases", { a1, a2 });
    renderMain();
    goBack();
    showToast("Etiquetas guardadas");
  }

  /* ==================== SETUP WIZARD ==================== */
  function openWizard(isInitial = false) {
    wizCount = STATE.settings.lineCount || 1;
    wizCarriers = {
      1: (STATE.settings.carriers && STATE.settings.carriers[1]) || "att",
      2: (STATE.settings.carriers && STATE.settings.carriers[2]) || "att"
    };
    document.getElementById("wiz-cancel-btn").style.visibility = isInitial ? "hidden" : "visible";
    document.getElementById("w-alias-1").value = STATE.settings.aliases?.[1] || (wizCount === 2 ? "Personal" : "Mi Línea");
    document.getElementById("w-alias-2").value = STATE.settings.aliases?.[2] || "Trabajo";
    document.getElementById("w-phone-1").value = STATE.creds?.[1]?.username || "";
    document.getElementById("w-pass-1").value = STATE.creds?.[1]?.password || "";
    document.getElementById("w-phone-2").value = STATE.creds?.[2]?.username || "";
    document.getElementById("w-pass-2").value = STATE.creds?.[2]?.password || "";

    setWizardCount(wizCount);
    setWizCarrier(1, wizCarriers[1]);
    setWizCarrier(2, wizCarriers[2]);
    validateWizard();
    navigateTo("screen-wizard");
  }

  function setWizardCount(n) {
    wizCount = n;
    document.getElementById("wiz-cnt-1").classList.toggle("active", n === 1);
    document.getElementById("wiz-cnt-2").classList.toggle("active", n === 2);
    document.getElementById("wiz-line2-section").style.display = n === 2 ? "block" : "none";
    validateWizard();
  }

  function setWizCarrier(lineIdx, cId) {
    wizCarriers[lineIdx] = cId;
    document.getElementById(\`w-c\${lineIdx}-att\`).className = "carrier-pill" + (cId === "att" ? " active-att" : "");
    document.getElementById(\`w-c\${lineIdx}-telcel\`).className = "carrier-pill" + (cId === "telcel" ? " active-telcel" : "");
  }

  function validateWizard() {
    const p1 = document.getElementById("w-phone-1").value.replace(/\\D/g, "");
    const pass1 = document.getElementById("w-pass-1").value;
    const ok1 = /^\\d{10}$/.test(p1) && pass1.length > 0;
    document.getElementById("w-phone1-ok").style.display = /^\\d{10}$/.test(p1) ? "inline" : "none";

    let ok2 = true;
    if (wizCount === 2) {
      const p2 = document.getElementById("w-phone-2").value.replace(/\\D/g, "");
      const pass2 = document.getElementById("w-pass-2").value;
      ok2 = /^\\d{10}$/.test(p2) && pass2.length > 0;
      document.getElementById("w-phone2-ok").style.display = /^\\d{10}$/.test(p2) ? "inline" : "none";
    }
    document.getElementById("wiz-save-btn").disabled = !(ok1 && ok2);
  }

  function submitWizard() {
    const btn = document.getElementById("wiz-save-btn");
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Guardando y sincronizando...';

    const payload = {
      lineCount: wizCount,
      line1: {
        carrier: wizCarriers[1],
        alias: document.getElementById("w-alias-1").value.trim() || "Línea 1",
        username: document.getElementById("w-phone-1").value.replace(/\\D/g, ""),
        password: document.getElementById("w-pass-1").value
      },
      line2: wizCount === 2 ? {
        carrier: wizCarriers[2],
        alias: document.getElementById("w-alias-2").value.trim() || "Línea 2",
        username: document.getElementById("w-phone-2").value.replace(/\\D/g, ""),
        password: document.getElementById("w-pass-2").value
      } : null
    };
    sendBridge("saveWizard", payload);
    goBack();
  }

  renderMain();
  if (${startInWizard ? "true" : "false"}) {
    openWizard(true);
  }
</script>
</body>
</html>`;
}

function buildAppStateSnapshot(initialToast = null) {
  const settings = readSettings();
  const c1 = readCache(1);
  const c2 = readCache(2);
  if (c1) c1.timeLabel = formatTime(c1.updatedAt);
  if (c2) c2.timeLabel = formatTime(c2.updatedAt);

  return {
    settings,
    themes: THEMES,
    caches: { 1: c1, 2: c2 },
    creds: {
      1: getLineCredentials(1),
      2: getLineCredentials(2)
    },
    initialToast
  };
}

async function showAppMenu(brandTitle, startInWizard = false) {
  const webView = new WebView();
  const html = buildAppleHIGAppHTML(JSON.stringify(buildAppStateSnapshot(null)), startInWizard);
  await webView.loadHTML(html);

  webView.shouldAllowRequest = (req) => {
    const url = req.url || "";
    if (!url.startsWith("jbda://action")) return true;

    try {
      const raw = decodeURIComponent(url.split("data=")[1] || "{}");
      const msg = JSON.parse(raw);

      if (msg.action === "copyText") {
        if (msg.text && typeof Pasteboard !== "undefined") {
          Pasteboard.copyString(String(msg.text));
        }
        return false;
      }

      if (msg.action === "close") {
        Script.setWidget(createWidget({ immediateRefresh: true }));
        if (typeof App !== "undefined" && App.close) App.close();
        return false;
      }

      if (msg.action === "saveSetting") {
        const s = readSettings();
        s[msg.key] = msg.value;
        saveSettings(s);
        Script.setWidget(createWidget({ immediateRefresh: true }));
        return false;
      }

      if (msg.action === "saveThemeAndView") {
        const s = readSettings();
        s.theme = msg.theme;
        s.view = msg.view === "bar" ? "bar" : "ring";
        saveSettings(s);
        Script.setWidget(createWidget({ immediateRefresh: true }));
        return false;
      }

      if (msg.action === "saveAliases") {
        const s = readSettings();
        s.aliases = s.aliases || {};
        s.aliases[1] = msg.a1;
        s.aliases[2] = msg.a2;
        saveSettings(s);
        const c1 = readCache(1);
        if (c1) { c1.alias = msg.a1; saveCache(1, c1); }
        const c2 = readCache(2);
        if (c2) { c2.alias = msg.a2; saveCache(2, c2); }
        Script.setWidget(createWidget({ immediateRefresh: true }));
        return false;
      }

      if (msg.action === "sync") {
        (async () => {
          const syncLineRequest = msg.lineIndex || null;
          const res = await updateAllConfiguredLines(true, syncLineRequest);
          const okCount = Object.values(res).filter(r => r && !r._error).length;
          const toastMsg = okCount > 0
            ? `✅ ${okCount} línea(s) actualizada(s)`
            : `⚠️ ${(res[1] && res[1]._error) || (res[2] && res[2]._error) || "Error al sincronizar"}`;
          const snapJSON = JSON.stringify(buildAppStateSnapshot(null));
          await webView.evaluateJavaScript(`onStateUpdated(${snapJSON}, ${JSON.stringify(toastMsg)})`);
          Script.setWidget(createWidget({ immediateRefresh: true }));
        })();
        return false;
      }

      if (msg.action === "saveWizard") {
        (async () => {
          const s = readSettings();
          s.lineCount = msg.lineCount === 2 ? 2 : 1;
          s.aliases = s.aliases || { 1: "Línea 1", 2: "Línea 2" };
          s.carriers = s.carriers || { 1: "att", 2: "att" };

          s.carriers[1] = msg.line1.carrier;
          s.aliases[1] = msg.line1.alias;
          const k1 = getLineKeys(1);
          Keychain.set(k1.userKey, msg.line1.username);
          Keychain.set(k1.passKey, msg.line1.password);

          if (s.lineCount === 2 && msg.line2) {
            s.carriers[2] = msg.line2.carrier;
            s.aliases[2] = msg.line2.alias;
            const k2 = getLineKeys(2);
            Keychain.set(k2.userKey, msg.line2.username);
            Keychain.set(k2.passKey, msg.line2.password);
          } else {
            removeLineData(2);
          }

          s.configured = true;
          saveSettings(s);

          const res = await updateAllConfiguredLines(true);
          const okCount = Object.values(res).filter(r => r && !r._error).length;
          const toastMsg = okCount > 0 ? "✅ Líneas configuradas y sincronizadas" : "⚠️ Guardado (revisa conexión o clave)";
          const snapJSON = JSON.stringify(buildAppStateSnapshot(null));
          await webView.evaluateJavaScript(`onStateUpdated(${snapJSON}, ${JSON.stringify(toastMsg)})`);
          Script.setWidget(createWidget({ immediateRefresh: true }));
        })();
        return false;
      }
    } catch (e) {}

    return false;
  };

  await webView.present(false);
  Script.setWidget(createWidget({ immediateRefresh: true }));
}

// ======================================================
// PUNTO DE ENTRADA PRINCIPAL
// ======================================================

async function main() {
  if (config.runsInWidget) {
    const widget = createWidget();
    Script.setWidget(widget);
    Script.complete();
    return;
  }

  const qp = args.queryParameters || {};

  if (qp.action === "check") {
    const settings = readSettings();
    const count = settings.lineCount === 2 ? 2 : 1;
    const lines = [];
    for (let i = 1; i <= count; i++) {
      const d = readCache(i);
      const alias = (settings.aliases && settings.aliases[i]) || `Línea ${i}`;
      if (d) {
        lines.push(`${alias}: ${formatGB(d.availableGB)} GB libres (${Math.round(100 - d.percentUsed)}%) · Corte en ${d.daysLeft ?? "--"} días.`);
      } else {
        lines.push(`${alias}: Sin datos sincronizados.`);
      }
    }
    const summaryText = lines.join("\n");
    if (typeof Script.setShortcutOutput === "function") {
      Script.setShortcutOutput(summaryText);
    }
    const n = new Notification();
    n.title = APP_CONFIG.appName;
    n.body = summaryText;
    await n.schedule();
    Script.complete();
    return;
  }

  if (qp.refresh === "1") {
    if (!args.widgetParameter && qp.widgetParam) {
      args.widgetParameter = qp.widgetParam;
    }
    const targetLine = qp.line ? parseInt(qp.line, 10) : null;
    const validTarget = (targetLine === 1 || targetLine === 2) ? targetLine : null;
    await updateAllConfiguredLines(validTarget !== null, validTarget);
    const widget = createWidget({ immediateRefresh: true });
    Script.setWidget(widget);
    Script.complete();
    if (typeof App !== "undefined" && App.close) App.close();
    return;
  }

  const settings = readSettings();
  const needsSetup = !settings.configured || !hasLineCredentials(1);
  await showAppMenu(`${APP_CONFIG.appName} By JBDA`, needsSetup);

  Script.complete();
}

await main();
