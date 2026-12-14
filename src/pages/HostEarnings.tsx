
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Payout = Record<string, any>;
type Booking = Record<string, any>;
type Property = Record<string, any>;

function money(value: number | string | null | undefined) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(Number(value || 0));
}

function formatDate(value: string | null | undefined) {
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

function statusLabel(status: string) {
  switch (status) {
    case "paid":
      return "Paid";
    case "on_hold":
      return "On hold";
    case "cancelled":
      return "Cancelled";
    default:
      return "Upcoming";
  }
}

function statusStyle(status: string) {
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

export default function HostEarnings() {
  const navigate = useNavigate();

  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadEarnings() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          navigate("/login");
          return;
        }

        const { data: payoutData, error: payoutError } = await supabase
          .from("host_payouts")
          .select("*")
          .eq("host_id", user.id)
          .order("scheduled_for", { ascending: false });

        if (payoutError) throw payoutError;

        const loadedPayouts = payoutData || [];
        const bookingIds = [
          ...new Set(
            loadedPayouts.map((payout) => payout.booking_id).filter(Boolean)
          ),
        ];

        let loadedBookings: Booking[] = [];
        let loadedProperties: Property[] = [];

        if (bookingIds.length > 0) {
          const { data: bookingData, error: bookingError } = await supabase
            .from("bookings")
            .select("*")
            .in("id", bookingIds);

          if (bookingError) throw bookingError;

          loadedBookings = bookingData || [];

          const propertyIds = [
            ...new Set(
              loadedBookings.map((booking) => booking.property_id).filter(Boolean)
            ),
          ];

          if (propertyIds.length > 0) {
            const { data: propertyData, error: propertyError } = await supabase
              .from("properties")
              .select("*")
              .in("id", propertyIds);

            if (propertyError) throw propertyError;

            loadedProperties = propertyData || [];
          }
        }

        if (!cancelled) {
          setPayouts(loadedPayouts);
          setBookings(loadedBookings);
          setProperties(loadedProperties);
        }
      } catch (err: any) {
        console.error("Host earnings loading error:", err);

        if (!cancelled) {
          setError(err?.message || "Unable to load your earnings.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadEarnings();

    return () => {
      cancelled = true;
    };
  }, [navigate, refreshKey]);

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

  // Cancelled payouts are excluded from all earnings totals.
  const activePayouts = payouts.filter(
    (payout) => payout.status !== "cancelled"
  );

  const totalEarnings = activePayouts.reduce(
    (sum, payout) => sum + Number(payout.payout_amount || 0),
    0
  );

  const totalCommission = activePayouts.reduce(
    (sum, payout) => sum + Number(payout.commission_amount || 0),
    0
  );

  const totalPaid = payouts
    .filter((payout) => payout.status === "paid")
    .reduce(
      (sum, payout) => sum + Number(payout.payout_amount || 0),
      0
    );

  const totalUpcoming = payouts
    .filter((payout) => payout.status === "scheduled")
    .reduce(
      (sum, payout) => sum + Number(payout.payout_amount || 0),
      0
    );

  const totalOnHold = payouts
    .filter((payout) => payout.status === "on_hold")
    .reduce(
      (sum, payout) => sum + Number(payout.payout_amount || 0),
      0
    );

  const upcomingPayouts = payouts
    .filter(
      (payout) =>
        payout.status === "scheduled" || payout.status === "on_hold"
    )
    .sort((a, b) =>
      String(a.scheduled_for || "9999-12-31").localeCompare(
        String(b.scheduled_for || "9999-12-31")
      )
    );

  const recentPayouts = [...payouts]
    .sort((a, b) =>
      String(b.paid_at || b.created_at || "").localeCompare(
        String(a.paid_at || a.created_at || "")
      )
    )
    .slice(0, 8);

  const cardStyle: CSSProperties = {
    background: "#ffffff",
    border: "1px solid #e4e9e6",
    borderRadius: "12px",
    padding: "20px",
  };

  const buttonStyle: CSSProperties = {
    border: "1px solid #d6e2da",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#176b50",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 600,
    textDecoration: "none",
    display: "inline-block",
  };

  function propertyName(payout: Payout) {
    const booking = bookingMap.get(payout.booking_id);
    const property = booking
      ? propertyMap.get(booking.property_id)
      : undefined;

    return property?.title || property?.name || "Holiday property";
  }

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
          <h1 style={{ margin: 0, fontSize: "30px" }}>My Earnings</h1>
          <p style={{ color: "#68756e", marginBottom: 0 }}>
            An overview of your holiday earnings and upcoming payouts.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            style={buttonStyle}
            onClick={() => setRefreshKey((key) => key + 1)}
          >
            ↻ Refresh
          </button>

          <Link to="/host-payments" style={buttonStyle}>
            View payment history
          </Link>
        </div>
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

      {loading ? (
        <div style={cardStyle}>
          <p>Loading your earnings...</p>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "16px",
              marginBottom: "24px",
            }}
          >
            <div style={cardStyle}>
              <p style={{ color: "#68756e", marginTop: 0 }}>
                Total earnings after commission
              </p>
              <h2
                style={{
                  color: "#176b50",
                  fontSize: "28px",
                  marginBottom: 0,
                }}
              >
                {money(totalEarnings)}
              </h2>
              <p style={{ color: "#68756e", fontSize: "13px" }}>
                All non-cancelled payout records.
              </p>
            </div>

            <div style={cardStyle}>
              <p style={{ color: "#68756e", marginTop: 0 }}>
                Already paid to you
              </p>
              <h2
                style={{
                  color: "#176b50",
                  fontSize: "28px",
                  marginBottom: 0,
                }}
              >
                {money(totalPaid)}
              </h2>
              <p style={{ color: "#68756e", fontSize: "13px" }}>
                Transfers recorded as paid by Static Holidays.
              </p>
            </div>

            <div style={cardStyle}>
              <p style={{ color: "#68756e", marginTop: 0 }}>
                Upcoming payouts
              </p>
              <h2 style={{ fontSize: "28px", marginBottom: 0 }}>
                {money(totalUpcoming)}
              </h2>
              <p style={{ color: "#68756e", fontSize: "13px" }}>
                Scheduled and not yet paid.
              </p>
            </div>

            <div style={cardStyle}>
              <p style={{ color: "#68756e", marginTop: 0 }}>
                Payouts on hold
              </p>
              <h2
                style={{
                  color: totalOnHold > 0 ? "#946200" : "#1c2922",
                  fontSize: "28px",
                  marginBottom: 0,
                }}
              >
                {money(totalOnHold)}
              </h2>
              <p style={{ color: "#68756e", fontSize: "13px" }}>
                Awaiting release by the administration team.
              </p>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "16px",
              marginBottom: "24px",
            }}
          >
            <div style={cardStyle}>
              <h2 style={{ marginTop: 0, fontSize: "19px" }}>
                Commission deducted
              </h2>
              <h2 style={{ fontSize: "26px", marginBottom: "6px" }}>
                {money(totalCommission)}
              </h2>
              <p style={{ color: "#68756e", fontSize: "13px", marginBottom: 0 }}>
                Total host commission recorded against your non-cancelled
                payouts.
              </p>
            </div>

            <div style={cardStyle}>
              <h2 style={{ marginTop: 0, fontSize: "19px" }}>
                Your payout position
              </h2>
              <p style={{ margin: "8px 0" }}>
                <strong>{money(totalPaid)}</strong> paid
              </p>
              <p style={{ margin: "8px 0" }}>
                <strong>{money(totalUpcoming)}</strong> scheduled
              </p>
              <p style={{ margin: "8px 0 0" }}>
                <strong>{money(totalOnHold)}</strong> on hold
              </p>
            </div>
          </div>

          <div style={{ ...cardStyle, marginBottom: "24px" }}>
            <h2 style={{ marginTop: 0 }}>Upcoming payouts</h2>
            <p style={{ color: "#68756e" }}>
              These are payouts recorded by Static Holidays that have not yet
              been marked as paid.
            </p>

            {upcomingPayouts.length === 0 ? (
              <p style={{ color: "#68756e" }}>
                You have no scheduled or on-hold payouts at the moment.
              </p>
            ) : (
              upcomingPayouts.map((payout) => {
                const badge = statusStyle(payout.status);

                return (
                  <div
                    key={payout.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "16px",
                      flexWrap: "wrap",
                      padding: "15px 0",
                      borderTop: "1px solid #edf0ee",
                    }}
                  >
                    <div>
                      <strong>{propertyName(payout)}</strong>
                      <div style={{ color: "#68756e", fontSize: "13px" }}>
                        Due: {formatDate(payout.scheduled_for)}
                      </div>
                      <span
                        style={{
                          display: "inline-block",
                          marginTop: "6px",
                          padding: "4px 9px",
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

                    <strong style={{ fontSize: "20px" }}>
                      {money(payout.payout_amount)}
                    </strong>
                  </div>
                );
              })
            )}
          </div>

          <div style={cardStyle}>
            <h2 style={{ marginTop: 0 }}>Recent earnings activity</h2>

            {recentPayouts.length === 0 ? (
              <p style={{ color: "#68756e" }}>
                No earnings records are available yet. Your payout records will
                appear here once they have been created in the admin Finance
                area.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: "600px",
                  }}
                >
                  <thead>
                    <tr style={{ textAlign: "left", color: "#68756e" }}>
                      <th style={{ padding: "12px 8px" }}>Property</th>
                      <th style={{ padding: "12px 8px" }}>Due date</th>
                      <th style={{ padding: "12px 8px" }}>Status</th>
                      <th style={{ padding: "12px 8px", textAlign: "right" }}>
                        Your payout
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentPayouts.map((payout) => {
                      const badge = statusStyle(payout.status);

                      return (
                        <tr
                          key={payout.id}
                          style={{ borderTop: "1px solid #edf0ee" }}
                        >
                          <td style={{ padding: "14px 8px" }}>
                            {propertyName(payout)}
                          </td>
                          <td style={{ padding: "14px 8px" }}>
                            {formatDate(payout.scheduled_for)}
                          </td>
                          <td style={{ padding: "14px 8px" }}>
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
                          </td>
                          <td
                            style={{
                              padding: "14px 8px",
                              textAlign: "right",
                              fontWeight: 700,
                            }}
                          >
                            {money(payout.payout_amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ marginTop: "20px" }}>
              <Link to="/host-payments" style={buttonStyle}>
                View full monthly payment history
              </Link>
            </div>
          </div>
        </>
      )}

      <p
        style={{
          color: "#68756e",
          fontSize: "13px",
          marginTop: "20px",
          lineHeight: 1.6,
        }}
      >
        Earnings are calculated from payout records created by Static Holidays,
        after the applicable host commission. The separate guest booking fee
        and Stripe processing costs are not included as deductions from your
        payout. A payout is only counted as paid when the administration team
        records the bank transfer.
      </p>
    </div>
  );
}
