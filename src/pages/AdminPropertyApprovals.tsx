
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Property = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  location: string | null;
  status: string | null;
  submitted_for_review_at: string | null;
  admin_review_notes: string | null;
  has_hot_tub: boolean | null;
  has_gas_supply: boolean | null;
  pat_testing_applicable: boolean | null;
  images: string | null;
  cover_image_url: string | null;
};

type HostDocument = {
  id: string;
  property_id: string | null;
  host_id: string;
  document_type: string;
  file_url: string | null;
  status: string | null;
  expiry_date: string | null;
  uploaded_at: string | null;
  notes: string | null;
};

type PropertyPhoto = {
  property_id: string;
  public_url: string | null;
};

const DOCUMENT_LABELS: Record<string, string> = {
  ownership_authority: "Proof of ownership / authority to let",
  public_liability_insurance: "Public liability insurance",
  holiday_let_insurance: "Holiday let insurance",
  gas_safety: "Gas safety certificate",
  gas_safety_certificate: "Gas safety certificate",
  electrical_safety_eicr: "Electrical safety certificate (EICR)",
  fire_risk_assessment: "Fire risk assessment",
  pat_testing: "PAT testing",
  smoke_co_alarm_evidence: "Smoke and CO alarm evidence",
  hot_tub_water_testing: "Hot tub water testing and treatment records",
  hot_tub_maintenance: "Hot tub maintenance and servicing records",
  hot_tub_guest_instructions: "Hot tub guest safety instructions",
  hot_tub_safety_evidence: "Hot tub safety evidence",
};

