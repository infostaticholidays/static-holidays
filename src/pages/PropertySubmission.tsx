
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Property = {
  id: string;
  title: string;
  status: string | null;
  has_hot_tub: boolean | null;
  has_gas_supply: boolean | null;
  pat_testing_applicable: boolean | null;
  admin_review_notes: string | null;
  images: string | null;
  cover_image_url: string | null;
};

type HostDocument = {
  id: string;
  property_id: string | null;
  document_type: string;
  file_url: string | null;
  status: string | null;
  expiry_date: string | null;
  uploaded_at: string | null;
};

type DocumentRequirement = {
  type: string;
  label: string;
  description: string;
};

const BASE_DOCUMENTS: DocumentRequirement[] = [
  {
    type: "ownership_authority",
    label: "Proof of ownership or authority to let",
    description: "Evidence that you own the property or have permission to let it.",
  },
  {
    type: "public_liability_insurance",
    label: "Public liability insurance",
    description: "Your current public liability insurance document.",
  },
  {
    type: "holiday_let_insurance",
    label: "Holiday let insurance",
    description: "Your current holiday let insurance document.",
  },
  {
    type: "electrical_safety_eicr",
    label: "Electrical safety certificate (EICR)",
    description: "Your current electrical installation condition report.",
  },
  {
    type: "fire_risk_assessment",
    label: "Fire risk assessment",
    description: "The fire risk assessment for this property.",
  },
  {
    type: "smoke_co_alarm_evidence",
    label: "Smoke and carbon monoxide alarm evidence",
    description: "Evidence of suitable smoke and carbon monoxide alarms.",
  },
];

const HOT_TUB_DOCUMENTS: DocumentRequirement[] = [
  {
    type: "hot_tub_water_testing",
    label: "Hot tub water testing and treatment records",
    description: "Records showing water testing and treatment.",
  },
  {
    type: "hot_tub_maintenance",
    label: "Hot tub maintenance and servicing records",
    description: "Records of maintenance and servicing.",
  },
  {
    type: "hot_tub_guest_instructions",
    label: "Hot tub safety instructions for guests",
    description: "The safety instructions guests will receive.",
  },
  {
    type: "hot_tub_safety_evidence",
    label: "Hot tub safety evidence",
    description: "Evidence of safe access and appropriate safety measures.",
  },
];

function countPropertyPhotos(images: string | null, coverImage: string | null) {
  const urls: string[] = [];

  if (images) {
    try {
      const parsed = JSON.parse(images);

      if (Array.isArray(parsed)) {
        parsed.forEach((item) => {
          if (typeof item === "string" && item.trim()) {
            urls.push(item.trim());
          } else if (item && typeof item.url === "string") {
            urls.push(item.url.trim());
          }
        });
      } else if (typeof parsed === "string" && parsed.trim()) {
        urls.push(parsed.trim());
      }
    } catch {
      images.split(/[\n,]/).forEach((item) => {
        if (item.trim()) urls.push(item.trim());
      });
    }
  }

  if (coverImage?.trim()) {
    urls.push(coverImage.trim());
  }

  return [...new Set(urls.filter(Boolean))].length;
}

