import { useState } from "react";

export default function Finance() {
  const [activeTab, setActiveTab] = useState("income");

  return (
    <div
      style={{
        maxWidth: "1200px",
        margin: "0 auto",
        padding: "24px",
        color: "#1f2937",
      }}
    >
      <h1 style={{ fontSize: "30px", fontWeight: "bold" }}>
        Finance & Monthly Accounts
      </h1>

      <p style={{ color: "#6b7280" }}>
        Manage Static Holidays income, owner accounts and monthly payouts.
      </p>

      {/* Navigation tabs */}
      <div
        style={{
          display: "flex",
          gap: "12px",
          flexWrap: "wrap",
          marginTop: "24px",
          marginBottom: "24px",
        }}
      >
        <button
          onClick={() => setActiveTab("income")}
          style={{
            padding: "12px 20px",
            borderRadius: "8px",
            border: "none",
            background: activeTab === "income" ? "#1f2937" : "#e5e7eb",
            color: activeTab === "income" ? "#ffffff" : "#1f2937",
            cursor: "pointer",
          }}
        >
          Business Income
        </button>

        <button
          onClick={() => setActiveTab("owners")}
          style={{
            padding: "12px 20px",
            borderRadius: "8px",
            border: "none",
            background: activeTab === "owners" ? "#1f2937" : "#e5e7eb",
            color: activeTab === "owners" ? "#ffffff" : "#1f2937",
            cursor: "pointer",
          }}
        >
          Owner Accounts
        </button>
      </div>

      {/* Business income */}
      {activeTab === "income" && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "12px",
            padding: "24px",
          }}
        >
          <h2>Static Holidays Business Income</h2>

          <p>
            Monthly records of money earned by Static Holidays.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "16px",
              marginTop: "20px",
            }}
          >
            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Commission</h3>
              <p>Booking commission earned</p>
            </div>

            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Booking Fees</h3>
              <p>Platform booking fees</p>
            </div>

            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Subscriptions</h3>
              <p>Owner subscription income</p>
            </div>

            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Other Income</h3>
              <p>Other business revenue</p>
            </div>
          </div>

          <p style={{ marginTop: "24px", color: "#6b7280" }}>
            Actual monthly figures will be connected to Supabase in a later step.
          </p>
        </div>
      )}

      {/* Owner accounts */}
      {activeTab === "owners" && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "12px",
            padding: "24px",
          }}
        >
          <h2>Owner Accounts & Payouts</h2>

          <p>
            Review monthly amounts owed to property owners and record payouts.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "16px",
              marginTop: "20px",
            }}
          >
            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Accommodation</h3>
              <p>Completed stays</p>
            </div>

            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Extras</h3>
              <p>Guest extras payable to owners</p>
            </div>

            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Commission</h3>
              <p>Platform commission deductions</p>
            </div>

            <div
              style={{
                background: "#f9fafb",
                padding: "20px",
                borderRadius: "10px",
              }}
            >
              <h3>Adjustments</h3>
              <p>Refunds and other adjustments</p>
            </div>
          </div>

          <p style={{ marginTop: "24px", color: "#6b7280" }}>
            Owner balances, booking breakdowns and payout records will be
            connected in a later step.
          </p>
        </div>
      )}
    </div>
  );
}
