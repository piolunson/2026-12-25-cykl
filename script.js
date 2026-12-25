const STORAGE_KEY = "cykl-abonamenty-v1";
const MAX_ITEMS = 500;

export const PERIODS = {
  week: "co tydzień",
  month: "co miesiąc",
  quarter: "co kwartał",
  year: "co rok",
};

export const CATEGORIES = {
  obraz: "Obraz i dźwięk",
  praca: "Praca i chmura",
  siec: "Telefon i sieć",
  dom: "Dom i rachunki",
  zdrowie: "Zdrowie",
  nauka: "Nauka",
  transport: "Transport",
  inne: "Inne",
};

export function plural(n, one, few, many) {
  const abs = Math.abs(Math.trunc(n));
  if (abs === 1) return one;
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 2000 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function addDays(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function addMonths(iso, months) {
  const [y, m, d] = iso.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export function addPeriod(iso, period, times = 1) {
  let cur = iso;
  for (let i = 0; i < times; i += 1) {
    if (period === "week") cur = addDays(cur, 7);
    else if (period === "month") cur = addMonths(cur, 1);
    else if (period === "quarter") cur = addMonths(cur, 3);
    else if (period === "year") cur = addMonths(cur, 12);
    else throw new Error("Nieznany okres");
  }
  return cur;
}

export function parseAmount(raw) {
  let s = String(raw ?? "").trim().replace(/\s+/g, "");
  if (!s || (s.includes(",") && s.includes("."))) return null;
  s = s.replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  if (n <= 0 || n > 1_000_000) return null;
  return Math.round(n * 100) / 100;
}

export function monthlyAmount(amount, period) {
  if (period === "week") return (amount * 52) / 12;
  if (period === "month") return amount;
  if (period === "quarter") return amount / 3;
  if (period === "year") return amount / 12;
  return 0;
}

export function daysUntil(iso, today) {
  const [y, m, d] = iso.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
}

export function whenLabel(iso, today) {
  const n = daysUntil(iso, today);
  if (n === 0) return "dziś";
  if (n === 1) return "jutro";
  if (n === -1) return "wczoraj";
  if (n > 1) return `za ${n} ${plural(n, "dzień", "dni", "dni")}`;
  const ago = Math.abs(n);
  return `${ago} ${plural(ago, "dzień", "dni", "dni")} temu`;
}

export function chargesWithin(item, today, days = 30) {
  const end = addDays(today, days);
  let date = item.next;
  let total = 0;
  let guard = 0;
  if (date < today) {
    total += item.amount;
    while (date < today && guard < 500) {
      date = addPeriod(date, item.period, 1);
      guard += 1;
    }
  }
  while (date <= end && guard < 500) {
    total += item.amount;
    date = addPeriod(date, item.period, 1);
    guard += 1;
  }
  return Math.round(total * 100) / 100;
}

export function advancePayment(item, today) {
  let next = item.next;
  let steps = 0;
  if (next >= today) {
    return { next: addPeriod(next, item.period, 1), steps: 1 };
  }
  while (next < today && steps < 500) {
    next = addPeriod(next, item.period, 1);
    steps += 1;
  }
  return { next, steps };
}

export function stepsLabel(steps, period) {
  const words = {
    week: ["tydzień", "tygodnie", "tygodni"],
    month: ["miesiąc", "miesiące", "miesięcy"],
    quarter: ["kwartał", "kwartały", "kwartałów"],
    year: ["rok", "lata", "lat"],
  };
  const [one, few, many] = words[period];
  return `${steps} ${plural(steps, one, few, many)}`;
}

export function validItem(item) {
  if (!item || typeof item !== "object") return false;
  if (typeof item.id !== "string" || !item.id || item.id.length > 80) return false;
  if (typeof item.name !== "string") return false;
  const name = item.name.trim();
  if (!name || name.length > 80) return false;
  if (typeof item.amount !== "number" || !Number.isFinite(item.amount)) return false;
  if (item.amount <= 0 || item.amount > 1_000_000) return false;
  if (!Object.hasOwn(PERIODS, item.period)) return false;
  if (!isISODate(item.next)) return false;
  if (!Object.hasOwn(CATEGORIES, item.category)) return false;
  if (item.note != null && (typeof item.note !== "string" || item.note.length > 140)) return false;
  if (typeof item.paused !== "boolean") return false;
  return true;
}

export function coerceItem(raw, idFactory) {
  if (!raw || typeof raw !== "object") return null;
  const amount = typeof raw.amount === "number"
    ? Math.round(raw.amount * 100) / 100
    : parseAmount(raw.amount);
  const item = {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 80) : idFactory(),
    name: typeof raw.name === "string" ? raw.name.trim() : "",
    amount,
    period: raw.period,
    next: raw.next,
    category: Object.hasOwn(CATEGORIES, raw.category) ? raw.category : "inne",
    note: typeof raw.note === "string" ? raw.note.trim().slice(0, 140) : "",
    paused: Boolean(raw.paused),
  };
  return validItem(item) ? item : null;
}

export function summarize(items, today) {
  const active = items.filter((item) => !item.paused);
  const month = Math.round(active.reduce((sum, item) => sum + monthlyAmount(item.amount, item.period), 0) * 100) / 100;
  const soon = Math.round(active.reduce((sum, item) => sum + chargesWithin(item, today, 30), 0) * 100) / 100;
  const overdue = active.filter((item) => item.next < today).length;
  const byCat = new Map();
  for (const item of active) {
    const add = monthlyAmount(item.amount, item.period);
    byCat.set(item.category, (byCat.get(item.category) || 0) + add);
  }
  const categories = [...byCat.entries()]
    .map(([id, value]) => ({ id, label: CATEGORIES[id], value: Math.round(value * 100) / 100 }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "pl"));
  return {
    month,
    year: Math.round(month * 12 * 100) / 100,
    soon,
    overdue,
    active: active.length,
    paused: items.length - active.length,
    categories,
  };
}

export function sortItems(items, mode, today) {
  const copy = [...items];
  if (mode === "name") {
    copy.sort((a, b) => a.name.localeCompare(b.name, "pl") || a.next.localeCompare(b.next));
  } else if (mode === "cost") {
    copy.sort((a, b) => monthlyAmount(b.amount, b.period) - monthlyAmount(a.amount, a.period) || a.name.localeCompare(b.name, "pl"));
  } else {
    copy.sort((a, b) => daysUntil(a.next, today) - daysUntil(b.next, today) || a.name.localeCompare(b.name, "pl"));
  }
  return copy;
}

function money(value) {
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(value);
}

function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric" }).format(new Date(y, m - 1, d));
}

function uid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) if (child) node.append(child);
  return node;
}

