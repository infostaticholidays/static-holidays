
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Payout = Record<string, any>;
type Booking = Record<string, any>;
type Property = Record<string, any>;
type HolidayPayment = Record<string, any>;

function money(value: number | string | null | undefined) {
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

function monthName(value: string) {
  const [year, month] = value.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}

function monthKey(value: string | null | undefined) {
  return value ? String(value).slice(0, 7) : "unscheduled";
}

function statusLabel(status: string) {
  switch (status) {
    case "paid":
      return "Paid";
    case "on_hold":
      return "On hold";
    case "cancelled":
      return "Cancelled";
    default:
      return "Scheduled";
  }
}

function statusColour(status: string) {
  switch (status) {
    case "paid":
      return { background: "#eaf5ef", color: "#176b50" };
    case "on_hold":
      return { background: "#fff5df", color: "#946200" };
    case "cancelled":
      return { background: "#fceeee", color: "#a12d2d" };
    default:
      return { background: "#edf2f7", color: "#40566d" };
  }
}

export default function HostPayments() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [payments, setPayments] = useState<HolidayPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedMonth, setExpandedMonth] = useState("");
  const [downloading, setDownloading] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadPayments() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) throw new Error("Please log in to view your payments.");

        // RLS should restrict this query to the logged-in host's records.
        const { data: payoutData, error: payoutError } = await supabase
          .from("host_payouts")
          .select("*")
          .eq("host_id", user.id)
          .order("scheduled_for", { ascending: false });

        if (payoutError) throw payoutError;

        const loadedPayouts = payoutData || [];
        const bookingIds = [
          ...new Set(loadedPayouts.map((p) => p.booking_id).filter(Boolean)),
        ];

        let loadedBookings: Booking[] = [];
        let loadedProperties: Property[] = [];
        let loadedPayments: HolidayPayment[] = [];

        if (bookingIds.length > 0) {
          const { data, error } = await supabase
            .from("bookings")
            .select("*")
            .in("id", bookingIds);

          if (error) throw error;
          loadedBookings = data || [];

          const propertyIds = [
            ...new Set(
              loadedBookings.map((b) => b.property_id).filter(Boolean)
            ),
          ];

          if (propertyIds.length > 0) {
            const { data: propertyData, error: propertyError } =
              await supabase
                .from("properties")
                .select("*")
                .in("id", propertyIds);

            if (propertyError) throw propertyError;
            loadedProperties = propertyData || [];
          }

          const { data: paymentData, error: paymentError } = await supabase
            .from("booking_payments")
            .select("*")
            .in("booking_id", bookingIds)
            .order("created_at", { ascending: true });

          if (paymentError) {
            console.warn("Could not load individual holiday payments:", paymentError);
          } else {
            loadedPayments = paymentData || [];
          }
        }

        if (!cancelled) {
          setPayouts(loadedPayouts);
          setBookings(loadedBookings);
          setProperties(loadedProperties);
          setPayments(loadedPayments);
        }
      } catch (err: any) {
        console.error("Host payments loading error:", err);

        if (!cancelled) {
          setError(err?.message || "Unable to load your payments.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPayments();

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const bookingMap = useMemo(() => {
    const map = new Map<string, Booking>();
    bookings.forEach((booking) => map.set(booking.id, booking));
    return map;
  }, [bookings]);

  const propertyMap = useMemo(() => {
    const map = new Map<string, Property>();
    properties.forEach((property) => map.set(property.id, property));
    return map;
  }, [properties]);

  const paymentsByBooking = useMemo(() => {
    const map = new Map<string, HolidayPayment[]>();

    payments.forEach((payment) => {
      if (!map.has(payment.booking_id)) {
        map.set(payment.booking_id, []);
      }
      map.get(payment.booking_id)!.push(payment);
    });

    return map;
  }, [payments]);

  const monthlyPayouts = useMemo(() => {
    const map = new Map<string, Payout[]>();

    payouts.forEach((payout) => {
      const key = monthKey(payout.scheduled_for);

      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(payout);
    });

    // Include the current month even when no payout is recorded.
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, "0")}`;

    if (!map.has(currentMonth)) map.set(currentMonth, []);

    return Array.from(map.entries()).sort((a, b) =>
      b[0].localeCompare(a[0])
    );
  }, [payouts]);

  const totalPaid = payouts
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.payout_amount || 0), 0);

  const totalOutstanding = payouts
    .filter((p) => p.status === "scheduled" || p.status === "on_hold")
    .reduce((sum, p) => sum + Number(p.payout_amount || 0), 0);

  async function downloadInvoice(path: string) {
    if (!path) return;

    setDownloading(path);

    try {
      const { data, error } = await supabase.storage
        .from("host-payout-documents")
        .createSignedUrl(path, 60);

      if (error) throw error;
      if (!data?.signedUrl) throw new Error("Could not create invoice link.");

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err: any) {
      alert(err?.message || "Unable to open this invoice.");
    } finally {
      setDownloading("");
    }
  }

  const card: React.CSSProperties = {
    background: "#ffffff",
    border: "1px solid #e4e9e6",
    borderRadius: "12px",
    padding: "20px",
  };

  const button: React.CSSProperties = {
    border: "1px solid #d6e2da",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#176b50",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 600,
  };

  return (
    <div
      style={{
        maxWidth: "1200px",
        margin: "0 auto",
        padding: "24px",
        color: "#1c2922",
        background: "#f5f7f6",
        minHeight: "100vh",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          flexWrap: "wrap",
          marginBottom: "24px",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "30px" }}>My Payments</h1>
          <p style={{ color: "#68756e", marginBottom: 0 }}>
            Your monthly holiday payments and payout history.
          </p>
        </div>

        <button
          type="button"
          style={button}
          onClick={() => setRefreshKey((key) => key + 1)}
        >
          ↻ Refresh
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: "15px",
            background: "#fceeee",
            color: "#a12d2d",
            borderRadius: "9px",
            marginBottom: "20px",
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div style={card}>
          <p style={{ color: "#68756e", marginTop: 0 }}>Total paid to you</p>
          <h2 style={{ color: "#176b50", fontSize: "28px", marginBottom: 0 }}>
            {money(totalPaid)}
          </h2>
          <p style={{ color: "#68756e", fontSize: "13px", marginBottom: 0 }}>
            Confirmed payouts marked as paid.
          </p>
        </div>

        <div style={card}>
          <p style={{ color: "#68756e", marginTop: 0 }}>
            Outstanding / upcoming
          </p>
          <h2 style={{ fontSize: "28px", marginBottom: 0 }}>
            {money(totalOutstanding)}
          </h2>
          <p style={{ color: "#68756e", fontSize: "13px", marginBottom: 0 }}>
            Scheduled or on-hold payouts not yet marked as paid.
          </p>
        </div>
      </div>

      <div style={card}>
        <h2 style={{ marginTop: 0 }}>Monthly payment history</h2>
        <p style={{ color: "#68756e" }}>
          Select a month to see the holidays and payment breakdown included in
          that payout. A payment is only shown as paid after Static Holidays
          has recorded the bank transfer.
        </p>

        {loading ? (
          <p>Loading your payment history...</p>
        ) : monthlyPayouts.length === 0 ? (
          <p>No monthly payment records are available yet.</p>
        ) : (
          monthlyPayouts.map(([month, monthRows]) => {
            const isExpanded = expandedMonth === month;
            const paid = monthRows
              .filter((p) => p.status === "paid")
              .reduce((sum, p) => sum + Number(p.payout_amount || 0), 0);
            const outstanding = monthRows
              .filter(
                (p) => p.status === "scheduled" || p.status === "on_hold"
              )
              .reduce((sum, p) => sum + Number(p.payout_amount || 0), 0);
            const total = monthRows.reduce(
              (sum, p) => sum + Number(p.payout_amount || 0),
              0
            );

            return (
              <div
                key={month}
                style={{
                  border: "1px solid #e4e9e6",
                  borderRadius: "10px",
                  marginTop: "14px",
                  overflow: "hidden",
                  background: "#ffffff",
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedMonth(isExpanded ? "" : month)
                  }
                  style={{
                    width: "100%",
                    border: 0,
                    background: isExpanded ? "#f3f8f5" : "#ffffff",
                    padding: "18px",
                    cursor: "pointer",
                    textAlign: "left",
                    color: "#1c2922",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "16px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: "17px" }}>
                        {month === "unscheduled"
                          ? "Date to be confirmed"
                          : monthName(month)}
                      </strong>
                      <div
                        style={{
                          color: "#68756e",
                          fontSize: "13px",
                          marginTop: "5px",
                        }}
                      >
                        {monthRows.length
                          ? `${monthRows.length} holiday payout${
                              monthRows.length === 1 ? "" : "s"
                            }`
                          : "No payment made"}
                      </div>
                    </div>

                    <div style={{ textAlign: "right" }}>
                      <strong style={{ fontSize: "18px" }}>
                        {money(total)}
                      </strong>
                      <div style={{ color: "#68756e", fontSize: "12px" }}>
                        {monthRows.length
                          ? paid > 0 && outstanding > 0
                            ? `${money(paid)} paid · ${money(outstanding)} outstanding`
                            : paid > 0
                              ? "Paid"
                              : outstanding > 0
                                ? "Awaiting payment"
                                : "No payable amount"
                          : "£0.00"}
                      </div>
                    </div>

                    <span aria-hidden="true">{isExpanded ? "−" : "+"}</span>
                  </div>
                </button>

                {isExpanded && (
                  <div style={{ padding: "18px", borderTop: "1px solid #e4e9e6" }}>
                    {monthRows.length === 0 ? (
                      <p style={{ color: "#68756e", margin: 0 }}>
                        No payment has been recorded for this month.
                      </p>
                    ) : (
                      monthRows.map((payout) => {
                        const booking = bookingMap.get(payout.booking_id);
                        const property = booking
                          ? propertyMap.get(booking.property_id)
                          : undefined;
                        const holidayPayments =
                          paymentsByBooking.get(payout.booking_id) || [];
                        const badge = statusColour(payout.status);

                        const propertyName =
                          property?.title ||
                          property?.name ||
                          "Holiday property";

                        return (
                          <div
                            key={payout.id}
                            style={{
                              border: "1px solid #e4e9e6",
                              borderRadius: "10px",
                              padding: "16px",
                              marginBottom: "14px",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: "12px",
                                flexWrap: "wrap",
                              }}
                            >
                              <div>
                                <h3 style={{ margin: "0 0 5px" }}>
                                  {propertyName}
                                </h3>
                                <span
                                  style={{
                                    display: "inline-block",
                                    padding: "5px 9px",
                                    borderRadius: "20px",
                                    background: badge.background,
                                    color: badge.color,
                                    fontSize: "12px",
                                    fontWeight: 700,
                                  }}
                                >
                                  {statusLabel(payout.status)}
                                </span>
                              </div>

                              <strong style={{ fontSize: "21px" }}>
                                {money(payout.payout_amount)}
                              </strong>
                            </div>

                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns:
                                  "repeat(auto-fit, minmax(170px, 1fr))",
                                gap: "14px",
                                marginTop: "18px",
                              }}
                            >
                              <div>
                                <strong>Payment due</strong>
                                <p>{date(payout.scheduled_for)}</p>
                              </div>
                              <div>
                                <strong>Paid date</strong>
                                <p>{date(payout.paid_at)}</p>
                              </div>
                              <div>
                                <strong>Holiday check-in</strong>
                                <p>{date(booking?.check_in)}</p>
                              </div>
                              <div>
                                <strong>Holiday check-out</strong>
                                <p>{date(booking?.check_out)}</p>
                              </div>
                              <div>
                                <strong>Commission rate</strong>
                                <p>
                                  {(Number(payout.commission_rate || 0) * 100)
                                    .toFixed(2)
                                    .replace(/\.00$/, "")}
                                  %
                                </p>
                              </div>
                              <div>
                                <strong>Bank transfer reference</strong>
                                <p>{payout.payment_reference || "—"}</p>
                              </div>
                            </div>

                            {booking && (
                              <div
                                style={{
                                  background: "#f5f7f6",
                                  borderRadius: "8px",
                                  padding: "13px",
                                  marginTop: "10px",
                                }}
                              >
                                <strong>Holiday details</strong>
                                <p style={{ marginBottom: "5px" }}>
                                  Booking reference: {booking.id}
                                </p>
                                <p style={{ marginBottom: 0 }}>
                                  Guest:{" "}
                                  {booking.guest_name ||
                                    booking.full_name ||
                                    booking.customer_name ||
                                    "See your booking details"}
                                </p>
                              </div>
                            )}

                            <div style={{ marginTop: "18px" }}>
                              <strong>Payment breakdown</strong>

                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  gap: "12px",
                                  padding: "9px 0",
                                  borderBottom: "1px solid #e4e9e6",
                                }}
                              >
                                <span>Successful holiday payments</span>
                                <strong>{money(payout.gross_amount)}</strong>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  gap: "12px",
                                  padding: "9px 0",
                                  borderBottom: "1px solid #e4e9e6",
                                }}
                              >
                                <span>
                                  Commission (
                                  {(Number(payout.commission_rate || 0) * 100)
                                    .toFixed(2)
                                    .replace(/\.00$/, "")}
                                  %)
                                </span>
                                <strong>
                                  −{money(payout.commission_amount)}
                                </strong>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  gap: "12px",
                                  padding: "12px 0",
                                  fontSize: "17px",
                                }}
                              >
                                <strong>Your payout</strong>
                                <strong style={{ color: "#176b50" }}>
                                  {money(payout.payout_amount)}
                                </strong>
                              </div>
                            </div>

                            <div style={{ marginTop: "14px" }}>
                              <strong>Individual holiday payments</strong>

                              {holidayPayments.length === 0 ? (
                                <p style={{ color: "#68756e" }}>
                                  Individual payment details are not available.
                                </p>
                              ) : (
                                holidayPayments.map((payment) => (
                                  <div
                                    key={payment.id}
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      gap: "12px",
                                      flexWrap: "wrap",
                                      padding: "9px 0",
                                      borderBottom: "1px solid #edf0ee",
                                    }}
                                  >
                                    <span>
                                      {String(payment.payment_type || "Holiday")
                                        .charAt(0)
                                        .toUpperCase() +
                                        String(
                                          payment.payment_type || "payment"
                                        ).slice(1)}
                                      {" · "}
                                      {date(payment.paid_at || payment.created_at)}
                                      {" · "}
                                      {payment.status || "Unknown"}
                                    </span>
                                    <strong>{money(payment.amount)}</strong>
                                  </div>
                                ))
                              )}
                            </div>

                            {payout.invoice_path && (
                              <div style={{ marginTop: "18px" }}>
                                <button
                                  type="button"
                                  style={button}
                                  disabled={downloading === payout.invoice_path}
                                  onClick={() =>
                                    downloadInvoice(payout.invoice_path)
                                  }
                                >
                                  {downloading === payout.invoice_path
                                    ? "Preparing invoice..."
                                    : "View / download holiday invoice"}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <p
        style={{
          color: "#68756e",
          fontSize: "13px",
          marginTop: "20px",
          lineHeight: 1.6,
        }}
      >
        Your payout is calculated from successful holiday payments, less your
        applicable host commission. The separate Static Holidays booking fee
        and payment processing costs are not included in your payout
        deductions. Payment dates and references are updated by the
        administration team after bank transfers are made.
      </p>
    </div>
  );
}
