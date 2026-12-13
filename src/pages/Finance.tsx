

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Row = Record<string, any>;

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = `${year}-${String(monthNumber).padStart(2, "0")}-01`;
  const next = new Date(year, monthNumber, 1);
  const end = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
  return { start, end };
}

function payoutDueDate(checkIn: string) {
  const [year, month] = String(checkIn).slice(0, 10).split("-").map(Number);
  const next = new Date(year, month, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
}

function money(value: unknown) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(Number(value || 0));
}

function date(value: string | null | undefined) {
  if (!value) return "—";
  const parsed = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function planCommission(planId: string | null | undefined) {
  const plan = String(planId || "").toLowerCase();
  if (plan.includes("elite")) return 0.03;
  if (plan.includes("super")) return 0.06;
  return 0.12;
}

function ownerName(profile: Row | undefined, id: string) {
  if (!profile) return `Owner (${id.slice(0, 8)}…)`;
  return (
    profile.full_name ||
    profile.name ||
    profile.display_name ||
    [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
    profile.email ||
    `Owner (${id.slice(0, 8)}…)`
  );
}

function statusText(status: string) {
  if (status === "paid") return "Paid";
  if (status === "on_hold") return "On hold";
  if (status === "cancelled") return "Cancelled";
  return "Scheduled";
}

function statusStyle(status: string): React.CSSProperties {
  if (status === "paid") return { background: "#eaf5ef", color: "#176b50" };
  if (status === "on_hold") return { background: "#fff5df", color: "#946200" };
  if (status === "cancelled") return { background: "#fceeee", color: "#a12d2d" };
  return { background: "#edf2f7", color: "#40566d" };
}

export default function Finance() {
  const [tab, setTab] = useState<"owners" | "income">("owners");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth());

  const [bookings, setBookings] = useState<Row[]>([]);
  const [properties, setProperties] = useState<Row[]>([]);
  const [profiles, setProfiles] = useState<Row[]>([]);
  const [subscriptions, setSubscriptions] = useState<Row[]>([]);
  const [payments, setPayments] = useState<Row[]>([]);
  const [payouts, setPayouts] = useState<Row[]>([]);
  const [bankDetails, setBankDetails] = useState<Row[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [dueDates, setDueDates] = useState<Record<string, string>>({});
  const [references, setReferences] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [expandedOwners, setExpandedOwners] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      setNotice("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please log in to access Finance.");

        const { data: adminProfile, error: adminError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (adminError) throw adminError;
        if (adminProfile?.role !== "admin") {
          throw new Error("You do not have permission to view Finance.");
        }

        const { start, end } = monthRange(selectedMonth);

        const { data: bookingRows, error: bookingError } = await supabase
          .from("bookings")
          .select("*")
          .gte("check_in", start)
          .lt("check_in", end)
          .order("check_in", { ascending: true });

        if (bookingError) throw bookingError;

        const loadedBookings = bookingRows || [];
        const bookingIds = loadedBookings.map((b) => b.id);
        const ownerIds = [
          ...new Set(loadedBookings.map((b) => b.owner_id).filter(Boolean)),
        ];
        const propertyIds = [
          ...new Set(loadedBookings.map((b) => b.property_id).filter(Boolean)),
        ];

        let loadedProperties: Row[] = [];
        let loadedProfiles: Row[] = [];
        let loadedSubscriptions: Row[] = [];
        let loadedPayments: Row[] = [];
        let loadedPayouts: Row[] = [];
        let loadedBankDetails: Row[] = [];

        if (propertyIds.length) {
          const { data, error } = await supabase
            .from("properties")
            .select("*")
            .in("id", propertyIds);
          if (error) throw error;
          loadedProperties = data || [];
        }

        if (ownerIds.length) {
          const [profileResult, subscriptionResult, bankResult] =
            await Promise.all([
              supabase.from("profiles").select("*").in("id", ownerIds),
              supabase
                .from("host_subscriptions")
                .select("*")
                .in("user_id", ownerIds)
                .in("status", ["active", "trialing"]),
              supabase
                .from("host_bank_details")
                .select("*")
                .in("host_id", ownerIds),
            ]);

          if (profileResult.error) throw profileResult.error;
          if (subscriptionResult.error) throw subscriptionResult.error;
          if (bankResult.error) throw bankResult.error;

          loadedProfiles = profileResult.data || [];
          loadedSubscriptions = subscriptionResult.data || [];
          loadedBankDetails = bankResult.data || [];
        }

        if (bookingIds.length) {
          const [paymentResult, payoutResult] = await Promise.all([
            supabase
              .from("booking_payments")
              .select("*")
              .in("booking_id", bookingIds)
              .eq("status", "paid")
              .order("paid_at", { ascending: true }),
            supabase
              .from("host_payouts")
              .select("*")
              .in("booking_id", bookingIds),
          ]);

          if (paymentResult.error) throw paymentResult.error;
          if (payoutResult.error) throw payoutResult.error;

          loadedPayments = paymentResult.data || [];
          loadedPayouts = payoutResult.data || [];
        }

        // Find each host's latest active/trialling membership.
        const subscriptionByOwner = new Map<string, Row>();
        loadedSubscriptions
          .slice()
          .sort((a, b) => {
            const aDate = new Date(
              a.started_at || a.current_period_start || a.created_at || 0
            ).getTime();
            const bDate = new Date(
              b.started_at || b.current_period_start || b.created_at || 0
            ).getTime();
            return aDate - bDate;
          })
          .forEach((subscription) => {
            subscriptionByOwner.set(subscription.user_id, subscription);
          });

        const paymentsByBooking = new Map<string, Row[]>();
        loadedPayments.forEach((payment) => {
          if (!paymentsByBooking.has(payment.booking_id)) {
            paymentsByBooking.set(payment.booking_id, []);
          }
          paymentsByBooking.get(payment.booking_id)!.push(payment);
        });

        const payoutByBooking = new Map<string, Row>();
        loadedPayouts.forEach((payout) => {
          payoutByBooking.set(payout.booking_id, payout);
        });

        // Create missing payout records and refresh unpaid calculations.
        // Paid and cancelled payout records are never changed here.
        for (const booking of loadedBookings) {
          const ownerId = booking.owner_id;
          if (!ownerId) continue;

          const holidayPayments = paymentsByBooking.get(booking.id) || [];
          const gross = holidayPayments.reduce(
            (sum, payment) => sum + Number(payment.amount || 0),
            0
          );

          // No successful holiday payment means there is nothing to pay out.
          if (gross <= 0) continue;

          const subscription = subscriptionByOwner.get(ownerId);
          const rate = planCommission(subscription?.plan_id);
          const commission = Math.round(gross * rate * 100) / 100;
          const payoutAmount = Math.round((gross - commission) * 100) / 100;
          const existing = payoutByBooking.get(booking.id);

          const payoutValues = {
            host_id: ownerId,
            booking_amount: gross,
            extras_amount: 0,
            gross_amount: gross,
            commission_rate: rate,
            commission_amount: commission,
            payout_amount: payoutAmount,
            currency: "GBP",
          };

          if (!existing) {
            const { data, error } = await supabase
              .from("host_payouts")
              .insert({
                booking_id: booking.id,
                ...payoutValues,
                scheduled_for: payoutDueDate(booking.check_in),
                status: "scheduled",
              })
              .select("*")
              .single();

            if (error) throw error;
            if (data) {
              loadedPayouts.push(data);
              payoutByBooking.set(booking.id, data);
            }
          } else if (
            existing.status !== "paid" &&
            existing.status !== "cancelled"
          ) {
            const { data, error } = await supabase
              .from("host_payouts")
              .update(payoutValues)
              .eq("id", existing.id)
              .neq("status", "paid")
              .select("*")
              .single();

            if (error) throw error;
            if (data) payoutByBooking.set(booking.id, data);
          }
        }

        if (!cancelled) {
          setBookings(loadedBookings);
          setProperties(loadedProperties);
          setProfiles(loadedProfiles);
          setSubscriptions(loadedSubscriptions);
          setPayments(loadedPayments);
          setPayouts(loadedPayouts);
          setBankDetails(loadedBankDetails);
        }
      } catch (err: any) {
        console.error("Finance loading error:", err);
        if (!cancelled) setError(err?.message || "Unable to load Finance.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, refreshKey]);

  const propertyMap = useMemo(
    () => new Map(properties.map((p) => [p.id, p])),
    [properties]
  );
  const profileMap = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles]
  );
  const bankMap = useMemo(
    () => new Map(bankDetails.map((b) => [b.host_id, b])),
    [bankDetails]
  );
  const subscriptionMap = useMemo(() => {
    const map = new Map<string, Row>();
    subscriptions
      .slice()
      .sort((a, b) => {
        const aDate = new Date(
          a.started_at || a.current_period_start || a.created_at || 0
        ).getTime();
        const bDate = new Date(
          b.started_at || b.current_period_start || b.created_at || 0
        ).getTime();
        return aDate - bDate;
      })
      .forEach((s) => map.set(s.user_id, s));
    return map;
  }, [subscriptions]);

  const paymentsByBooking = useMemo(() => {
    const map = new Map<string, Row[]>();
    payments.forEach((p) => {
      if (!map.has(p.booking_id)) map.set(p.booking_id, []);
      map.get(p.booking_id)!.push(p);
    });
    return map;
  }, [payments]);

  const payoutMap = useMemo(
    () => new Map(payouts.map((p) => [p.booking_id, p])),
    [payouts]
  );

  const ownerAccounts = useMemo(() => {
    const map = new Map<string, any>();

    bookings.forEach((booking) => {
      const ownerId = booking.owner_id;
      if (!ownerId) return;

      if (!map.has(ownerId)) {
        const subscription = subscriptionMap.get(ownerId);
        map.set(ownerId, {
          ownerId,
          name: ownerName(profileMap.get(ownerId), ownerId),
          plan: subscription?.plan_id || "host_free",
          rate: planCommission(subscription?.plan_id),
          bookings: [],
          gross: 0,
          commission: 0,
          payout: 0,
          paid: 0,
          outstanding: 0,
        });
      }

      const owner = map.get(ownerId);
      const successfulPayments = paymentsByBooking.get(booking.id) || [];
      const gross = successfulPayments.reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0
      );
      const payout = payoutMap.get(booking.id);
      const property = propertyMap.get(booking.property_id);

      owner.bookings.push({
        ...booking,
        propertyTitle:
          property?.title ||
          property?.name ||
          `Property (${booking.property_id || "unknown"})`,
        successfulPayments,
        gross,
        payout,
      });

      owner.gross += gross;
      if (payout) {
        owner.commission += Number(payout.commission_amount || 0);
        owner.payout += Number(payout.payout_amount || 0);
        if (payout.status === "paid") {
          owner.paid += Number(payout.payout_amount || 0);
        } else if (
          payout.status === "scheduled" ||
          payout.status === "on_hold"
        ) {
          owner.outstanding += Number(payout.payout_amount || 0);
        }
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [
    bookings,
    paymentsByBooking,
    payoutMap,
    propertyMap,
    profileMap,
    subscriptionMap,
  ]);

  const selectedMonthName = new Date(`${selectedMonth}-01T12:00:00`).toLocaleDateString(
    "en-GB",
    { month: "long", year: "numeric" }
  );

  const totalGross = ownerAccounts.reduce((sum, owner) => sum + owner.gross, 0);
  const totalCommission = ownerAccounts.reduce(
    (sum, owner) => sum + owner.commission,
    0
  );
  const totalPayouts = ownerAccounts.reduce(
    (sum, owner) => sum + owner.payout,
    0
  );
  const totalPaid = ownerAccounts.reduce((sum, owner) => sum + owner.paid, 0);
  const totalOutstanding = ownerAccounts.reduce(
    (sum, owner) => sum + owner.outstanding,
    0
  );

  async function updatePayout(
    payout: Row,
    values: Record<string, any>,
    successMessage: string
  ) {
    setSaving(payout.id);
    setError("");
    setNotice("");

    try {
      const { data, error } = await supabase
        .from("host_payouts")
        .update(values)
        .eq("id", payout.id)
        .select("*")
        .single();

      if (error) throw error;

      setPayouts((previous) =>
        previous.map((item) => (item.id === payout.id ? data : item))
      );
      setNotice(successMessage);
    } catch (err: any) {
      setError(err?.message || "Could not update this payout.");
    } finally {
      setSaving("");
    }
  }

  async function changeDueDate(payout: Row) {
    const dueDate = dueDates[payout.id] || payout.scheduled_for;
    if (!dueDate) {
      setError("Please select a payout due date.");
      return;
    }
    await updatePayout(
      payout,
      { scheduled_for: dueDate },
      "Payout due date updated."
    );
  }

  async function toggleHold(payout: Row) {
    const nextStatus = payout.status === "on_hold" ? "scheduled" : "on_hold";
    await updatePayout(
      payout,
      { status: nextStatus },
      nextStatus === "on_hold" ? "Payout placed on hold." : "Payout hold removed."
    );
  }

  async function markPaid(payout: Row) {
    if (payout.status === "paid") return;
    const reference = references[payout.id]?.trim();
    if (!reference) {
      setError("Enter the bank transfer reference before marking this payout as paid.");
      return;
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      setError(authError.message);
      return;
    }
    if (!user) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    await updatePayout(
      payout,
      {
        status: "paid",
        paid_at: new Date().toISOString(),
        payment_reference: reference,
        paid_by: user.id,
      },
      "Payout marked as paid."
    );
  }

  async function cancelPayout(payout: Row) {
    if (payout.status === "paid") {
      setError("A paid payout cannot be cancelled here.");
      return;
    }
    if (!window.confirm("Cancel this owner payout?")) return;
    await updatePayout(payout, { status: "cancelled" }, "Payout cancelled.");
  }

  async function saveNotes(payout: Row) {
    await updatePayout(
      payout,
      { admin_notes: notes[payout.id] ?? payout.admin_notes ?? "" },
      "Admin notes saved."
    );
  }

  async function uploadInvoice(payout: Row, file?: File) {
    if (!file) return;
    setSaving(payout.id);
    setError("");
    setNotice("");

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${payout.host_id}/${payout.booking_id}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("host-payout-documents")
        .upload(path, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data, error } = await supabase
        .from("host_payouts")
        .update({ invoice_path: path })
        .eq("id", payout.id)
        .select("*")
        .single();

      if (error) throw error;

      setPayouts((previous) =>
        previous.map((item) => (item.id === payout.id ? data : item))
      );
      setNotice("Invoice uploaded successfully.");
    } catch (err: any) {
      setError(err?.message || "Invoice upload failed.");
    } finally {
      setSaving("");
    }
  }

  async function viewInvoice(path: string) {
    try {
      const { data, error } = await supabase.storage
        .from("host-payout-documents")
        .createSignedUrl(path, 60);
      if (error) throw error;
      if (!data?.signedUrl) throw new Error("Could not create invoice link.");
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err: any) {
      setError(err?.message || "Could not open the invoice.");
    }
  }

  const card: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 20,
  };

  const button = (primary = false): React.CSSProperties => ({
    padding: "9px 13px",
    borderRadius: 7,
    border: "1px solid #d1d5db",
    background: primary ? "#176b50" : "#fff",
    color: primary ? "#fff" : "#26352d",
    cursor: "pointer",
    fontWeight: 600,
  });

  return (
    <div style={{ maxWidth: 1450, margin: "0 auto", padding: 24, color: "#1f2937" }}>
      <h1 style={{ fontSize: 30, marginBottom: 6 }}>Finance & Monthly Accounts</h1>
      <p style={{ color: "#6b7280" }}>
        Manage business income, owner commission and monthly payouts.
      </p>

      <div style={{ ...card, marginTop: 22, marginBottom: 20 }}>
        <label htmlFor="finance-month" style={{ display: "block", fontWeight: 600, marginBottom: 8 }}>
          Select holiday check-in month
        </label>
        <input
          id="finance-month"
          type="month"
          value={selectedMonth}
          onChange={(event) => setSelectedMonth(event.target.value)}
          style={{ padding: 10, border: "1px solid #d1d5db", borderRadius: 7 }}
        />
        <p style={{ color: "#6b7280", marginBottom: 0 }}>
          Showing bookings checking in during <strong>{selectedMonthName}</strong>.
          Their default payout date is the first day of the following month.
        </p>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
        <button style={button(tab === "income")} onClick={() => setTab("income")}>
          Business Income
        </button>
        <button style={button(tab === "owners")} onClick={() => setTab("owners")}>
          Owner Accounts & Payouts
        </button>
        <button
          style={{ ...button(), marginLeft: "auto" }}
          onClick={() => setRefreshKey((key) => key + 1)}
        >
          ↻ Refresh
        </button>
      </div>

      {error && (
        <div style={{ padding: 14, marginBottom: 16, borderRadius: 8, background: "#fceeee", color: "#a12d2d" }}>
          {error}
        </div>
      )}
      {notice && (
        <div style={{ padding: 14, marginBottom: 16, borderRadius: 8, background: "#eaf5ef", color: "#176b50" }}>
          {notice}
        </div>
      )}

      {loading ? (
        <div style={card}>Loading finance records...</div>
      ) : tab === "income" ? (
        <div style={card}>
          <h2 style={{ marginTop: 0 }}>Static Holidays Business Income</h2>
          <p>
            This tab is not yet connected to a complete business-income ledger.
            Owner commission below is calculated from successful holiday payments.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
            <div style={card}>
              <span>Booking commission</span>
              <h2>{money(totalCommission)}</h2>
            </div>
            <div style={card}>
              <span>Successful holiday payments</span>
              <h2>{money(totalGross)}</h2>
            </div>
            <div style={card}>
              <span>Owner payouts</span>
              <h2>{money(totalPayouts)}</h2>
            </div>
          </div>
          <p style={{ color: "#6b7280" }}>
            The separate £10 platform fee, subscriptions, refunds and Stripe processing expenses
            are not included in these figures. A complete business income report needs those
            separate accounting records.
          </p>
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14, marginBottom: 20 }}>
            {[
              ["Bookings", bookings.length.toString()],
              ["Successful holiday payments", money(totalGross)],
              ["Commission earned", money(totalCommission)],
              ["Owner payouts", money(totalPayouts)],
              ["Already paid", money(totalPaid)],
              ["Outstanding", money(totalOutstanding)],
            ].map(([label, value]) => (
              <div key={label} style={card}>
                <div style={{ color: "#6b7280" }}>{label}</div>
                <h2 style={{ marginBottom: 0 }}>{value}</h2>
              </div>
            ))}
          </div>

          <div style={card}>
            <h2 style={{ marginTop: 0 }}>Owner Accounts & Payouts</h2>
            <p style={{ color: "#6b7280" }}>
              Payouts are calculated from successful holiday payments only. Extras are already
              included in those payment amounts and are not added again. The separate £10
              platform fee is excluded.
            </p>

            <div style={{ padding: 13, background: "#f3f8f5", borderRadius: 8, marginBottom: 18 }}>
              **Commission rates:** Host Free 12% · Super Host 6% · Elite Host 3%.
              The latest active or trialling membership is applied to the owner's bookings.
            </div>

            {ownerAccounts.length === 0 ? (
              <p>No bookings with check-in dates in {selectedMonthName}.</p>
            ) : (
              ownerAccounts.map((owner) => {
                const bank = bankMap.get(owner.ownerId);
                const expanded = expandedOwners.includes(owner.ownerId);

                return (
                  <section key={owner.ownerId} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 18, marginTop: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                      <div>
                        <h3 style={{ margin: "0 0 5px" }}>{owner.name}</h3>
                        <div style={{ color: "#6b7280", fontSize: 13 }}>
                          Plan: {String(owner.plan).replace(/_/g, " ")} · Commission: {(owner.rate * 100).toFixed(0)}%
                          {" · "}{owner.bookings.length} booking(s)
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <strong style={{ fontSize: 20 }}>{money(owner.payout)}</strong>
                        <div style={{ color: "#6b7280", fontSize: 13 }}>
                          {money(owner.paid)} paid · {money(owner.outstanding)} outstanding
                        </div>
                      </div>
                    </div>

                    {bank ? (
                      <div style={{ background: "#f9fafb", borderRadius: 8, padding: 12, marginTop: 14 }}>
                        <strong>Bank details</strong>
                        <p style={{ margin: "6px 0 0" }}>
                          {bank.account_holder_name} · {bank.bank_name || "Bank not specified"}
                        </p>
                        <p style={{ margin: "4px 0 0" }}>
                          Sort code: {bank.sort_code} · Account: {bank.account_number}
                        </p>
                      </div>
                    ) : (
                      <p style={{ color: "#a12d2d", marginTop: 12 }}>No bank details recorded for this owner.</p>
                    )}

                    <button
                      type="button"
                      style={{ ...button(), marginTop: 14 }}
                      onClick={() =>
                        setExpandedOwners((previous) =>
                          expanded
                            ? previous.filter((id) => id !== owner.ownerId)
                            : [...previous, owner.ownerId]
                        )
                      }
                    >
                      {expanded ? "Hide bookings" : "View bookings and manage payouts"}
                    </button>

                    {expanded && owner.bookings.map((booking: Row) => {
                      const payout = booking.payout;
                      const paymentsForBooking = booking.successfulPayments;

                      return (
                        <div key={booking.id} style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 9, padding: 16, marginTop: 14 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                            <div>
                              <h4 style={{ margin: "0 0 5px" }}>{booking.propertyTitle}</h4>
                              <div style={{ color: "#6b7280", fontSize: 13 }}>
                                Booking {booking.id}
                              </div>
                            </div>
                            {payout ? (
                              <span style={{ ...statusStyle(payout.status), padding: "5px 10px", borderRadius: 20, fontWeight: 700, fontSize: 12, height: "fit-content" }}>
                                {statusText(payout.status)}
                              </span>
                            ) : (
                              <span style={{ color: "#946200" }}>No successful payment / payout record</span>
                            )}
                          </div>

                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginTop: 14 }}>
                            <div><strong>Check-in</strong><p>{date(booking.check_in)}</p></div>
                            <div><strong>Check-out</strong><p>{date(booking.check_out)}</p></div>
                            <div><strong>Successful payments</strong><p>{money(booking.gross)}</p></div>
                            <div><strong>Booking status</strong><p>{booking.booking_status || booking.status || "—"}</p></div>
                            <div><strong>Guest</strong><p>{booking.guest_name || booking.full_name || booking.customer_name || "—"}</p></div>
                          </div>

                          <div style={{ marginTop: 10 }}>
                            <strong>Successful holiday payments</strong>
                            {paymentsForBooking.length === 0 ? (
                              <p>No successful holiday payments recorded.</p>
                            ) : paymentsForBooking.map((payment: Row) => (
                              <div key={payment.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #e5e7eb" }}>
                                <span>
                                  {payment.payment_type || "Holiday payment"} · {date(payment.paid_at || payment.created_at)}
                                </span>
                                <strong>{money(payment.amount)}</strong>
                              </div>
                            ))}
                          </div>

                          {payout && (
                            <>
                              <div style={{ background: "#fff", borderRadius: 8, padding: 13, marginTop: 14 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0" }}>
                                  <span>Successful holiday payments</span><strong>{money(payout.gross_amount)}</strong>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0" }}>
                                  <span>Commission ({(Number(payout.commission_rate) * 100).toFixed(0)}%)</span>
                                  <strong>−{money(payout.commission_amount)}</strong>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderTop: "1px solid #e5e7eb", fontSize: 17 }}>
                                  <strong>Owner payout</strong><strong>{money(payout.payout_amount)}</strong>
                                </div>
                              </div>

                              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, marginTop: 16 }}>
                                <label>
                                  <strong>Payment due date</strong>
                                  <input
                                    type="date"
                                    value={dueDates[payout.id] ?? payout.scheduled_for ?? ""}
                                    onChange={(event) => setDueDates((previous) => ({ ...previous, [payout.id]: event.target.value }))}
                                    disabled={payout.status === "paid"}
                                    style={{ display: "block", width: "100%", padding: 9, marginTop: 5, boxSizing: "border-box" }}
                                  />
                                  <button style={{ ...button(), marginTop: 7 }} disabled={saving === payout.id || payout.status === "paid"} onClick={() => changeDueDate(payout)}>
                                    Save due date
                                  </button>
                                </label>

                                <label>
                                  <strong>Bank transfer reference</strong>
                                  <input
                                    value={references[payout.id] ?? payout.payment_reference ?? ""}
                                    onChange={(event) => setReferences((previous) => ({ ...previous, [payout.id]: event.target.value }))}
                                    placeholder="Enter transfer reference"
                                    disabled={payout.status === "paid"}
                                    style={{ display: "block", width: "100%", padding: 9, marginTop: 5, boxSizing: "border-box" }}
                                  />
                                  <button style={{ ...button(true), marginTop: 7 }} disabled={saving === payout.id || payout.status === "paid"} onClick={() => markPaid(payout)}>
                                    Mark as paid
                                  </button>
                                </label>
                              </div>

                              <div style={{ marginTop: 14 }}>
                                <strong>Admin notes</strong>
                                <textarea
                                  value={notes[payout.id] ?? payout.admin_notes ?? ""}
                                  onChange={(event) => setNotes((previous) => ({ ...previous, [payout.id]: event.target.value }))}
                                  rows={2}
                                  style={{ display: "block", width: "100%", boxSizing: "border-box", padding: 9, marginTop: 5 }}
                                />
                                <button style={{ ...button(), marginTop: 7 }} disabled={saving === payout.id} onClick={() => saveNotes(payout)}>
                                  Save notes
                                </button>
                              </div>

                              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                                <button
                                  style={button()}
                                  disabled={saving === payout.id || payout.status === "paid" || payout.status === "cancelled"}
                                  onClick={() => toggleHold(payout)}
                                >
                                  {payout.status === "on_hold" ? "Remove hold" : "Place on hold"}
                                </button>
                                <button
                                  style={button()}
                                  disabled={saving === payout.id || payout.status === "paid" || payout.status === "cancelled"}
                                  onClick={() => cancelPayout(payout)}
                                >
                                  Cancel payout
                                </button>
                                <label style={{ ...button(), display: "inline-flex", alignItems: "center", gap: 7 }}>
                                  Upload invoice
                                  <input
                                    type="file"
                                    accept=".pdf,.png,.jpg,.jpeg"
                                    disabled={saving === payout.id}
                                    onChange={(event) => {
                                      const file = event.target.files?.[0];
                                      if (file) uploadInvoice(payout, file);
                                      event.currentTarget.value = "";
                                    }}
                                    style={{ maxWidth: 150 }}
                                  />
                                </label>
                                {payout.invoice_path && (
                                  <button style={button()} onClick={() => viewInvoice(payout.invoice_path)}>
                                    View uploaded invoice
                                  </button>
                                )}
                              </div>

                              <p style={{ color: "#6b7280", fontSize: 13, marginBottom: 0 }}>
                                Due: {date(payout.scheduled_for)} · Paid: {date(payout.paid_at)} · Reference: {payout.payment_reference || "—"}
                              </p>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </section>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