export default function PropertySubmission() {
  const navigate = useNavigate();

  const [userId, setUserId] = useState("");
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [documents, setDocuments] = useState<HostDocument[]>([]);
  const [gasInstalled, setGasInstalled] = useState<boolean | null>(null);
  const [patApplicable, setPatApplicable] = useState<boolean | null>(null);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [expiryDates, setExpiryDates] = useState<Record<string, string>>({});
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [uploadingType, setUploadingType] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const selectedProperty = properties.find(
    (property) => property.id === selectedPropertyId
  );

  const photoCount = selectedProperty
    ? countPropertyPhotos(
        selectedProperty.images,
        selectedProperty.cover_image_url
      )
    : 0;

  const requirements = useMemo(() => {
    const list = [...BASE_DOCUMENTS];

    if (gasInstalled === true) {
      list.push({
        type: "gas_safety",
        label: "Gas safety certificate",
        description: "Required because gas is installed at this property.",
      });
    }

    if (patApplicable === true) {
      list.push({
        type: "pat_testing",
        label: "PAT testing",
        description: "Upload the applicable portable appliance testing records.",
      });
    }

    if (selectedProperty?.has_hot_tub) {
      list.push(...HOT_TUB_DOCUMENTS);
    }

    return list;
  }, [gasInstalled, patApplicable, selectedProperty]);

  const completedTypes = new Set(
    documents
      .filter(
        (document) =>
          document.status !== "rejected" && document.file_url
      )
      .map((document) => document.document_type)
  );

  const allDocumentsUploaded =
    requirements.length > 0 &&
    requirements.every((requirement) =>
      completedTypes.has(requirement.type)
    );

  async function loadPropertyDocuments(propertyId: string) {
    setDocuments([]);
    if (!propertyId) return;

    const { data, error: docsError } = await supabase
      .from("host_documents")
      .select(
        "id, property_id, document_type, file_url, status, expiry_date, uploaded_at"
      )
      .eq("property_id", propertyId)
      .order("uploaded_at", { ascending: false });

    if (docsError) {
      setError(docsError.message);
      return;
    }

    setDocuments((data || []) as HostDocument[]);
  }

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

      setUserId(user.id);

      const { data, error: propertyError } = await supabase
        .from("properties")
        .select(
          "id, title, status, has_hot_tub, has_gas_supply, pat_testing_applicable, admin_review_notes, images, cover_image_url"
        )
        .eq("owner_id", user.id)
        .order("title", { ascending: true });

      if (cancelled) return;

      if (propertyError) {
        setError(propertyError.message);
      } else {
        setProperties((data || []) as Property[]);
      }

      setChecking(false);
    }

    initialise();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  async function chooseProperty(propertyId: string) {
    setSelectedPropertyId(propertyId);
    setFiles({});
    setExpiryDates({});
    setError("");
    setMessage("");

    const property = properties.find((item) => item.id === propertyId);

    setGasInstalled(property?.has_gas_supply ?? null);
    setPatApplicable(property?.pat_testing_applicable ?? null);

    await loadPropertyDocuments(propertyId);
  }

  async function uploadDocument(requirement: DocumentRequirement) {
    const file = files[requirement.type];

    if (!file || !selectedProperty || !userId) {
      setError("Please choose a file first.");
      return;
    }

    setUploadingType(requirement.type);
    setError("");
    setMessage("");

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${userId}/${selectedProperty.id}/${Date.now()}-${safeName}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from("host-documents")
        .upload(filePath, file, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });

      if (uploadError) {
        setError(uploadError.message);
        return;
      }

      const { error: insertError } = await supabase
        .from("host_documents")
        .insert({
          host_id: userId,
          property_id: selectedProperty.id,
          document_type: requirement.type,
          file_url: filePath,
          status: "pending",
          expiry_date: expiryDates[requirement.type] || null,
          reviewed_at: null,
          reviewed_by: null,
          notes: null,
        });

      if (insertError) {
        await supabase.storage.from("host-documents").remove([filePath]);
        setError(insertError.message);
        return;
      }

      setFiles((current) => ({ ...current, [requirement.type]: null }));
      await loadPropertyDocuments(selectedProperty.id);
      setMessage(`${requirement.label} uploaded and sent for review.`);
    } catch {
      setError("The document could not be uploaded. Please try again.");
    } finally {
      setUploadingType("");
    }
  }

  async function submitForApproval() {
    if (!selectedProperty) return;

    if (gasInstalled === null || patApplicable === null) {
      setError(
        "Please confirm whether gas is installed and whether PAT testing applies."
      );
      return;
    }

    if (photoCount < 2) {
      setError("Please add at least two property photos before submitting.");
      return;
    }

    if (!allDocumentsUploaded) {
      setError("Please upload every required document before submitting.");
      return;
    }

    if (["pending_review", "published"].includes(selectedProperty.status || "")) {
      setError("This property has already been submitted or published.");
      return;
    }

    const confirmed = window.confirm(
      "Submit this property and its documents for administrator approval?"
    );

    if (!confirmed) return;

    setLoading(true);
    setError("");
    setMessage("");

    const { error: submitError } = await supabase
      .from("properties")
      .update({
        has_gas_supply: gasInstalled,
        pat_testing_applicable: patApplicable,
        status: "pending_review",
        is_published: false,
        submitted_for_review_at: new Date().toISOString(),
        admin_review_notes: null,
      })
      .eq("id", selectedProperty.id)
      .eq("owner_id", userId);

    if (submitError) {
      setError(submitError.message);
    } else {
      setMessage("Your property has been submitted for approval.");

      setProperties((current) =>
        current.map((property) =>
          property.id === selectedProperty.id
            ? {
                ...property,
                status: "pending_review",
                has_gas_supply: gasInstalled,
                pat_testing_applicable: patApplicable,
                admin_review_notes: null,
              }
            : property
        )
      );
    }

    setLoading(false);
  }

  function documentStatus(type: string) {
    const record = documents.find(
      (document) =>
        document.document_type === type &&
        document.status !== "rejected"
    );

    if (!record) return "Not uploaded";
    if (record.status === "approved") return "Approved";
    return "Awaiting review";
  }

  if (checking) {
    return (
      <main className="submission-page">
        <p>Loading your properties...</p>
      </main>
    );
  }

  return (
    <main className="submission-page">
      <style>{`
        .submission-page {
          min-height: 100vh;
          background: #f5f7f6;
          color: #20312c;
          padding: 35px 18px 55px;
          font-family: Inter, ui-sans-serif, system-ui, sans-serif;
        }
        .submission-wrap { width: min(850px, 100%); margin: auto; }
        .submission-header { background: #173d35; color: white; padding: 25px; border-radius: 16px; margin-bottom: 25px; }
        .submission-header h1 { margin: 0 0 8px; font-size: 27px; }
        .submission-header p { margin: 0; color: #d2e2dc; line-height: 1.6; }
        .submission-panel { background: white; border: 1px solid #e0e8e3; border-radius: 15px; padding: 23px; margin-bottom: 18px; }
        .submission-panel h2 { margin: 0 0 9px; font-size: 19px; }
        .submission-help { color: #687a73; font-size: 13px; line-height: 1.6; margin: 0 0 18px; }
        .submission-select, .submission-input { width: 100%; padding: 12px; border: 1px solid #cfdcd4; border-radius: 9px; background: white; color: #20312c; font: inherit; }
        .submission-doc { border: 1px solid #e0e8e3; border-radius: 12px; padding: 16px; margin-top: 13px; }
        .submission-doc h3 { margin: 0 0 5px; font-size: 15px; }
        .submission-doc p { margin: 0 0 12px; color: #718078; font-size: 12px; line-height: 1.5; }
        .submission-doc label { display: block; font-size: 12px; font-weight: 650; margin: 10px 0 6px; }
        .submission-doc input[type="file"] { width: 100%; font-size: 12px; }
        .submission-status { display: inline-block; margin-top: 9px; font-size: 12px; font-weight: 700; color: #426b55; }
        .submission-status.pending { color: #926018; }
        .submission-button { border: 0; border-radius: 9px; background: #23664f; color: white; padding: 12px 17px; font-weight: 700; cursor: pointer; }
        .submission-button:disabled { opacity: .5; cursor: not-allowed; }
        .submission-secondary { display: inline-block; color: #356c55; font-weight: 650; text-decoration: none; margin-left: 14px; font-size: 13px; }
        .submission-choice { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 12px; }
        .submission-choice label { display: flex; align-items: center; gap: 7px; font-size: 13px; }
        .submission-alert { padding: 13px 15px; border-radius: 9px; margin-bottom: 15px; font-size: 13px; line-height: 1.5; }
        .submission-error { background: #fff0f0; color: #a52e2e; }
        .submission-success { background: #eaf7ee; color: #256344; }
        .submission-muted { color: #718078; font-size: 13px; }
        .submission-rejection { background: #fff4e8; color: #80501b; border: 1px solid #f0d8b8; padding: 14px; border-radius: 9px; margin-top: 14px; line-height: 1.6; font-size: 13px; }
        @media(max-width:600px) { .submission-page { padding: 18px 12px 40px; } .submission-panel { padding: 17px; } .submission-header { padding: 20px; } }
      `}</style>

      <div className="submission-wrap">
        <header className="submission-header">
          <h1>Property document submission</h1>
          <p>
            Upload the safety and insurance documents for your holiday property.
            Your property will not be published until the documents and listing
            have been checked and approved.
          </p>
        </header>

        {error && <div className="submission-alert submission-error">{error}</div>}
        {message && <div className="submission-alert submission-success">{message}</div>}

        <section className="submission-panel">
          <h2>1. Choose your property</h2>
          <p className="submission-help">
            Select a property you have already saved. Properties already submitted
            or published cannot be submitted again here.
          </p>

          <select
            className="submission-select"
            value={selectedPropertyId}
            onChange={(event) => chooseProperty(event.target.value)}
          >
            <option value="">Choose a property...</option>
            {properties
              .filter((property) =>
                !["pending_review", "published"].includes(property.status || "")
              )
              .map((property) => (
                <option key={property.id} value={property.id}>
                  {property.title} — {property.status || "draft"}
                </option>
              ))}
          </select>

          {properties.length === 0 && (
            <p className="submission-muted">You have no saved properties yet.</p>
          )}

          {selectedProperty?.status === "rejected" &&
            selectedProperty.admin_review_notes && (
              <div className="submission-rejection">
                <strong>Administrator feedback — changes required</strong>
                <p>{selectedProperty.admin_review_notes}</p>
                You can upload corrected documents and submit this property again.
              </div>
            )}
        </section>

        {selectedProperty && (
          <>
            <section className="submission-panel">
              <h2>2. Property photographs</h2>
              <p className="submission-help">
                At least two property photographs are required before you can
                submit your listing for approval.
              </p>
              <strong>
                {photoCount} of 2 minimum photographs detected
              </strong>
              {photoCount < 2 && (
                <p className="submission-muted">
                  Please return to your property editing page and add more
                  photographs before submitting.
                </p>
              )}
              {photoCount >= 2 && (
                <p className="submission-status">Photo requirement met</p>
              )}
              <p>
                <Link to={`/edit-property/${selectedProperty.id}`}>
                  Edit property photographs
                </Link>
              </p>
            </section>

            <section className="submission-panel">
              <h2>3. Confirm which requirements apply</h2>
              <p className="submission-help">
                These answers determine which certificates are required for this property.
              </p>

              <strong>Is gas installed at this property?</strong>
              <div className="submission-choice">
                <label>
                  <input type="radio" name="gas" checked={gasInstalled === true} onChange={() => setGasInstalled(true)} />
                  Yes
                </label>
                <label>
                  <input type="radio" name="gas" checked={gasInstalled === false} onChange={() => setGasInstalled(false)} />
                  No
                </label>
              </div>

              <div style={{ marginTop: 20 }}>
                <strong>Does this property have portable appliances requiring PAT testing?</strong>
                <div className="submission-choice">
                  <label>
                    <input type="radio" name="pat" checked={patApplicable === true} onChange={() => setPatApplicable(true)} />
                    Yes
                  </label>
                  <label>
                    <input type="radio" name="pat" checked={patApplicable === false} onChange={() => setPatApplicable(false)} />
                    No
                  </label>
                </div>
              </div>

              {selectedProperty.has_hot_tub && (
                <p className="submission-alert submission-success" style={{ marginTop: 18, marginBottom: 0 }}>
                  This property is marked as having a hot tub, so the four hot tub safety documents are also required.
                </p>
              )}
            </section>

            <section className="submission-panel">
              <h2>4. Upload your documents</h2>
              <p className="submission-help">
                Upload each document as a PDF or image. Files are stored privately
                and can only be opened by authorised reviewers. An uploaded
                document must still be approved by an administrator.
              </p>

              {requirements.map((requirement) => {
                const status = documentStatus(requirement.type);
                const hasUsableRecord = completedTypes.has(requirement.type);

                return (
                  <div className="submission-doc" key={requirement.type}>
                    <h3>{requirement.label}</h3>
                    <p>{requirement.description}</p>
                    <span className={`submission-status ${hasUsableRecord && status !== "Approved" ? "pending" : ""}`}>
                      {status}
                    </span>

                    {(!hasUsableRecord || status === "Awaiting review") && (
                      <>
                        <label>Choose document</label>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,.webp"
                          onChange={(event) =>
                            setFiles((current) => ({
                              ...current,
                              [requirement.type]: event.target.files?.[0] || null,
                            }))
                          }
                        />

                        <label>Expiry date, if applicable</label>
                        <input
                          className="submission-input"
                          type="date"
                          value={expiryDates[requirement.type] || ""}
                          onChange={(event) =>
                            setExpiryDates((current) => ({
                              ...current,
                              [requirement.type]: event.target.value,
                            }))
                          }
                        />

                        <button
                          className="submission-button"
                          style={{ marginTop: 12 }}
                          disabled={
                            !files[requirement.type] ||
                            uploadingType === requirement.type
                          }
                          onClick={() => uploadDocument(requirement)}
                        >
                          {uploadingType === requirement.type
                            ? "Uploading..."
                            : "Upload document"}
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </section>

            <section className="submission-panel">
              <h2>5. Submit property for approval</h2>
              <p className="submission-help">
                You can submit once every applicable document has been uploaded
                and the property has at least two photographs. Your property
                will remain unpublished while it is being reviewed.
              </p>

              <p className="submission-muted">
                {requirements.filter((item) => completedTypes.has(item.type)).length}
                {" of "}
                {requirements.length} required documents uploaded.
              </p>

              <button
                className="submission-button"
                disabled={
                  loading ||
                  !allDocumentsUploaded ||
                  photoCount < 2 ||
                  gasInstalled === null ||
                  patApplicable === null
                }
                onClick={submitForApproval}
              >
                {loading ? "Submitting..." : "Submit for approval"}
              </button>
            </section>
          </>
        )}

        <div style={{ textAlign: "center", marginTop: 22 }}>
          <Link className="submission-secondary" to="/my-properties">
            ← Back to my properties
          </Link>
          <Link className="submission-secondary" to="/host-dashboard">
            Host dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