export default function AdminPropertyApprovals() {
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [documents, setDocuments] = useState<HostDocument[]>([]);
  const [photoCounts, setPhotoCounts] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadSubmissions = useCallback(async () => {
    setError("");

    const { data: propertyData, error: propertyError } = await supabase
      .from("properties")
      .select(
        "id, owner_id, title, description, location, status, submitted_for_review_at, admin_review_notes, has_hot_tub, has_gas_supply, pat_testing_applicable, images, cover_image_url"
      )
      .eq("status", "pending_review")
      .order("submitted_for_review_at", { ascending: true });

    if (propertyError) {
      setError(propertyError.message);
      return;
    }

    const propertyRows = (propertyData || []) as Property[];
    setProperties(propertyRows);

    if (propertyRows.length === 0) {
      setDocuments([]);
      setPhotoCounts({});
      return;
    }

    const propertyIds = propertyRows.map((property) => property.id);

    // Use the same property_images records as the owner submission page.
    const { data: photoData, error: photoError } = await supabase
      .from("property_images")
      .select("property_id, public_url")
      .in("property_id", propertyIds);

    if (photoError) {
      setPhotoCounts({});
      setError(`Could not check property photographs: ${photoError.message}`);
    } else {
      const counts: Record<string, number> = {};

      (photoData || []).forEach((photo: PropertyPhoto) => {
        if (!photo.public_url?.trim()) return;

        if (!counts[photo.property_id]) {
          counts[photo.property_id] = 0;
        }

        counts[photo.property_id] += 1;
      });

      setPhotoCounts(counts);
    }

    const { data: documentData, error: documentError } = await supabase
      .from("host_documents")
      .select(
        "id, property_id, host_id, document_type, file_url, status, expiry_date, uploaded_at, notes"
      )
      .in("property_id", propertyIds)
      .order("uploaded_at", { ascending: false });

    if (documentError) {
      setError(documentError.message);
      return;
    }

    setDocuments((documentData || []) as HostDocument[]);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialise() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (authError || !user) {
        navigate("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (cancelled) return;

      if (profileError || profile?.role !== "admin") {
        setError("Administrator access is required.");
        setChecking(false);
        return;
      }

      setIsAdmin(true);
      await loadSubmissions();

      if (!cancelled) setChecking(false);
    }

    initialise();

    return () => {
      cancelled = true;
    };
  }, [navigate, loadSubmissions]);

  async function openPrivateFile(path: string) {
    setError("");

    const newWindow = window.open("about:blank", "_blank");

    if (newWindow) {
      newWindow.opener = null;
      newWindow.document.title = "Opening secure document";
      newWindow.document.body.innerText = "Loading secure document...";
    }

    const { data, error: fileError } = await supabase.storage
      .from("host-documents")
      .createSignedUrl(path, 60);

    if (fileError || !data?.signedUrl) {
      newWindow?.close();
      setError(fileError?.message || "Could not open this document.");
      return;
    }

    if (newWindow) {
      newWindow.location.href = data.signedUrl;
    } else {
      setError("Your browser blocked the document window. Please allow pop-ups.");
    }
  }

  function documentsFor(propertyId: string) {
    return documents.filter((document) => document.property_id === propertyId);
  }

  function readinessIssues(property: Property) {
    const propertyDocs = documentsFor(property.id);

    const requiredTypes = [
      "ownership_authority",
      "public_liability_insurance",
      "holiday_let_insurance",
      "electrical_safety_eicr",
      "fire_risk_assessment",
      "smoke_co_alarm_evidence",
    ];

    if (property.has_gas_supply === true) {
      requiredTypes.push("gas_safety_certificate");
    }

    if (property.pat_testing_applicable === true) {
      requiredTypes.push("pat_testing");
    }

    if (property.has_hot_tub) {
      requiredTypes.push(
        "hot_tub_water_testing",
        "hot_tub_maintenance",
        "hot_tub_guest_instructions",
        "hot_tub_safety_evidence"
      );
    }

    const issues: string[] = [];
    const photoCount = photoCounts[property.id] ?? 0;

    if (photoCount < 2) {
      issues.push(
        `At least two property photographs are required. Currently detected: ${photoCount}.`
      );
    }

    if (property.has_gas_supply === null) {
      issues.push("The host has not confirmed whether gas is installed.");
    }

    if (property.pat_testing_applicable === null) {
      issues.push("The host has not confirmed whether PAT testing applies.");
    }

    for (const type of requiredTypes) {
      const matchingDocuments = propertyDocs
        .filter((document) => {
          if (document.document_type === type) return true;

          // Accept the older gas_safety key as well.
          return (
            type === "gas_safety_certificate" &&
            document.document_type === "gas_safety"
          );
        })
        .sort((a, b) => {
          return (
            new Date(b.uploaded_at || 0).getTime() -
            new Date(a.uploaded_at || 0).getTime()
          );
        });

      const latestDocument = matchingDocuments[0];
      const label = DOCUMENT_LABELS[type] || type;

      if (!latestDocument || !latestDocument.file_url) {
        issues.push(`${label}: document not uploaded.`);
        continue;
      }

      if (latestDocument.status !== "approved") {
        if (latestDocument.status === "rejected") {
          issues.push(`${label}: latest document was rejected.`);
        } else {
          issues.push(`${label}: awaiting administrator document approval.`);
        }
        continue;
      }

      if (
        latestDocument.expiry_date &&
        new Date(latestDocument.expiry_date + "T23:59:59") < new Date()
      ) {
        issues.push(`${label}: approved document has expired.`);
      }
    }

    return issues;
  }

  function allDocumentsApproved(property: Property) {
    return readinessIssues(property).length === 0;
  }

  async function publishProperty(property: Property) {
    if (!allDocumentsApproved(property)) {
      setError(
        "This property cannot be published until every applicable requirement has passed."
      );
      return;
    }

    const confirmed = window.confirm(
      `Approve and publish "${property.title}"? This will make the listing live on Static Holidays.`
    );

    if (!confirmed) return;

    setBusyId(property.id);
    setError("");
    setMessage("");

    const { error: publishError } = await supabase
      .from("properties")
      .update({
        status: "published",
        is_published: true,
        admin_review_notes: null,
      })
      .eq("id", property.id)
      .eq("status", "pending_review");

    if (publishError) {
      setError(publishError.message);
    } else {
      setMessage(`"${property.title}" has been approved and published.`);
      await loadSubmissions();
    }

    setBusyId(null);
  }

  async function rejectProperty(property: Property) {
    const notes = window.prompt(
      `Please explain what the host needs to correct for "${property.title}":`
    );

    if (notes === null) return;

    if (!notes.trim()) {
      setError("Please enter a reason before rejecting this property.");
      return;
    }

    setBusyId(property.id);
    setError("");
    setMessage("");

    const { error: rejectError } = await supabase
      .from("properties")
      .update({
        status: "rejected",
        is_published: false,
        admin_review_notes: notes.trim(),
      })
      .eq("id", property.id)
      .eq("status", "pending_review");

    if (rejectError) {
      setError(rejectError.message);
    } else {
      setMessage(`"${property.title}" has been returned to the host for changes.`);
      await loadSubmissions();
    }

    setBusyId(null);
  }

  const dateLabel = (value: string | null) => {
    if (!value) return "Not provided";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Not provided"
      : date.toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
  };

  if (checking) {
    return (
      <main className="approval-page">
        <p>Checking administrator access...</p>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="approval-page">
        <div className="approval-wrap">
          <h1>Access denied</h1>
          <p>{error || "Administrator access is required."}</p>
          <Link to="/">Return home</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="approval-page">
      <style>{`
        .approval-page { min-height: 100vh; background: #f5f7f6; color: #20312c; padding: 30px 18px 50px; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
        .approval-wrap { width: min(1050px, 100%); margin: auto; }
        .approval-header { background: #173d35; color: white; border-radius: 16px; padding: 25px; margin-bottom: 22px; }
        .approval-header h1 { margin: 0 0 8px; font-size: 28px; }
        .approval-header p { margin: 0; color: #d2e2dc; line-height: 1.6; }
        .approval-panel { background: white; border: 1px solid #e0e8e3; border-radius: 15px; padding: 22px; margin-bottom: 17px; }
        .approval-panel h2 { margin: 0 0 8px; font-size: 20px; }
        .approval-muted { color: #718078; font-size: 13px; line-height: 1.6; }
        .approval-card { border: 1px solid #dce6df; border-radius: 13px; padding: 18px; margin-top: 15px; }
        .approval-card h3 { margin: 0 0 7px; font-size: 18px; }
        .approval-meta { color: #718078; font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
        .approval-doc { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid #edf1ee; padding: 12px 0; flex-wrap: wrap; }
        .approval-doc strong { font-size: 13px; }
        .approval-status { font-size: 12px; font-weight: 750; color: #926018; }
        .approval-status.approved { color: #256344; }
        .approval-status.rejected { color: #a52e2e; }
        .approval-button { border: 1px solid #d5e0da; background: white; color: #29443a; padding: 10px 14px; border-radius: 9px; font-size: 13px; font-weight: 700; cursor: pointer; }
        .approval-button:disabled { opacity: .5; cursor: not-allowed; }
        .approval-publish { background: #23664f; color: white; border-color: #23664f; }
        .approval-reject { color: #a33e3e; border-color: #e7caca; }
        .approval-actions { display: flex; gap: 9px; flex-wrap: wrap; margin-top: 17px; }
        .approval-alert { padding: 13px 15px; border-radius: 9px; margin-bottom: 15px; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
        .approval-error { background: #fff0f0; color: #a52e2e; }
        .approval-success { background: #eaf7ee; color: #256344; }
        .approval-empty { background: white; border: 1px solid #e0e8e3; border-radius: 15px; padding: 35px; text-align: center; color: #718078; }
        .approval-links { display: flex; gap: 16px; flex-wrap: wrap; margin: 15px 0 22px; font-size: 13px; }
        .approval-links a { color: #356c55; font-weight: 700; text-decoration: none; }
        .approval-issues { background: #fff5df; color: #80551c; padding: 13px 17px; border-radius: 9px; font-size: 13px; line-height: 1.6; margin-top: 17px; }
        .approval-ready { background: #eaf7ee; color: #256344; padding: 13px 17px; border-radius: 9px; font-size: 13px; margin-top: 17px; }
        .approval-issues ul { margin: 8px 0 0; padding-left: 20px; }
        @media(max-width:600px) { .approval-page { padding: 18px 12px 35px; } .approval-panel { padding: 16px; } .approval-card { padding: 14px; } }
      `}</style>

      <div className="approval-wrap">
        <header className="approval-header">
          <h1>Property approval centre</h1>
          <p>
            Review submitted holiday properties and their compliance documents.
            Only approve a listing when all applicable requirements have passed.
          </p>
        </header>

        <nav className="approval-links">
          <Link to="/admin/document-review">← Host and guest document review</Link>
          <Link to="/admin/finance">Finance and monthly accounts</Link>
          <Link to="/">Return to website</Link>
        </nav>

        {error && <div className="approval-alert approval-error">{error}</div>}
        {message && <div className="approval-alert approval-success">{message}</div>}

        <section className="approval-panel">
          <h2>Properties awaiting approval</h2>
          <p className="approval-muted">
            {properties.length} property submission{properties.length === 1 ? "" : "s"} awaiting review.
            Use the existing Document Review page to approve or reject individual host documents.
          </p>
          <button className="approval-button" onClick={loadSubmissions}>
            ↻ Refresh submissions
          </button>
        </section>

        {properties.length === 0 && (
          <div className="approval-empty">
            <h3>Nothing waiting for approval</h3>
            <p>New property submissions will appear here.</p>
          </div>
        )}

        {properties.map((property) => {
          const propertyDocs = documentsFor(property.id);
          const issues = readinessIssues(property);
          const ready = issues.length === 0;
          const photoCount = photoCounts[property.id] ?? 0;

          return (
            <article className="approval-panel" key={property.id}>
              <h2>{property.title}</h2>
              <p className="approval-muted">
                {property.location || "Location not provided"}<br />
                Host account: {property.owner_id}<br />
                Submitted: {dateLabel(property.submitted_for_review_at)}<br />
                Property photographs detected: {photoCount}
              </p>

              {property.description && (
                <p className="approval-muted">{property.description}</p>
              )}

              <h3 style={{ marginTop: 22 }}>Submitted documents</h3>

              {propertyDocs.length === 0 && (
                <p className="approval-muted">
                  No documents have been found for this property.
                </p>
              )}

              {propertyDocs.map((document) => (
                <div className="approval-doc" key={document.id}>
                  <div>
                    <strong>
                      {DOCUMENT_LABELS[document.document_type] ||
                        document.document_type.replace(/_/g, " ")}
                    </strong>
                    <div className="approval-meta">
                      Uploaded: {dateLabel(document.uploaded_at)} · Expiry: {dateLabel(document.expiry_date)}
                      {document.notes ? ` · Notes: ${document.notes}` : ""}
                    </div>
                  </div>
                  <div>
                    <span className={`approval-status ${document.status || "pending"}`}>
                      {(document.status || "pending").toUpperCase()}
                    </span>
                    {document.file_url && (
                      <div style={{ marginTop: 7 }}>
                        <button
                          className="approval-button"
                          onClick={() => openPrivateFile(document.file_url!)}
                        >
                          ↗ Open document
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {ready ? (
                <div className="approval-ready">
                  All applicable document, expiry and photograph checks have passed.
                  The property is ready for your final review.
                </div>
              ) : (
                <div className="approval-issues">
                  <strong>Items to resolve before publishing:</strong>
                  <ul>
                    {issues.map((issue, index) => (
                      <li key={index}>{issue}</li>
                    ))}
                  </ul>
                  <p>
                    Use the Document Review page to approve or reject uploaded
                    documents. The host can correct rejected items and resubmit.
                  </p>
                </div>
              )}

              <div className="approval-actions">
                <button
                  className="approval-button approval-publish"
                  disabled={!ready || busyId === property.id}
                  onClick={() => publishProperty(property)}
                >
                  {busyId === property.id ? "Processing..." : "✓ Approve & Publish"}
                </button>
                <button
                  className="approval-button approval-reject"
                  disabled={busyId === property.id}
                  onClick={() => rejectProperty(property)}
                >
                  Return to host for changes
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}

