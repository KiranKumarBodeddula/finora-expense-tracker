import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowDownLeft,
  Check,
  Copy,
  Plus,
  Receipt,
  Users,
  X
} from "lucide-react";
import {
  formatDate,
  formatMoney
} from "../utils/financeStorage";
import {
  acceptGroupInvite,
  addSharedGroupActivity,
  createGroupInvite,
  createSharedGroup,
  getGroupInvite,
  loadSharedGroups,
  removeSharedGroupMember,
  revokeGroupInvite,
  updateSharedGroup
} from "../api/groups";
import { useProductMode } from "../contexts/useProductMode";
import "./ProductPages.css";

const expenseCategories = ["Travel", "Food", "Stay", "Transport", "Activities", "Other"];

function getUserName() {
  try {
    return JSON.parse(localStorage.getItem("finora_user") || "{}").name || "You";
  } catch (error) {
    console.error("Unable to load group owner name:", error);
    return "You";
  }
}

function getCurrentUserId() {
  try {
    const user = JSON.parse(localStorage.getItem("finora_user") || "{}");
    return String(user._id || user.id || "");
  } catch (error) {
    console.error("Unable to load current account ID:", error);
    return "";
  }
}

function cents(value) {
  return Math.round(Number(value) * 100);
}

function splitShares(amount, members, splitType, rawShares) {
  const totalCents = cents(amount);
  if (splitType === "equal") {
    const each = Math.floor(totalCents / members.length);
    const remainder = totalCents - each * members.length;
    return Object.fromEntries(members.map((member, index) => [
      member.id,
      (each + (index < remainder ? 1 : 0)) / 100
    ]));
  }

  const values = members.map((member) => Number(rawShares[member.id]) || 0);
  const total = values.reduce((sum, value) => sum + value, 0);
  const expected = splitType === "percentage" ? 100 : Number(amount);
  if (Math.abs(total - expected) > (splitType === "percentage" ? 0.01 : 0.005)) {
    throw new Error(
      splitType === "percentage"
        ? "Member percentages must add up to 100%."
        : "Custom shares must add up to the expense total."
    );
  }

  const shares = {};
  let assignedCents = 0;
  members.forEach((member, index) => {
    const shareCents = index === members.length - 1
      ? totalCents - assignedCents
      : Math.round(
          splitType === "percentage"
            ? totalCents * (values[index] / 100)
            : cents(values[index])
        );
    shares[member.id] = shareCents / 100;
    assignedCents += shareCents;
  });
  return shares;
}

function getOutstandingDebts(group) {
  const balances = Object.fromEntries(
    group.members.map((member) => [member.id, 0])
  );

  (group.expenses || []).forEach((expense) => {
    balances[expense.paidBy] =
      (balances[expense.paidBy] || 0) + Number(expense.amount);
    Object.entries(expense.shares || {}).forEach(([memberId, share]) => {
      balances[memberId] = (balances[memberId] || 0) - Number(share);
    });
  });

  (group.settlements || []).forEach((settlement) => {
    balances[settlement.fromId] =
      (balances[settlement.fromId] || 0) + Number(settlement.amount);
    balances[settlement.toId] =
      (balances[settlement.toId] || 0) - Number(settlement.amount);
  });

  const creditors = Object.entries(balances)
    .filter(([, amount]) => amount > 0.01)
    .map(([id, amount]) => ({ id, amount }));
  const debtors = Object.entries(balances)
    .filter(([, amount]) => amount < -0.01)
    .map(([id, amount]) => ({ id, amount: -amount }));
  const debts = [];

  while (creditors.length && debtors.length) {
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);
    debts.push({ fromId: debtor.id, toId: creditor.id, amount });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount < 0.01) creditors.shift();
    if (debtor.amount < 0.01) debtors.shift();
  }

  return debts;
}