function init() {
  const $ = (id) => document.getElementById(id);
  const form = $("form");
  const nameInput = $("name");
  const amountInput = $("amount");
  const periodInput = $("period");
  const nextInput = $("next");
  const categoryInput = $("category");
  const noteInput = $("note");
  const formError = $("form-error");
  const formTitle = $("form-title");
  const saveBtn = $("save");
  const cancelBtn = $("cancel");
  const status = $("status");
  const queryInput = $("query");
  const sortInput = $("sort");
  const activeList = $("active-list");
  const pausedList = $("paused-list");
  const pausedTitle = $("paused-title");
  const empty = $("empty");
  const noMatch = $("no-match");
  const breakdown = $("breakdown");
  const breakdownList = $("breakdown-list");
  const wipeBtn = $("wipe");

  let items = [];
  let persistBlocked = false;
  let editingId = null;
  let pendingDelete = null;
  let wipeArmed = false;

  function setStatus(text) {
    status.textContent = text;
  }

  function showError(text, field) {
    formError.hidden = !text;
    formError.textContent = text || "";
    for (const input of [nameInput, amountInput, nextInput]) input.removeAttribute("aria-invalid");
    if (field) field.setAttribute("aria-invalid", "true");
  }

  function readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!Array.isArray(data)) throw new Error("shape");
      return data.map((row) => coerceItem(row, uid)).filter(Boolean);
    } catch {
      persistBlocked = true;
      setStatus("Nie udało się odczytać zapisanej listy. Nowe zmiany nie zostaną zapisane, dopóki jej nie wyczyścisz albo nie zaimportujesz kopii.");
      return [];
    }
  }

  function writeStore(nextItems) {
    if (persistBlocked) return false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
      items = nextItems;
      return true;
    } catch {
      setStatus("Brak miejsca w pamięci przeglądarki. Usuń coś albo wyeksportuj listę.");
      return false;
    }
  }

  function resetForm() {
    editingId = null;
    form.reset();
    periodInput.value = "month";
    categoryInput.value = "obraz";
    nextInput.value = todayISO();
    formTitle.textContent = "Nowa pozycja";
    saveBtn.textContent = "Dodaj do listy";
    cancelBtn.hidden = true;
    showError("");
  }

  function fillForm(item) {
    editingId = item.id;
    nameInput.value = item.name;
    amountInput.value = String(item.amount).replace(".", ",");
    periodInput.value = item.period;
    nextInput.value = item.next;
    categoryInput.value = item.category;
    noteInput.value = item.note || "";
    formTitle.textContent = "Edycja pozycji";
    saveBtn.textContent = "Zapisz zmiany";
    cancelBtn.hidden = false;
    showError("");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    form.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    nameInput.focus();
  }

  function matches(item, q) {
    if (!q) return true;
    const hay = `${item.name} ${item.note || ""}`.toLocaleLowerCase("pl");
    return hay.includes(q);
  }

  function renderCard(item, today) {
    const overdue = !item.paused && item.next < today;
    const soon = !item.paused && !overdue && daysUntil(item.next, today) <= 14;
    const cls = ["card", item.paused ? "is-paused" : "", overdue ? "is-overdue" : "", soon ? "is-soon" : ""].filter(Boolean).join(" ");
    const monthly = monthlyAmount(item.amount, item.period);
    const article = el("article", { class: cls, id: `item-${item.id}` });
    const top = el("div", { class: "card-top" });
    top.append(el("h3", { text: item.name }));
    top.append(el("p", { class: "meta", text: CATEGORIES[item.category] }));
    article.append(top);
    const when = overdue ? `Zaległa · ${whenLabel(item.next, today)}` : whenLabel(item.next, today);
    article.append(el("p", { class: "when", text: `${formatDate(item.next)} · ${when}` }));
    const price = el("p", { class: "price" });
    price.append(el("span", { class: "num", text: money(item.amount) }));
    price.append(document.createTextNode(` ${PERIODS[item.period]}`));
    if (item.period !== "month") {
      price.append(el("span", { class: "sub", text: ` · średnio ${money(monthly)} / mies.` }));
    }
    article.append(price);
    if (item.note) article.append(el("p", { class: "note", text: item.note }));

    const actions = el("div", { class: "actions" });
    if (!item.paused) {
      const paid = el("button", { class: "btn primary", type: "button", text: "Opłacone" });
      paid.addEventListener("click", () => markPaid(item.id));
      actions.append(paid);
    }
    const edit = el("button", { class: "btn", type: "button", text: "Edytuj" });
    edit.addEventListener("click", () => fillForm(item));
    actions.append(edit);
    const pause = el("button", {
      class: "btn",
      type: "button",
      text: item.paused ? "Wznów" : "Wstrzymaj",
    });
    pause.addEventListener("click", () => togglePause(item.id));
    actions.append(pause);
    const removing = pendingDelete === item.id;
    const del = el("button", {
      class: removing ? "btn primary danger" : "btn danger",
      type: "button",
      text: removing ? "Potwierdź usunięcie" : "Usuń",
    });
    del.addEventListener("click", () => removeItem(item.id));
    actions.append(del);
    article.append(actions);
    return el("li", {}, [article]);
  }

  function render() {
    const today = todayISO();
    const summary = summarize(items, today);
    $("stat-month").textContent = money(summary.month);
    $("stat-year").textContent = money(summary.year);
    $("stat-soon").textContent = money(summary.soon);
    $("stat-soon-hint").textContent = summary.overdue
      ? `30 dni · zaległe: ${summary.overdue}`
      : "najbliższe 30 dni";
    $("stat-count").textContent = String(summary.active);
    $("stat-paused").textContent = `wstrzymane: ${summary.paused}`;

    breakdownList.replaceChildren();
    if (summary.categories.length === 0) {
      breakdown.hidden = true;
    } else {
      breakdown.hidden = false;
      const max = summary.categories[0].value || 1;
      for (const cat of summary.categories) {
        const pct = Math.max(2, Math.round((cat.value / max) * 100));
        const share = summary.month > 0 ? Math.round((cat.value / summary.month) * 100) : 0;
        const meta = el("div", { class: "bar-meta" });
        meta.append(el("span", { text: cat.label }));
        meta.append(el("span", { text: `${money(cat.value)} · ${share}%` }));
        const bar = el("div", { class: "bar" }, [el("span", { style: `width:${pct}%` })]);
        breakdownList.append(el("li", {}, [meta, bar]));
      }
    }

    const q = queryInput.value.trim().toLocaleLowerCase("pl");
    const active = sortItems(items.filter((item) => !item.paused && matches(item, q)), sortInput.value, today);
    const paused = sortItems(items.filter((item) => item.paused && matches(item, q)), "name", today);
    activeList.replaceChildren(...active.map((item) => renderCard(item, today)));
    pausedList.replaceChildren(...paused.map((item) => renderCard(item, today)));
    pausedTitle.hidden = paused.length === 0;
    const any = items.length > 0;
    const anyVisible = active.length + paused.length > 0;
    empty.hidden = any;
    noMatch.hidden = !any || anyVisible;
  }

  function upsert(event) {
    event.preventDefault();
    const name = nameInput.value.trim();
    const amount = parseAmount(amountInput.value);
    const next = nextInput.value;
    if (!name) {
      showError("Podaj nazwę.", nameInput);
      nameInput.focus();
      return;
    }
    if (amount == null) {
      showError("Podaj kwotę większą od zera, maksymalnie dwa miejsca po przecinku.", amountInput);
      amountInput.focus();
      return;
    }
    if (!isISODate(next)) {
      showError("Wybierz prawdziwą datę następnej płatności.", nextInput);
      nextInput.focus();
      return;
    }
    const draft = {
      id: editingId || uid(),
      name,
      amount,
      period: periodInput.value,
      next,
      category: categoryInput.value,
      note: noteInput.value.trim(),
      paused: false,
    };
    let nextItems;
    if (editingId) {
      const prev = items.find((item) => item.id === editingId);
      if (!prev) {
        showError("Ta pozycja została już usunięta.");
        return;
      }
      draft.paused = prev.paused;
      nextItems = items.map((item) => (item.id === editingId ? draft : item));
    } else {
      if (items.length >= MAX_ITEMS) {
        showError(`Lista mieści najwyżej ${MAX_ITEMS} pozycji.`);
        return;
      }
      nextItems = [draft, ...items];
    }
    if (!writeStore(nextItems)) return;
    const edited = Boolean(editingId);
    pendingDelete = null;
    wipeArmed = false;
    wipeBtn.textContent = "Wyczyść listę";
    resetForm();
    render();
    setStatus(edited ? `Zapisano „${name}”.` : `Dodano „${name}”.`);
  }

  function markPaid(id) {
    const item = items.find((row) => row.id === id);
    if (!item) return;
    const today = todayISO();
    const moved = advancePayment(item, today);
    if (!writeStore(items.map((row) => (row.id === id ? { ...row, next: moved.next } : row)))) return;
    pendingDelete = null;
    render();
    setStatus(`„${item.name}” opłacone. Następna płatność: ${formatDate(moved.next)} (przesunięto o ${stepsLabel(moved.steps, item.period)}).`);
  }

  function togglePause(id) {
    const item = items.find((row) => row.id === id);
    if (!item) return;
    if (!writeStore(items.map((row) => (row.id === id ? { ...row, paused: !row.paused } : row)))) return;
    pendingDelete = null;
    render();
    setStatus(item.paused ? `Wznowiono „${item.name}”.` : `Wstrzymano „${item.name}”. Nie wlicza się do sum.`);
  }

  function removeItem(id) {
    if (pendingDelete !== id) {
      pendingDelete = id;
      wipeArmed = false;
      wipeBtn.textContent = "Wyczyść listę";
      render();
      setStatus("Kliknij ponownie, aby usunąć tę pozycję.");
      return;
    }
    const item = items.find((row) => row.id === id);
    if (!writeStore(items.filter((row) => row.id !== id))) return;
    pendingDelete = null;
    if (editingId === id) resetForm();
    render();
    setStatus(item ? `Usunięto „${item.name}”.` : "Usunięto pozycję.");
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = "cykl-abonamenty.json";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatus(items.length ? `Wyeksportowano ${items.length} ${plural(items.length, "pozycję", "pozycje", "pozycji")}.` : "Wyeksportowano pustą listę.");
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const data = JSON.parse(String(reader.result));
        const rows = Array.isArray(data) ? data : data?.items;
        if (!Array.isArray(rows)) throw new Error("shape");
        const known = new Set(items.map((item) => item.id));
        const next = [];
        for (const row of rows) {
          const item = coerceItem(row, uid);
          if (!item) continue;
          if (known.has(item.id)) item.id = uid();
          known.add(item.id);
          next.push(item);
        }
        if (next.length === 0) {
          setStatus("W pliku nie było poprawnych pozycji.");
          return;
        }
        if (items.length + next.length > MAX_ITEMS) {
          setStatus(`Import przekroczyłby limit ${MAX_ITEMS} pozycji.`);
          return;
        }
        const merged = [...next, ...items];
        persistBlocked = false;
        if (!writeStore(merged)) return;
        pendingDelete = null;
        render();
        setStatus(`Zaimportowano ${next.length} ${plural(next.length, "pozycję", "pozycje", "pozycji")}.`);
      } catch {
        setStatus("Nie rozpoznano pliku. Oczekiwany jest JSON z listą abonamentów.");
      }
    });
    reader.addEventListener("error", () => setStatus("Nie udało się odczytać pliku."));
    reader.readAsText(file);
  }

  function wipe() {
    if (!wipeArmed) {
      wipeArmed = true;
      pendingDelete = null;
      wipeBtn.textContent = "Potwierdź czyszczenie";
      render();
      setStatus("Kliknij ponownie, aby usunąć całą listę z tej przeglądarki.");
      return;
    }
    persistBlocked = false;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      setStatus("Nie udało się wyczyścić pamięci przeglądarki.");
      return;
    }
    items = [];
    wipeArmed = false;
    wipeBtn.textContent = "Wyczyść listę";
    pendingDelete = null;
    resetForm();
    render();
    setStatus("Lista wyczyszczona.");
  }

  form.addEventListener("submit", upsert);
  cancelBtn.addEventListener("click", () => {
    resetForm();
    setStatus("Anulowano edycję.");
  });
  queryInput.addEventListener("input", render);
  sortInput.addEventListener("change", render);
  $("export").addEventListener("click", exportJson);
  $("import-btn").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", () => {
    const file = $("import-file").files?.[0];
    $("import-file").value = "";
    if (file) importJson(file);
  });
  wipeBtn.addEventListener("click", wipe);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && editingId) {
      resetForm();
      setStatus("Anulowano edycję.");
    }
  });

  items = readStore();
  resetForm();
  render();
}

if (typeof document !== "undefined") init();
