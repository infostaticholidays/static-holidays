
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Booking = Record<string, any>;
type Property = Record<string, any>;
type Profile = Record<string, any>;
type Extra = Record<string, any>;

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getMonthDates(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);

  const start = `${year}-${String(monthNumber).padStart(2, "0")}-01`;

  const nextMonthDate = new Date(year, monthNumber, 1);
  const end = `${nextMonthDate.getFullYear()}-${String(
    nextMonthDate.getMonth() + 1
  ).padStart(2, "0")}-01`;

  return { start, end };
}

// Owner payout is in the month AFTER the holiday check-in month.
function getPayoutDate(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const payoutDate = new Date(year, monthNumber, 1);

  return `${payoutDate.getFullYear()}-${String(
    payoutDate.getMonth() + 1
  ).padStart(2, "0")}-01`;
}

function formatCurrency(value: number | string | null | undefined) {
  const amount = Number(value || 0);

  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    "en-GB",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

function getOwnerName(profile: Profile | undefined, ownerId: string) {
  if (!profile) return `Owner (${ownerId.slice(0, 8)}…)`;

  const possibleNames = [
    profile.full_name,
    profile.name,
    profile.display_name,
    profile.first_name && profile.last_name
      ? `${profile.first_name} ${profile.last_name}`
      : null,
    profile.first_name,
    profile.email,
  ];

  const name = possibleNames.find(
    (value) => typeof value === "string" && value.trim()
  );

  return name || `Owner (${ownerId.slice(0, 8)}…)`;
}

export default function Finance() {
  const [activeTab, setActiveTab] = useState<"income" | "owners">("owners");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadFinanceData() {
      setLoading(true);
      setError("");
      setAccessDenied(false);

      try {
        // Confirm the logged-in user is an administrator.
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          if (!cancelled) {
            setAccessDenied(true);
            setError("Please log in to access Finance.");
          }
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (profileError || profile?.role !== "admin") {
          if (!cancelled) {
            setAccessDenied(true);
            setError("You do not have permission to view Finance.");
          }
          return;
        }

        // Account month is based on the holiday check-in month.
        // Example: December selected = December check-ins.
        const { start, end } = getMonthDates(selectedMonth);

        const { data: bookingData, error: bookingError } = await supabase
          .from("bookings")
          .select("*")
          .gte("check_in", start)
          .lt("check_in", end)
          .order("check_in", { ascending: true });

        if (bookingError) throw bookingError;

        const loadedBookings = bookingData || [];

        const propertyIds = [
          ...new Set(
            loadedBookings
              .map((booking: Booking) => booking.property_id)
              .filter(Boolean)
          ),
        ];

        const ownerIds = [
          ...new Set(
            loadedBookings
              .map((booking: Booking) => booking.owner_id)
              .filter(Boolean)
          ),
        ];

        const bookingIds = loadedBookings.map(
          (booking: Booking) => booking.id
        );

        let loadedProperties: Property[] = [];
        let loadedProfiles: Profile[] = [];
        let loadedExtras: Extra[] = [];

        // Load properties for this month's bookings.
        if (propertyIds.length > 0) {
          const { data, error } = await supabase
            .from("properties")
            .select("*")
            .in("id", propertyIds);

          if (error) throw error;

          loadedProperties = data || [];
        }

        // Load owner profile details.
        if (ownerIds.length > 0) {
          const { data, error } = await supabase
            .from("profiles")
            .select("*")
            .in("id", ownerIds);

          if (error) {
            console.warn("Could not load owner profiles:", error);
          } else {
            loadedProfiles = data || [];
          }
        }

        // Load extras associated with bookings in this account month.
        if (bookingIds.length > 0) {
          const { data, error } = await supabase
            .from("booking_extras")
            .select("*")
            .in("booking_id", bookingIds);

          if (error) {
            console.warn("Could not load booking extras:", error);
          } else {
            loadedExtras = data || [];
          }
        }

        if (!cancelled) {
          setBookings(loadedBookings);
          setProperties(loadedProperties);
          setProfiles(loadedProfiles);
          setExtras(loadedExtras);
        }
      } catch (err: any) {
        console.error("Finance loading error:", err);

        if (!cancelled) {
          setError(
            err?.message || "Something went wrong loading the finance accounts."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadFinanceData();

    return () => {
      cancelled = true;
    };
  }, [selectedMonth, refreshKey]);

  const propertyMap = useMemo(() => {
    const map = new Map<string, Property>();

    properties.forEach((property) => {
      map.set(property.id, property);
    });

    return map;
  }, [properties]);

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();

    profiles.forEach((profile) => {
      map.set(profile.id, profile);
    });

    return map;
  }, [profiles]);

  const extrasByBooking = useMemo(() => {
    const map = new Map<string, Extra[]>();

    extras.forEach((extra) => {
      const bookingId = extra.booking_id;

      if (!map.has(bookingId)) {
        map.set(bookingId, []);
      }

      map.get(bookingId)!.push(extra);
    });

    return map;
  }, [extras]);

  const ownerAccounts = useMemo(() => {
    const map = new Map<string, any>();

    bookings.forEach((booking) => {
      const ownerId = booking.owner_id;

      if (!ownerId) return;

      const property = propertyMap.get(booking.property_id);
      const bookingExtras = extrasByBooking.get(booking.id) || [];

      if (!map.has(ownerId)) {
        map.set(ownerId, {
          ownerId,
          ownerName: getOwnerName(profileMap.get(ownerId), ownerId),
          bookings: [],
          bookingTotal: 0,
          extrasTotal: 0,
        });
      }

      const owner = map.get(ownerId);

      const bookingTotal = Number(booking.total_price || 0);

      const bookingExtrasTotal = bookingExtras.reduce(
        (sum: number, extra: Extra) =>
          sum + Number(extra.line_total || 0),
        0
      );

      owner.bookings.push({
        ...booking,
        propertyTitle:
          property?.title ||
          property?.name ||
          `Property (${booking.property_id || "unknown"})`,
        bookingExtras,
        bookingExtrasTotal,
      });

      owner.bookingTotal += bookingTotal;
      owner.extrasTotal += bookingExtrasTotal;
    });

    return Array.from(map.values()).sort((a, b) =>
      a.ownerName.localeCompare(b.ownerName)
    );
  }, [bookings, propertyMap, profileMap, extrasByBooking]);

  const totalBookingValue = bookings.reduce(
    (sum, booking) => sum + Number(booking.total_price || 0),
    0
  );

  const totalExtrasValue = extras.reduce(
    (sum, extra) => sum + Number(extra.line_total || 0),
    0
  );

  const selectedMonthName = new Date(
    `${selectedMonth}-01T12:00:00`
  ).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  // Payout is on the 1st of the following month.
  const payoutDate = formatDate(getPayoutDate(selectedMonth));

  const cardStyle: React.CSSProperties = {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "20px",
  };

  const buttonStyle = (selected: boolean): React.CSSProperties => ({
    padding: "12px 20px",
    borderRadius: "8px",
    border: "none",
    background: selected ? "#1f2937" : "#e5e7eb",
    color: selected ? "#ffffff" : "#1f2937",
    cursor: "pointer",
    fontWeight: 600,
  });

  return (
    <div
      style={{
        maxWidth: "1400px",
        margin: "0 auto",
        padding: "24px",
        color: "#1f2937",
      }}
    >
      <h1 style={{ fontSize: "30px", fontWeight: "bold" }}>
        Finance & Monthly Accounts
      </h1>

      <p style={{ color: "#6b7280" }}>
        Manage Static Holidays income, owner accounts and monthly payments.
      </p>

      {/* Month selector */}
      <div
        style={{
          marginTop: "24px",
          marginBottom: "24px",
          padding: "20px",
          background: "#f9fafb",
          borderRadius: "12px",
          border: "1px solid #e5e7eb",
        }}
      >
        <label
          htmlFor="finance-month"
          style={{
            display: "block",
            fontWeight: 600,
            marginBottom: "8px",
          }}
        >
          Select account month
        </label>

        <input
          id="finance-month"
          type="month"
          value={selectedMonth}
          onChange={(event) => setSelectedMonth(event.target.value)}
          style={{
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid #d1d5db",
            fontSize: "16px",
          }}
        />

        <p style={{ marginTop: "12px", marginBottom: 0 }}>
          <strong>{selectedMonthName}</strong> accounts are based on bookings
          with a check-in date in this month. Owners are paid the following
          month. Payment due date:
          <strong> {payoutDate}</strong>.
        </p>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "24px",
        }}
      >
        <button
          onClick={() => setActiveTab("income")}
          style={buttonStyle(activeTab === "income")}
        >
          Business Income
        </button>

        <button
          onClick={() => setActiveTab("owners")}
          style={buttonStyle(activeTab === "owners")}
        >
          Owner Accounts
        </button>

        <button
          onClick={() => setRefreshKey((key) => key + 1)}
          style={{
            ...buttonStyle(false),
            marginLeft: "auto",
          }}
        >
          ↻ Refresh
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div
          style={{
            padding: "16px",
            marginBottom: "20px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            borderRadius: "10px",
          }}
        >
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div style={cardStyle}>
          <p>Loading monthly accounts...</p>
        </div>
      )}

      {/* Business income */}
      {!loading && !accessDenied && activeTab === "income" && (
        <div style={cardStyle}>
          <h2>Static Holidays Business Income</h2>

          <p>
            Business income for {selectedMonthName}. These figures will be
            connected to actual payment and accounting records.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginTop: "20px",
            }}
          >
            {[
              ["Commission", "Booking commission earned"],
              ["Booking Fees", "Platform booking fees"],
              ["Subscriptions", "Owner subscription income"],
              ["Other Income", "Other business revenue"],
              ["Refunds & Adjustments", "Refunds and adjustments"],
              ["Processing Fees", "Payment provider fees"],
            ].map(([title, description]) => (
              <div
                key={title}
                style={{
                  background: "#f9fafb",
                  padding: "20px",
                  borderRadius: "10px",
                  border: "1px solid #e5e7eb",
                }}
              >
                <h3 style={{ marginTop: 0 }}>{title}</h3>
                <p style={{ color: "#6b7280" }}>{description}</p>
                <strong>Awaiting accounting connection</strong>
              </div>
            ))}
          </div>

          <p style={{ marginTop: "24px", color: "#6b7280" }}>
            Business income must be based on actual received payments, fees,
            refunds and financial records, not just booking totals.
          </p>
        </div>
      )}

      {/* Owner Accounts */}
      {!loading && !accessDenied && activeTab === "owners" && (
        <div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginBottom: "24px",
            }}
          >
            <div style={cardStyle}>
              <p style={{ color: "#6b7280", marginTop: 0 }}>
                Bookings in {selectedMonthName}
              </p>
              <h2 style={{ marginBottom: 0 }}>{bookings.length}</h2>
            </div>

            <div style={cardStyle}>
              <p style={{ color: "#6b7280", marginTop: 0 }}>
                Owners with bookings
              </p>
              <h2 style={{ marginBottom: 0 }}>{ownerAccounts.length}</h2>
            </div>

            <div style={cardStyle}>
              <p style={{ color: "#6b7280", marginTop: 0 }}>
                Booking totals
              </p>
              <h2 style={{ marginBottom: 0 }}>
                {formatCurrency(totalBookingValue)}
              </h2>
            </div>

            <div style={cardStyle}>
              <p style={{ color: "#6b7280", marginTop: 0 }}>
                Extras recorded
              </p>
              <h2 style={{ marginBottom: 0 }}>
                {formatCurrency(totalExtrasValue)}
              </h2>
            </div>
          </div>

          <div style={cardStyle}>
            <h2>Owner Accounts & Payouts</h2>

            <p>
              Owners with bookings checking in during {selectedMonthName}.
              Review each owner and their booking breakdown below.
            </p>

            <div
              style={{
                padding: "14px",
                background: "#fffbeb",
                border: "1px solid #fde68a",
                borderRadius: "8px",
                marginBottom: "20px",
              }}
            >
              <strong>Owner payment due: {payoutDate}</strong>
              <p style={{ marginBottom: 0 }}>
                Bookings for {selectedMonthName} are paid in the following
                month. Early bookings and last-minute bookings are both
                included in the month the holiday check-in takes place.
              </p>
            </div>

            {bookings.length === 0 ? (
              <div
                style={{
                  padding: "24px",
                  background: "#f9fafb",
                  borderRadius: "10px",
                  textAlign: "center",
                }}
              >
                <h3>No bookings found</h3>
                <p>
                  There are no bookings with check-in dates in{" "}
                  {selectedMonthName}.
                </p>
              </div>
            ) : (
              ownerAccounts.map((owner) => (
                <div
                  key={owner.ownerId}
                  style={{
                    marginTop: "24px",
                    padding: "20px",
                    border: "1px solid #e5e7eb",
                    borderRadius: "12px",
                    background: "#ffffff",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <h3 style={{ marginTop: 0 }}>{owner.ownerName}</h3>

                      <p style={{ color: "#6b7280" }}>
                        {owner.bookings.length} booking
                        {owner.bookings.length === 1 ? "" : "s"} in{" "}
                        {selectedMonthName}
                      </p>
                    </div>

                    <div>
                      <strong>Booking totals: </strong>
                      {formatCurrency(owner.bookingTotal)}
                    </div>
                  </div>

                  {owner.bookings.map((booking: Booking) => (
                    <div
                      key={booking.id}
                      style={{
                        marginTop: "16px",
                        padding: "16px",
                        background: "#f9fafb",
                        borderRadius: "10px",
                        border: "1px solid #e5e7eb",
                      }}
                    >
                      <h4 style={{ marginTop: 0 }}>
                        {booking.propertyTitle}
                      </h4>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fit, minmax(180px, 1fr))",
                          gap: "12px",
                        }}
                      >
                        <div>
                          <strong>Booking ID</strong>
                          <p style={{ marginBottom: 0, wordBreak: "break-all" }}>
                            {booking.id}
                          </p>
                        </div>

                        <div>
                          <strong>Check-in</strong>
                          <p style={{ marginBottom: 0 }}>
                            {formatDate(booking.check_in)}
                          </p>
                        </div>

                        <div>
                          <strong>Check-out</strong>
                          <p style={{ marginBottom: 0 }}>
                            {formatDate(booking.check_out)}
                          </p>
                        </div>

                        <div>
                          <strong>Booking total</strong>
                          <p style={{ marginBottom: 0 }}>
                            {formatCurrency(booking.total_price)}
                          </p>
                        </div>

                        <div>
                          <strong>Booking status</strong>
                          <p style={{ marginBottom: 0 }}>
                            {booking.booking_status ||
                              booking.status ||
                              "Not recorded"}
                          </p>
                        </div>

                        <div>
                          <strong>Payment status</strong>
                          <p style={{ marginBottom: 0 }}>
                            {booking.payment_status || "Not recorded"}
                          </p>
                        </div>
                      </div>

                      {booking.bookingExtras.length > 0 && (
                        <div style={{ marginTop: "16px" }}>
                          <strong>Guest extras</strong>

                          {booking.bookingExtras.map(
                            (extra: Extra, index: number) => (
                              <div
                                key={extra.id || index}
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  gap: "12px",
                                  flexWrap: "wrap",
                                  padding: "8px 0",
                                  borderBottom: "1px solid #e5e7eb",
                                }}
                              >
                                <span>
                                  {extra.extra_name || "Extra"}
                                  {Number(extra.quantity || 1) > 1
                                    ? ` × ${extra.quantity}`
                                    : ""}
                                </span>

                                <span>
                                  {formatCurrency(extra.line_total)}
                                </span>
                              </div>
                            )
                          )}

                          <p style={{ marginBottom: 0 }}>
                            <strong>Extras total: </strong>
                            {formatCurrency(booking.bookingExtrasTotal)}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}

                  <div
                    style={{
                      marginTop: "20px",
                      padding: "16px",
                      background: "#ecfdf5",
                      borderRadius: "10px",
                    }}
                  >
                    <strong>Owner's booking total: </strong>
                    {formatCurrency(owner.bookingTotal)}
                    <p
                      style={{
                        marginBottom: 0,
                        marginTop: "8px",
                        color: "#6b7280",
                      }}
                    >
                      Commission deductions, adjustments and actual payout
                      balances will be calculated when the owner accounting
                      records are connected.
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