function GroupForm({ group, onClose, onSave }) {
  const [name, setName] = useState(group?.name || "");
  const [target, setTarget] = useState(group ? String(group.target) : "");
  const [startDate, setStartDate] = useState(group?.startDate || "");
  const [endDate, setEndDate] = useState(group?.endDate || "");
  const [membersText, setMembersText] = useState(
    group?.members.filter((member) => member.role !== "owner").map((member) => member.name).join(", ") || ""
  );
  const [error, setError] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const targetAmount = Number(target);
    if (!name.trim()) {
      setError("Enter a plan or trip name.");
      return;
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      setError("Enter a target greater than zero.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("End date must be after the start date.");
      return;
    }

    const existingOwner = group?.members.find((member) => member.role === "owner");
    const owner = existingOwner || {
      id: crypto.randomUUID(),
      name: getUserName(),
      role: "owner",
      contributed: 0
    };
    const extraMembers = [...new Set(membersText.split(",").map((item) => item.trim()).filter(Boolean))]
      .filter((memberName) => memberName.toLowerCase() !== owner.name.toLowerCase())
      .map((memberName) => {
        const existing = group?.members.find((member) => member.name === memberName);
        return existing || {
          id: crypto.randomUUID(),
          name: memberName,
          role: "member",
          contributed: 0
        };
      });
    const recordedMemberIds = new Set([
      ...(group?.contributions || []).map((item) => item.memberId),
      ...(group?.expenses || []).flatMap((item) => [
        item.paidBy,
        ...Object.keys(item.shares || {})
      ]),
      ...(group?.settlements || []).flatMap((item) => [item.fromId, item.toId])
    ]);
    const retainedMembers = (group?.members || []).filter((member) =>
      member.role !== "owner" &&
      recordedMemberIds.has(member.id) &&
      !extraMembers.some((extraMember) => extraMember.id === member.id)
    );

    onSave({
      ...(group || {}),
      id: group?.id || crypto.randomUUID(),
      name: name.trim(),
      target: targetAmount,
      startDate,
      endDate,
      ownerId: owner.id,
      members: [owner, ...extraMembers, ...retainedMembers],
      contributions: group?.contributions || [],
      expenses: group?.expenses || [],
      settlements: group?.settlements || [],
      closed: group?.closed || false
    });
  };

  return (
    <div className="product-modal-overlay" onMouseDown={onClose}>
      <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="group-form-heading" onMouseDown={(event) => event.stopPropagation()}>
        <div className="product-modal-heading">
          <div><span className="product-eyebrow">SHARED PLAN</span><h2 id="group-form-heading">{group ? "Edit plan" : "Create a group plan"}</h2><p>Plans are saved to your account. Members with recorded activity are kept when editing.</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>
        <form className="product-form" onSubmit={submit}>
          <label htmlFor="group-name">Plan name</label>
          <input id="group-name" autoFocus placeholder="e.g. Goa weekend" value={name} onChange={(event) => setName(event.target.value)} />
          <label htmlFor="group-target">Shared target</label>
          <input id="group-target" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={target} onChange={(event) => setTarget(event.target.value)} />
          <div className="product-form-grid">
            <div><label htmlFor="group-start">Start date</label><input id="group-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></div>
            <div><label htmlFor="group-end">End date</label><input id="group-end" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></div>
          </div>
          <label htmlFor="group-members">Add member names (comma separated)</label>
          <input id="group-members" placeholder="e.g. Asha, Dev" value={membersText} onChange={(event) => setMembersText(event.target.value)} />
          {error && <p className="product-form-error" role="alert">{error}</p>}
          <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">{group ? "Save changes" : "Create group"}</button></div>
        </form>
      </section>
    </div>
  );
}

