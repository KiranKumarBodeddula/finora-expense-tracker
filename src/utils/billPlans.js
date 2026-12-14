function getUserScope() {
  try {
    const user = JSON.parse(localStorage.getItem("finora_user") || "{}");
    return user._id || user.id || user.email || "default";
  } catch (error) {
    console.error("Unable to identify bill-plan owner:", error);
    return "default";
  }
}

export function getBillPlansStorageKey() {
  return `finora_bill_plans:${encodeURIComponent(
    String(getUserScope()).toLowerCase()
  )}`;
}

export function loadBillPlans() {
  try {
    const savedPlans = localStorage.getItem(getBillPlansStorageKey());
    if (!savedPlans) return [];

    const plans = JSON.parse(savedPlans);
    if (!Array.isArray(plans)) {
      throw new Error("Saved bill reminders are not a list.");
    }

    return plans;
  } catch (error) {
    console.error("Unable to load bill reminders:", error);
    throw new Error("Unable to load bill reminders from this browser.", {
      cause: error
    });
  }
}

export function saveBillPlans(plans) {
  try {
    localStorage.setItem(
      getBillPlansStorageKey(),
      JSON.stringify(plans)
    );
    window.dispatchEvent(new Event("finora:alerts-refresh"));
  } catch (error) {
    console.error("Unable to save bill reminders:", error);
    throw new Error("Unable to save bill reminders in this browser.", {
      cause: error
    });
  }
}

function getClampedDueDate(year, month, dueDay) {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(Number(dueDay), lastDay));
}

function parseLocalDate(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

export function advanceBillDueDate(date, recurrence = "monthly") {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (recurrence === "weekly") {
    next.setDate(next.getDate() + 7);
    return next;
  }

  const monthStep =
    recurrence === "quarterly"
      ? 3
      : recurrence === "yearly"
        ? 12
        : 1;
  const targetMonth = next.getMonth() + monthStep;
  const lastDay = new Date(
    next.getFullYear(),
    targetMonth + 1,
    0
  ).getDate();

  return new Date(
    next.getFullYear(),
    targetMonth,
    Math.min(next.getDate(), lastDay)
  );
}

export function getBillOccurrence(plan, today = new Date()) {
  const todayDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const dueDate =
    parseLocalDate(plan.dueDate) ||
    getClampedDueDate(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      plan.dueDay
    );
  const completedPeriods = [
    ...(plan.paidPeriods || []),
    ...(plan.skippedPeriods || [])
  ];

  for (let count = 0; count < 500; count += 1) {
    const dueKey = toDateKey(dueDate);
    const monthKey = dueKey.slice(0, 7);
    const isComplete =
      completedPeriods.includes(dueKey) ||
      (plan.recurrence !== "weekly" && completedPeriods.includes(monthKey));

    if (!isComplete || dueDate >= todayDate) break;

    const nextDueDate = advanceBillDueDate(
      dueDate,
      plan.recurrence || "monthly"
    );
    dueDate.setTime(nextDueDate.getTime());
  }

  const dueKey = toDateKey(dueDate);
  const monthKey = dueKey.slice(0, 7);
  const dayDifference = Math.round(
    (dueDate.getTime() - todayDate.getTime()) / 86400000
  );

  return { monthKey, dueKey, dueDate, dayDifference };
}

export function getBillDueInfo(plan, today = new Date()) {
  const { monthKey, dueKey, dueDate, dayDifference } = getBillOccurrence(
    plan,
    today
  );
  const completedPeriods = [
    ...(plan.paidPeriods || []),
    ...(plan.skippedPeriods || [])
  ];

  if (
    completedPeriods.includes(dueKey) ||
    (plan.recurrence !== "weekly" && completedPeriods.includes(monthKey))
  ) {
    return null;
  }

  if (dayDifference < 0) {
    return {
      monthKey,
      dueKey,
      dueDate,
      message: `Overdue by ${Math.abs(dayDifference)} day${
        Math.abs(dayDifference) === 1 ? "" : "s"
      }`,
      urgent: true
    };
  }

  if (dayDifference <= Number(plan.reminderDaysBefore ?? 3)) {
    return {
      monthKey,
      dueKey,
      dueDate,
      message:
        dayDifference === 0
          ? "Due today"
          : `Due in ${dayDifference} day${dayDifference === 1 ? "" : "s"}`,
      urgent: dayDifference <= 1
    };
  }

  return null;
}
