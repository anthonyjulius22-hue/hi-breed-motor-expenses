const STORAGE_KEY = "hibreed_motor_tracker_v1";

const incomeCategories = [
  "Passenger fares",
  "Delivery income",
  "Other income"
];

const expenseCategories = [
  "Fuel",
  "Engine oil",
  "Servicing",
  "Repairs",
  "Tyres and tubes",
  "Parts and accessories",
  "Insurance and licensing",
  "Rider / operating costs",
  "Other expense"
];

let transactions = loadTransactions();
let currentType = "income";
let editingId = null;

const $ = (id) => document.getElementById(id);

const money = (value) =>
  "GH₵" + Number(value || 0).toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

function today() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Could not load saved transactions:", error);
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    return true;
  } catch (error) {
    console.error("Could not save transactions:", error);
    alert(
      "Your changes could not be saved. Your browser storage may be full or unavailable. Please download a backup and try again."
    );
    return false;
  }
}

function parseLocalDate(dateString) {
  if (!dateString) return null;

  const parts = dateString.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;

  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isThisMonth(dateString) {
  const date = parseLocalDate(dateString);
  const now = new Date();

  return Boolean(
    date &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
}

function totals(items) {
  const income = items
    .filter(t => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const expenses = items
    .filter(t => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  return {
    income,
    expenses,
    profit: income - expenses
  };
}

function chronologicalTransactions(items) {
  return [...items].sort((a, b) => {
    const dateComparison = String(a.date || "").localeCompare(String(b.date || ""));
    if (dateComparison !== 0) return dateComparison;

    return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
  });
}

/* --------------------------------
   DASHBOARD
-------------------------------- */

function renderDashboard() {
  const month = totals(transactions.filter(t => isThisMonth(t.date)));
  const all = totals(transactions);

  $("monthIncome").textContent = money(month.income);
  $("monthExpenses").textContent = money(month.expenses);
  $("monthProfit").textContent = money(month.profit);
  $("monthProfit").style.color = month.profit < 0 ? "#b33b3b" : "#17231d";

  $("allIncome").textContent = money(all.income);
  $("allExpenses").textContent = money(all.expenses);
  $("allProfit").textContent = money(all.profit);
  $("allProfit").style.color = all.profit < 0 ? "#b33b3b" : "#218354";

  const readings = chronologicalTransactions(
    transactions.filter(t =>
      t.odometer !== "" &&
      t.odometer !== null &&
      t.odometer !== undefined &&
      Number.isFinite(Number(t.odometer))
    )
  );

  const latestReading = readings.length ? readings[readings.length - 1] : null;

  $("latestOdometer").textContent = latestReading
    ? Number(latestReading.odometer).toLocaleString("en-GH") + " km"
    : "Not recorded";

  const litres = transactions
    .filter(t => t.type === "expense" && t.category === "Fuel")
    .reduce((sum, t) => sum + Number(t.litres || 0), 0);

  $("totalLitres").textContent = litres.toFixed(2) + " L";
}

/* --------------------------------
   FINANCIAL REPORTS
-------------------------------- */

function getReportDateRange(period) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start);

  if (period === "daily") {
    return {
      start: dateKey(start),
      end: dateKey(end),
      label: `Showing today's performance (${dateKey(start)}).`
    };
  }

  if (period === "weekly") {
    const day = start.getDay();
    const daysSinceMonday = (day + 6) % 7;

    start.setDate(start.getDate() - daysSinceMonday);
    end.setDate(start.getDate() + 6);

    return {
      start: dateKey(start),
      end: dateKey(end),
      label: `Showing this week: ${dateKey(start)} to ${dateKey(end)}.`
    };
  }

  if (period === "monthly") {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    return {
      start: dateKey(firstDay),
      end: dateKey(lastDay),
      label: `Showing ${now.toLocaleDateString("en-GH", {
        month: "long",
        year: "numeric"
      })}.`
    };
  }

  if (period === "yearly") {
    const firstDay = new Date(now.getFullYear(), 0, 1);
    const lastDay = new Date(now.getFullYear(), 11, 31);

    return {
      start: dateKey(firstDay),
      end: dateKey(lastDay),
      label: `Showing the ${now.getFullYear()} calendar year.`
    };
  }

  return {
    start: null,
    end: null,
    label: "Showing all recorded transactions."
  };
}

function renderFinancialReports() {
  const period = $("reportPeriod").value;
  const range = getReportDateRange(period);

  const reportTransactions = transactions.filter(t => {
    if (period === "all") return true;
    return t.date >= range.start && t.date <= range.end;
  });

  const reportTotals = totals(reportTransactions);

  $("reportIncome").textContent = money(reportTotals.income);
  $("reportExpenses").textContent = money(reportTotals.expenses);
  $("reportProfit").textContent = money(reportTotals.profit);
  $("reportProfit").style.color =
    reportTotals.profit < 0 ? "#b33b3b" : "#218354";

  $("reportCount").textContent = reportTransactions.length.toLocaleString("en-GH");
  $("reportPeriodLabel").textContent = range.label;
}

/* --------------------------------
   FUEL AND MILEAGE INSIGHTS
-------------------------------- */

function renderFuelInsights() {
  const fuelTransactions = chronologicalTransactions(
    transactions.filter(t =>
      t.type === "expense" &&
      t.category === "Fuel" &&
      Number(t.litres) > 0
    )
  );

  const totalFuel = fuelTransactions.reduce(
    (sum, t) => sum + Number(t.litres || 0),
    0
  );

  const fullTankTransactions = chronologicalTransactions(
    fuelTransactions.filter(t => t.fullTank === true)
  );

  $("insightTotalFuel").textContent = totalFuel.toFixed(2) + " L";
  $("insightFullTanks").textContent = String(fullTankTransactions.length);

  if (fullTankTransactions.length < 2) {
    $("insightDistance").textContent = "Not available";
    $("insightEconomy").textContent = "Not available";
    $("fuelInsightMessage").textContent =
      "Record at least two full-tank fuel purchases, including the odometer reading and litres, to calculate distance and fuel economy.";
    return;
  }

  const previousFullTank =
    fullTankTransactions[fullTankTransactions.length - 2];

  const latestFullTank =
    fullTankTransactions[fullTankTransactions.length - 1];

  const previousOdometer = Number(previousFullTank.odometer);
  const latestOdometer = Number(latestFullTank.odometer);
  const distance = latestOdometer - previousOdometer;

  if (
    !Number.isFinite(previousOdometer) ||
    !Number.isFinite(latestOdometer) ||
    distance <= 0
  ) {
    $("insightDistance").textContent = "Check readings";
    $("insightEconomy").textContent = "Not available";
    $("fuelInsightMessage").textContent =
      "The two most recent full-tank records must have valid odometer readings, and the later reading must be higher.";
    return;
  }

  const orderedFuel = chronologicalTransactions(fuelTransactions);
  const previousIndex = orderedFuel.findIndex(
    t => String(t.id) === String(previousFullTank.id)
  );
  const latestIndex = orderedFuel.findIndex(
    t => String(t.id) === String(latestFullTank.id)
  );

  const litresBetweenFills = orderedFuel
    .slice(previousIndex + 1, latestIndex + 1)
    .reduce((sum, t) => sum + Number(t.litres || 0), 0);

  const economy =
    litresBetweenFills > 0 ? distance / litresBetweenFills : 0;

  $("insightDistance").textContent =
    distance.toLocaleString("en-GH", { maximumFractionDigits: 1 }) + " km";

  $("insightEconomy").textContent = economy > 0
    ? economy.toFixed(2) + " km/L"
    : "Not available";

  $("fuelInsightMessage").textContent =
    `Full-to-full estimate: ${distance.toLocaleString("en-GH")} km travelled using ${litresBetweenFills.toFixed(2)} L purchased between the two latest full-tank records.`;
}

/* --------------------------------
   TRANSACTION FORM
-------------------------------- */

function populateCategories(selectedCategory = "") {
  const categories =
    currentType === "income" ? incomeCategories : expenseCategories;

  $("category").innerHTML = categories
    .map(category =>
      `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`
    )
    .join("");

  if (selectedCategory && categories.includes(selectedCategory)) {
    $("category").value = selectedCategory;
  }

  updateLitresVisibility();
}

function updateLitresVisibility() {
  const isFuelExpense =
    currentType === "expense" && $("category").value === "Fuel";

  $("litresWrap").classList.toggle("hidden", !isFuelExpense);
  $("fullTankWrap").classList.toggle("hidden", !isFuelExpense);

  if (!isFuelExpense) {
    $("litres").value = "";
    $("fullTank").checked = false;
  }
}

function resetFormMode() {
  editingId = null;
  currentType = "income";

  $("formTitle").textContent = "Record income";
  $("saveButton").textContent = "Save transaction";
  $("formEyebrow").textContent = "NEW TRANSACTION";

  $("transactionForm").reset();
  $("transactionType").value = "income";
  $("date").value = today();

  populateCategories();
  $("formMessage").textContent = "";
}

function openForm(type) {
  currentType = type;
  editingId = null;

  $("transactionType").value = type;
  $("formTitle").textContent =
    type === "income" ? "Record income" : "Record expense";

  $("saveButton").textContent = "Save transaction";
  $("formEyebrow").textContent = "NEW TRANSACTION";

  $("transactionForm").reset();
  $("date").value = today();
  $("formMessage").textContent = "";

  populateCategories();

  $("entryPanel").classList.add("open");
  $("entryPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function openEditForm(id) {
  const transaction = transactions.find(
    t => String(t.id) === String(id)
  );

  if (!transaction) {
    alert("This transaction could not be found. Refresh the page and try again.");
    return;
  }

  editingId = transaction.id;
  currentType = transaction.type;

  $("transactionType").value = transaction.type;
  $("formTitle").textContent = "Edit transaction";
  $("saveButton").textContent = "Update transaction";
  $("formEyebrow").textContent = "EDIT EXISTING RECORD";

  $("formMessage").textContent =
    "You are editing a saved transaction. Your changes will update the original record.";

  populateCategories(transaction.category);

  $("amount").value = transaction.amount ?? "";
  $("date").value = transaction.date || today();
  $("odometer").value = transaction.odometer ?? "";
  $("litres").value = transaction.litres ?? "";
  $("note").value = transaction.note || "";
  $("fullTank").checked = transaction.fullTank === true;

  updateLitresVisibility();

  $("entryPanel").classList.add("open");
  $("entryPanel").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function closeForm() {
  $("entryPanel").classList.remove("open");
  resetFormMode();
}

/* --------------------------------
   FULL-TANK ODOMETER VALIDATION
-------------------------------- */

function validateFullTankReading(odometerValue, existingId) {
  const reading = Number(odometerValue);

  const otherFullTanks = chronologicalTransactions(
    transactions.filter(t =>
      t.type === "expense" &&
      t.category === "Fuel" &&
      t.fullTank === true &&
      String(t.id) !== String(existingId)
    )
  );

  for (const tank of otherFullTanks) {
    const tankReading = Number(tank.odometer);

    if (!Number.isFinite(tankReading)) continue;

    if (tank.date < $("date").value && reading < tankReading) {
      return "This odometer reading is lower than a later full-tank record. Please check the date and reading.";
    }

    if (tank.date > $("date").value && reading > tankReading) {
      return "This odometer reading is higher than an earlier full-tank record. Please check the date and reading.";
    }

    if (tank.date === $("date").value) {
      const existing = transactions.find(
        t => String(t.id) === String(existingId)
      );

      if (
        existing &&
        String(tank.createdAt || "") < String(existing.createdAt || "") &&
        reading < tankReading
      ) {
        return "This reading is lower than a later full-tank record on the same date.";
      }

      if (
        existing &&
        String(tank.createdAt || "") > String(existing.createdAt || "") &&
        reading > tankReading
      ) {
        return "This reading is higher than an earlier full-tank record on the same date.";
      }
    }
  }

  return "";
}

/* --------------------------------
   SAVE TRANSACTION
-------------------------------- */

$("transactionForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const amount = Number($("amount").value);
  const date = $("date").value;
  const odometer = $("odometer").value;
  const litres = $("litres").value;
  const category = $("category").value;

  const isFuelExpense =
    currentType === "expense" && category === "Fuel";

  const fullTank =
    isFuelExpense && $("fullTank").checked;

  if (!Number.isFinite(amount) || amount <= 0 || !date) {
    $("formMessage").textContent = "Enter a valid amount and date.";
    return;
  }

  if (
    odometer !== "" &&
    (!Number.isFinite(Number(odometer)) || Number(odometer) < 0)
  ) {
    $("formMessage").textContent =
      "Enter a valid odometer reading (zero or higher).";
    return;
  }

  if (
    isFuelExpense &&
    litres !== "" &&
    (!Number.isFinite(Number(litres)) || Number(litres) <= 0)
  ) {
    $("formMessage").textContent =
      "Fuel litres must be greater than zero.";
    return;
  }

  if (fullTank && litres === "") {
    $("formMessage").textContent =
      "Enter the litres purchased when recording a full tank.";
    return;
  }

  if (fullTank && odometer === "") {
    $("formMessage").textContent =
      "Enter the motorcycle's odometer reading when recording a full tank.";
    return;
  }

  const existing = editingId
    ? transactions.find(t => String(t.id) === String(editingId))
    : null;

  if (editingId && !existing) {
    $("formMessage").textContent =
      "This transaction no longer exists. Close the form and refresh the history.";
    return;
  }

  if (fullTank) {
    const readingError = validateFullTankReading(odometer, editingId);

    if (readingError) {
      $("formMessage").textContent = readingError;
      return;
    }
  }

  const record = {
    id: existing
      ? existing.id
      : (window.crypto?.randomUUID
          ? window.crypto.randomUUID()
          : String(Date.now())),

    type: currentType,
    category,
    amount,
    date,
    odometer,
    litres: isFuelExpense ? litres : "",
    fullTank,
    note: $("note").value.trim(),
    createdAt: existing
      ? existing.createdAt
      : new Date().toISOString(),
    updatedAt: existing
      ? new Date().toISOString()
      : undefined
  };

  const previousTransactions = transactions;

  if (existing) {
    transactions = transactions.map(t =>
      String(t.id) === String(editingId) ? record : t
    );
  } else {
    transactions = [...transactions, record];
  }

  if (!saveTransactions()) {
    transactions = previousTransactions;
    return;
  }

  renderAll();

  $("formMessage").textContent = existing
    ? "Transaction updated successfully."
    : "Transaction saved successfully.";

  window.setTimeout(closeForm, 500);
});

/* --------------------------------
   TRANSACTION HISTORY
-------------------------------- */

function renderTransactions() {
  const filter = $("historyFilter").value;

  const items = [...transactions]
    .filter(t => filter === "all" || t.type === filter)
    .sort((a, b) =>
      ((b.date || "") + (b.createdAt || "")).localeCompare(
        (a.date || "") + (a.createdAt || "")
      )
    );

  const list = $("transactionList");

  if (!items.length) {
    list.innerHTML =
      '<div class="empty-state">No transactions found. Record your first income or expense above.</div>';
    return;
  }

  list.innerHTML = items.map(t => {
    const sign = t.type === "income" ? "+" : "−";
    const cls = t.type === "income" ? "income-text" : "expense-text";

    const detail = [
      t.date,
      t.odometer !== "" &&
      t.odometer !== null &&
      t.odometer !== undefined
        ? `${Number(t.odometer).toLocaleString("en-GH")} km`
        : "",
      t.litres ? `${Number(t.litres).toFixed(2)} L` : "",
      t.fullTank === true ? "Full tank" : "",
      t.note || ""
    ].filter(Boolean).join(" · ");

    return `<div class="transaction">
      <div class="transaction-description">
        <div class="transaction-title">${escapeHtml(t.category)}</div>
        <div class="transaction-meta">${escapeHtml(detail)}</div>
      </div>
      <div class="transaction-amount ${cls}">${sign}${money(t.amount)}</div>
      <div class="transaction-actions">
        <button class="edit-button" data-edit="${escapeHtml(t.id)}" type="button" aria-label="Edit ${escapeHtml(t.category)} transaction">Edit</button>
        <button class="delete-button" data-delete="${escapeHtml(t.id)}" type="button" aria-label="Delete ${escapeHtml(t.category)} transaction">Delete</button>
      </div>
    </div>`;
  }).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

/* --------------------------------
   BUTTON EVENTS
-------------------------------- */

$("showIncome").addEventListener("click", () => openForm("income"));
$("showExpense").addEventListener("click", () => openForm("expense"));
$("closeForm").addEventListener("click", closeForm);
$("cancelForm").addEventListener("click", closeForm);

$("category").addEventListener("change", updateLitresVisibility);
$("historyFilter").addEventListener("change", renderTransactions);
$("reportPeriod").addEventListener("change", renderFinancialReports);

/* --------------------------------
   EDIT AND DELETE EVENTS
-------------------------------- */

$("transactionList").addEventListener("click", (event) => {
  const editButton = event.target.closest("button[data-edit]");

  if (editButton) {
    openEditForm(editButton.dataset.edit);
    return;
  }

  const deleteButton = event.target.closest("button[data-delete]");
  if (!deleteButton) return;

  const id = deleteButton.dataset.delete;

  if (!confirm(
    "Delete this transaction? This cannot be undone unless you have a backup."
  )) return;

  const previousTransactions = transactions;

  transactions = transactions.filter(
    t => String(t.id) !== String(id)
  );

  if (!saveTransactions()) {
    transactions = previousTransactions;
    return;
  }

  renderAll();
});

/* --------------------------------
   BACKUP AND EXPORT
-------------------------------- */

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("backupButton").addEventListener("click", () => {
  downloadFile(
    `hi-breed-motor-backup-${today()}.json`,
    JSON.stringify({
      app: "Hi-Breed Motor Tracker",
      version: 1,
      exportedAt: new Date().toISOString(),
      transactions
    }, null, 2),
    "application/json"
  );

  $("backupMessage").textContent =
    "Backup download started. Keep the file somewhere safe.";
});

$("csvButton").addEventListener("click", () => {
  const headers = [
    "Date",
    "Type",
    "Category",
    "Amount_GHS",
    "Odometer_km",
    "Fuel_litres",
    "Full_Tank",
    "Note"
  ];

  const rows = transactions.map(t => [
    t.date,
    t.type,
    t.category,
    t.amount,
    t.odometer || "",
    t.litres || "",
    t.fullTank === true ? "Yes" : "No",
    t.note || ""
  ]);

  const csv = [headers, ...rows]
    .map(row =>
      row.map(value =>
        `"${String(value ?? "").replace(/"/g, '""')}"`
      ).join(",")
    )
    .join("\n");

  downloadFile(
    `hi-breed-motor-transactions-${today()}.csv`,
    csv,
    "text/csv;charset=utf-8"
  );

  $("backupMessage").textContent = "CSV export started.";
});

/* --------------------------------
   RESTORE BACKUP
-------------------------------- */

$("restoreInput").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const data = JSON.parse(await file.text());

    if (!Array.isArray(data.transactions)) {
      throw new Error("This file is not a valid Hi-Breed backup.");
    }

    const valid = data.transactions.every(t =>
      t &&
      typeof t === "object" &&
      t.id !== undefined &&
      ["income", "expense"].includes(t.type) &&
      Number.isFinite(Number(t.amount)) &&
      t.date
    );

    if (!valid) {
      throw new Error("The backup contains an invalid transaction record.");
    }

    if (!confirm(
      "Restore this backup? It will replace the transactions currently saved in this browser."
    )) return;

    const previousTransactions = transactions;

    // Older backups may not contain the fullTank property.
    // These records are safely treated as ordinary transactions.
    transactions = data.transactions.map(t => ({
      ...t,
      fullTank: t.fullTank === true
    }));

    if (!saveTransactions()) {
      transactions = previousTransactions;
      return;
    }

    renderAll();

    $("backupMessage").textContent =
      "Backup restored successfully.";

  } catch (error) {
    $("backupMessage").textContent =
      error.message || "Could not restore this file.";
  } finally {
    event.target.value = "";
  }
});

/* --------------------------------
   REFRESH ALL APP SECTIONS
-------------------------------- */

function renderAll() {
  renderDashboard();
  renderTransactions();
  renderFinancialReports();
  renderFuelInsights();
}

/* --------------------------------
   INITIAL APP LOAD
-------------------------------- */

$("date").value = today();

populateCategories();
renderAll();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(error => console.error("Service worker registration failed:", error));
  });
}