function GroupActionForm({ group, type, currentUserId, onClose, onSave }) {
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const availableMembers = group.role === "owner"
    ? group.members
    : group.members.filter((member) => member.userId === currentUserId);
  const ownMemberId = availableMembers[0]?.id || group.members[0]?.id || "";
  const [memberId, setMemberId] = useState(ownMemberId);
  const [paidBy, setPaidBy] = useState(ownMemberId);
  const [splitType, setSplitType] = useState("equal");
  const [rawShares, setRawShares] = useState({});
  const [error, setError] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (type === "contribution") {
      onSave({
        kind: "contribution",
        record: { id: crypto.randomUUID(), memberId, amount: value, date: new Date().toISOString().slice(0, 10) }
      });
      return;
    }
    if (!title.trim() || !category) {
      setError("Enter an expense name and choose a category.");
      return;
    }
    try {
      const shares = splitShares(value, group.members, splitType, rawShares);
      onSave({
        kind: "expense",
        record: {
          id: crypto.randomUUID(),
          title: title.trim(),
          category,
          amount: value,
          paidBy,
          splitType,
          shares,
          date: new Date().toISOString().slice(0, 10)
        }
      });
    } catch (splitError) {
      setError(splitError.message);
    }
  };

  const expectedShare = splitType === "percentage"
    ? Number(amount || 0) / group.members.length
    : Number(amount || 0) / group.members.length;

  return (
    <div className="product-modal-overlay" onMouseDown={onClose}>
      <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="group-action-heading" onMouseDown={(event) => event.stopPropagation()}>
        <div className="product-modal-heading">
          <div><span className="product-eyebrow">{group.name}</span><h2 id="group-action-heading">{type === "contribution" ? "Add contribution" : "Add shared expense"}</h2><p>Group contributions and expenses are tracked separately.</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>
        <form className="product-form" onSubmit={submit}>
          {type === "expense" && <>
            <label htmlFor="group-expense-name">Expense name</label>
            <input id="group-expense-name" placeholder="e.g. Dinner" value={title} onChange={(event) => setTitle(event.target.value)} />
            <label htmlFor="group-expense-category">Category</label>
            <select id="group-expense-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Select category</option>
              {expenseCategories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </>}
          <label htmlFor="group-amount">Amount</label>
          <input id="group-amount" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} />
          {type === "contribution" ? (
            <><label htmlFor="contributor">Contributed by</label><select id="contributor" value={memberId} onChange={(event) => setMemberId(event.target.value)}>{availableMembers.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></>
          ) : (
            <>
              <label htmlFor="expense-payer">Paid by</label>
              <select id="expense-payer" value={paidBy} onChange={(event) => setPaidBy(event.target.value)}>{availableMembers.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select>
              <label htmlFor="split-type">Split method</label>
              <select id="split-type" value={splitType} onChange={(event) => setSplitType(event.target.value)}>
                <option value="equal">Split equally</option>
                <option value="custom">Custom amounts</option>
                <option value="percentage">Percentages</option>
              </select>
              {splitType !== "equal" && <div className="split-editor">
                {group.members.map((member) => <div className="split-member-field" key={member.id}>
                  <label htmlFor={`split-${member.id}`}>{member.name} {splitType === "percentage" ? "(%)" : "(₹)"}</label>
                  <input id={`split-${member.id}`} type="number" min="0" step={splitType === "percentage" ? "0.01" : "0.01"} inputMode="decimal" placeholder={splitType === "percentage" ? (100 / group.members.length).toFixed(2) : expectedShare.toFixed(2)} value={rawShares[member.id] || ""} onChange={(event) => setRawShares({ ...rawShares, [member.id]: event.target.value })} />
                </div>)}
              </div>}
              <p className="product-form-hint">Before saving, the split must add up to {splitType === "percentage" ? "100%" : formatMoney(amount || 0)}.</p>
            </>
          )}
          {error && <p className="product-form-error" role="alert">{error}</p>}
          <div className="product-modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">Save {type === "contribution" ? "contribution" : "expense"}</button></div>
        </form>
      </section>
    </div>
  );
}

function Groups() {
  const [groupState, setGroupState] = useState({ groups: [], error: "" });
  const [loading, setLoading] = useState(true);
  const [modalGroup, setModalGroup] = useState(null);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [action, setAction] = useState(null);
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite");
  const { activeMode, modes, changeActiveMode } = useProductMode();
  const currentUserId = getCurrentUserId();
  const [inviteState, setInviteState] = useState({
    loading: false,
    invitation: null,
    alreadyMember: false,
    error: ""
  });
  const groups = groupState.groups;

  useEffect(() => {
    let active = true;

    loadSharedGroups()
      .then((loadedGroups) => {
        if (active) setGroupState({ groups: loadedGroups, error: "" });
      })
      .catch((loadError) => {
        if (active) {
          setError(
            loadError.response?.data?.message ||
            loadError.message ||
            "Unable to load groups."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!inviteToken || activeMode === "personal" || !modes.includes("personal")) return;
    try {
      changeActiveMode("personal");
    } catch (modeError) {
      setError(modeError.message || "Unable to switch to Personal mode.");
    }
  }, [activeMode, changeActiveMode, inviteToken, modes]);

  useEffect(() => {
    let active = true;

    if (!inviteToken) {
      setInviteState({
        loading: false,
        invitation: null,
        alreadyMember: false,
        error: ""
      });
      return () => {
        active = false;
      };
    }

    setInviteState({
      loading: true,
      invitation: null,
      alreadyMember: false,
      error: ""
    });
    getGroupInvite(inviteToken)
      .then((result) => {
        if (!active) return;
        setInviteState({
          loading: false,
          invitation: result.invitation,
          alreadyMember: result.alreadyMember,
          error: ""
        });
      })
      .catch((inviteError) => {
        if (!active) return;
        setInviteState({
          loading: false,
          invitation: null,
          alreadyMember: false,
          error:
            inviteError.response?.data?.message ||
            inviteError.message ||
            "Unable to load this group invitation."
        });
      });

    return () => {
      active = false;
    };
  }, [inviteToken]);

  const replaceGroup = (updatedGroup) => {
    setGroupState((previous) => ({
      groups: previous.groups.map((group) =>
        group.recordId === updatedGroup.recordId ? updatedGroup : group
      ),
      error: ""
    }));
  };

  const saveGroup = async (group) => {
    try {
      const savedGroup = modalGroup
        ? await updateSharedGroup(group)
        : await createSharedGroup(group);
      setGroupState((previous) => ({
        groups: modalGroup
          ? previous.groups.map((item) =>
              item.recordId === savedGroup.recordId ? savedGroup : item
            )
          : [savedGroup, ...previous.groups],
        error: ""
      }));
      setError("");
      setShowGroupForm(false);
      setModalGroup(null);
    } catch (writeError) {
      setError(
        writeError.response?.data?.message ||
        writeError.message ||
        "Unable to save this group."
      );
    }
  };

  const saveAction = async (group, actionData) => {
    try {
      const updatedGroup = await addSharedGroupActivity(
        group.recordId,
        actionData.kind,
        actionData.record
      );
      replaceGroup(updatedGroup);
      setError("");
      setAction(null);
    } catch (saveError) {
      setError(
        saveError.response?.data?.message ||
        saveError.message ||
        "Unable to save this group activity."
      );
    }
  };

  const settleDebt = async (group, debt) => {
    const from = group.members.find((member) => member.id === debt.fromId);
    const to = group.members.find((member) => member.id === debt.toId);
    if (!window.confirm(`Record ${from?.name} settling ${formatMoney(debt.amount)} with ${to?.name}? No money is transferred by Finora.`)) return;
    const settlement = {
      id: crypto.randomUUID(),
      fromId: debt.fromId,
      toId: debt.toId,
      amount: debt.amount,
      date: new Date().toISOString().slice(0, 10),
      settled: true
    };
    try {
      const updatedGroup = await addSharedGroupActivity(
        group.recordId,
        "settlement",
        settlement
      );
      replaceGroup(updatedGroup);
      setError("");
    } catch (saveError) {
      setError(
        saveError.response?.data?.message ||
        saveError.message ||
        "Unable to save this settlement."
      );
    }
  };

  const copyInvite = async (group) => {
    if (["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)) {
      setError("Open the deployed Finora app to create an invite your friends can open.");
      return;
    }

    try {
      const token = await createGroupInvite(group.recordId);
      const inviteUrl = new URL("/groups", window.location.origin);
      inviteUrl.searchParams.set("invite", token);
      replaceGroup({ ...group, inviteActive: true });
      await navigator.clipboard.writeText(inviteUrl.toString());
      setCopiedCode(group.id);
      setError("");
      window.setTimeout(() => setCopiedCode(""), 1800);
    } catch (copyError) {
      console.error("Unable to copy invite link:", copyError);
      setError(
        copyError.response?.data?.message ||
        "Could not create or copy the invite link. Please try again."
      );
    }
  };

  const revokeInvite = async (group) => {
    try {
      await revokeGroupInvite(group.recordId);
      replaceGroup({ ...group, inviteActive: false });
      setError("");
    } catch (revokeError) {
      setError(
        revokeError.response?.data?.message ||
        "Unable to revoke this invite."
      );
    }
  };

  const removeMember = async (group, member) => {
    if (!window.confirm(`Remove ${member.name}'s access to ${group.name}?`)) return;

    try {
      const updatedGroup = await removeSharedGroupMember(
        group.recordId,
        member.userId
      );
      replaceGroup(updatedGroup);
      setError("");
    } catch (removeError) {
      setError(
        removeError.response?.data?.message ||
        "Unable to remove this member."
      );
    }
  };

  const acceptInvite = async () => {
    if (!inviteToken) return;

    setInviteState((previous) => ({
      ...previous,
      loading: true,
      error: ""
    }));

    try {
      await acceptGroupInvite(inviteToken);
      const loadedGroups = await loadSharedGroups();
      setGroupState({ groups: loadedGroups, error: "" });
      if (activeMode === "personal") {
        setInviteState({
          loading: false,
          invitation: null,
          alreadyMember: false,
          error: ""
        });
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("invite");
        setSearchParams(nextParams, { replace: true });
      } else {
        setInviteState((previous) => ({
          ...previous,
          loading: false,
          alreadyMember: true,
          error: ""
        }));
      }
    } catch (acceptError) {
      setInviteState((previous) => ({
        ...previous,
        loading: false,
        error:
          acceptError.response?.data?.message ||
          acceptError.message ||
          "Unable to join this group."
      }));
    }
  };

  return (
    <div className="product-page">
      <header className="product-page-heading">
        <div><span className="product-eyebrow">PLAN TOGETHER</span><h1>Groups</h1><p>Share a trip target, track contributions, and keep expense splits clear.</p></div>
        <button type="button" className="button-primary" onClick={() => {
          setModalGroup(null);
          setShowGroupForm(true);
        }} disabled={loading}><Plus size={17} /> New group</button>
      </header>

      <div className="product-notice"><Users size={17} /><span>Signed-in users can join with an invite link. Members can add contributions, expenses, and settlements; only the owner can change group settings, invite members, or remove access.</span></div>
      {error && <div className="product-error" role="alert">{error}</div>}

      {inviteToken && (
        <section className="product-panel product-empty group-invite-panel" aria-live="polite">
          {inviteState.loading ? (
            <p>Checking invitation…</p>
          ) : inviteState.error ? (
            <>
              <h2>Invitation unavailable</h2>
              <p className="product-form-error" role="alert">{inviteState.error}</p>
            </>
          ) : inviteState.invitation ? (
            <>
              <h2>{inviteState.alreadyMember ? "You’re already in this group" : "Join this group?"}</h2>
              <p><strong>{inviteState.invitation.groupName}</strong> · invited by {inviteState.invitation.ownerName}</p>
              <p>{inviteState.invitation.memberCount} current group members</p>
              {inviteState.alreadyMember ? (
                activeMode === "personal" ? (
                  <button type="button" className="button-primary" onClick={() => {
                    const nextParams = new URLSearchParams(searchParams);
                    nextParams.delete("invite");
                    setSearchParams(nextParams, { replace: true });
                  }}>View groups</button>
                ) : (
                  <p>This group is available below. Enable Personal mode to access Groups from the app navigation.</p>
                )
              ) : (
                <button type="button" className="button-primary" onClick={acceptInvite}>Accept invite</button>
              )}
            </>
          ) : null}
        </section>
      )}

      {loading ? (
        <section className="product-panel product-empty"><p>Loading groups…</p></section>
      ) : groups.length === 0 ? (
        <section className="product-panel product-empty group-empty">
          <Users size={35} />
          <h2>Make a plan together</h2>
          <p>Start a trip fund, add members, and split shared expenses. Example: a weekend away with a shared target of ₹45,000.</p>
          <button type="button" className="button-primary" onClick={() => setShowGroupForm(true)}><Plus size={16} /> Create a group</button>
        </section>
      ) : (
        <div className="group-list">
          {groups.map((group) => {
            const totalContributed = (group.contributions || []).reduce((total, item) => total + Number(item.amount), 0);
            const totalExpenses = (group.expenses || []).reduce((total, item) => total + Number(item.amount), 0);
            const remainingTarget = Math.max(Number(group.target) - totalContributed, 0);
            const contributionProgress = group.target > 0 ? Math.min((totalContributed / group.target) * 100, 100) : 0;
            const debts = getOutstandingDebts(group);
            const member = (id) => group.members.find((item) => item.id === id)?.name || "Member";

            return (
              <article className="group-card" key={group.id}>
                <div className="group-card-header">
                  <div className="group-title-icon"><Users size={21} /></div>
                  <div className="group-title">
                    <h2>{group.name}</h2>
                    <p>{group.startDate ? formatDate(group.startDate) : "Dates not set"}{group.endDate ? ` – ${formatDate(group.endDate)}` : ""}</p>
                    {group.closed && <span className="product-status">Closed</span>}
                  </div>
                  {group.role === "owner" && (
                    <div className="product-row-actions">
                      <button type="button" className="icon-button" aria-label={`Edit ${group.name}`} onClick={() => {
                        setModalGroup(group);
                        setShowGroupForm(true);
                      }}>Edit</button>
                      {!group.closed && <button type="button" className="icon-button" title="Close group" onClick={async () => {
                        if (window.confirm(`Close ${group.name}? You can still view its activity.`)) {
                          try {
                            const updatedGroup = await updateSharedGroup({ ...group, closed: true });
                            replaceGroup(updatedGroup);
                          } catch (saveError) {
                            setError(
                              saveError.response?.data?.message ||
                              saveError.message ||
                              "Unable to close this group."
                            );
                          }
                        }
                      }}>Close</button>}
                    </div>
                  )}
                </div>

                <div className="group-metrics">
                  <div><span>Shared target</span><strong>{formatMoney(group.target)}</strong></div>
                  <div><span>Contributed</span><strong>{formatMoney(totalContributed)}</strong></div>
                  <div><span>Still needed</span><strong>{formatMoney(remainingTarget)}</strong></div>
                </div>
                <div className="goal-progress-track" role="progressbar" aria-label={`${group.name} target progress`} aria-valuenow={Math.round(contributionProgress)} aria-valuemin="0" aria-valuemax="100">
                  <span style={{ width: `${contributionProgress}%` }} />
                </div>

                <div className="group-members-heading">
                  <h3>Members <span>{group.members.length}</span></h3>
                  {group.role === "owner" && !group.closed && (
                    <div className="product-row-actions">
                      <button type="button" className="invite-button" onClick={() => copyInvite(group)}>
                        {copiedCode === group.id ? <Check size={15} /> : <Copy size={15} />}
                        {copiedCode === group.id ? "Copied" : "Copy invite link"}
                      </button>
                      {group.inviteActive && <button type="button" className="icon-button" onClick={() => revokeInvite(group)}>Revoke</button>}
                    </div>
                  )}
                </div>
                <div className="group-members">
                  {group.members.map((person) => {
                    const contribution = (group.contributions || [])
                      .filter((item) => item.memberId === person.id)
                      .reduce((total, item) => total + Number(item.amount), 0);
                    return <div className="group-member" key={person.id}>
                      <span className="group-avatar">{person.name.slice(0, 1).toUpperCase()}</span>
                      <span><strong>{person.name}</strong><small>{person.role === "owner" ? "Organizer" : person.userId ? "Joined account" : "Member"}</small></span>
                      <b>{formatMoney(contribution)}</b>
                      {group.role === "owner" && person.userId && person.role !== "owner" && (
                        <button type="button" className="icon-button danger-action" onClick={() => removeMember(group, person)}>Remove access</button>
                      )}
                    </div>;
                  })}
                </div>

                <div className="group-actions">
                  {!group.closed && <>
                    <button type="button" className="button-secondary" onClick={() => setAction({ group, type: "contribution" })}><Plus size={15} /> Add contribution</button>
                    <button type="button" className="button-secondary" onClick={() => setAction({ group, type: "expense" })}><Receipt size={15} /> Add expense</button>
                  </>}
                </div>

                <div className="group-detail-grid">
                  <section className="group-detail-section">
                    <div className="group-section-heading"><h3>Shared expenses</h3><span>{formatMoney(totalExpenses)}</span></div>
                    {(group.expenses || []).length === 0 ? <p className="group-muted">No shared purchases recorded yet.</p> : (group.expenses || []).map((expense) => (
                      <div className="group-expense-row" key={expense.id}>
                        <span className="group-expense-icon"><Receipt size={15} /></span>
                        <span><strong>{expense.title}</strong><small>{expense.category} · Paid by {member(expense.paidBy)} · {formatDate(expense.date)}</small></span>
                        <b>{formatMoney(expense.amount)}</b>
                      </div>
                    ))}
                  </section>

                  <section className="group-detail-section">
                    <div className="group-section-heading"><h3>Balances</h3><span>{debts.length ? `${debts.length} unsettled` : "Settled"}</span></div>
                    {debts.length === 0 ? <p className="group-muted">No one owes a balance right now.</p> : debts.map((debt, index) => (
                      <div className="group-debt-row" key={`${debt.fromId}-${debt.toId}-${index}`}>
                        <span><strong>{member(debt.fromId)}</strong><small>owes</small><strong>{member(debt.toId)}</strong></span>
                        <b>{formatMoney(debt.amount)}</b>
                        {!group.closed && (group.role === "owner" || group.members.some((item) => item.userId === currentUserId && [debt.fromId, debt.toId].includes(item.id))) && (
                          <button type="button" className="settle-button" onClick={() => settleDebt(group, debt)}>Settle</button>
                        )}
                      </div>
                    ))}
                  </section>
                </div>

                {(group.contributions || []).length > 0 && (
                  <details className="group-history">
                    <summary>Contribution history <span>{group.contributions.length}</span></summary>
                    {group.contributions.map((contribution) => (
                      <div className="group-expense-row" key={contribution.id}>
                        <ArrowDownLeft size={16} />
                        <span><strong>{member(contribution.memberId)}</strong><small>{formatDate(contribution.date)}</small></span>
                        <b>{formatMoney(contribution.amount)}</b>
                      </div>
                    ))}
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}

      {showGroupForm && <GroupForm group={modalGroup} onClose={() => {
        setShowGroupForm(false);
        setModalGroup(null);
      }} onSave={saveGroup} />}
      {action && <GroupActionForm group={action.group} type={action.type} currentUserId={currentUserId} onClose={() => setAction(null)} onSave={(actionData) => saveAction(action.group, actionData)} />}
    </div>
  );
}

export default Groups;
