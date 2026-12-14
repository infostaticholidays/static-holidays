
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

const green = "#14532d";

const requiredPropertyDocuments = [
  { type: "ownership_authority", label: "Proof of ownership or authority to let" },
  { type: "public_liability_insurance", label: "Public liability insurance" },
  { type: "holiday_let_insurance", label: "Holiday let insurance" },
  { type: "electrical_safety_eicr", label: "Electrical safety certificate (EICR)" },
  { type: "fire_risk_assessment", label: "Fire risk assessment" },
  { type: "smoke_co_alarm_evidence", label: "Smoke and carbon monoxide alarm evidence" },
];

const hotTubDocuments = [
  { type: "hot_tub_water_testing", label: "Hot tub water testing and treatment records" },
  { type: "hot_tub_maintenance", label: "Hot tub maintenance and servicing records" },
  { type: "hot_tub_guest_instructions", label: "Hot tub safety instructions for guests" },
  { type: "hot_tub_safety_evidence", label: "Hot tub safety evidence" },
];

const propertyTypeOptions = [
  "Thatched",
  "Cottage",
  "Static caravan",
  "Farm stay",
  "Campground",
  "Hotel",
  "Holiday park",
  "Log cabin",
  "Apartment",
  "Equine accommodation",
  "Bed & breakfast",
];

const featureOptions = [
  "Dogs welcome",
  "Hot tub",
  "Parking",
  "EV charging",
  "Wi-Fi",
  "Enclosed garden",
  "Garden",
  "Indoor swimming pool",
  "Outdoor swimming pool",
  "Log burner",
  "Open fire / wood burner",
  "Games room",
  "Fishing onsite or nearby",
  "Tennis court",
  "BBQ",
  "Cot and highchair",
  "Cot / highchair",
  "Wheelchair accessible",
  "Fire pit",
  "Rural location",
  "Washing machine",
  "Dishwasher",
  "Bedding and towels included",
  "Private outdoor space",
  "Sea view",
];

const holidayOptions = [
  "Romantic breaks",
  "Group friendly",
  "Pet friendly",
  "Family holidays",
  "Equine holidays",
  "Walking holidays",
  "Cycling holidays",
  "Fishing holidays",
  "Accessible holidays",
  "Couples",
  "Luxury breaks",
  "Long stays",
  "Countryside escapes",
  "Coastal holidays",
];

const equineOptions = [
  "On-site stabling",
  "Paddocks",
  "Horse grazing",
  "Horse trailer parking",
  "Horse washing area",
  "Direct access to riding trails",
  "Nearby riding facilities",
  "Nearby livery yard",
];

const fishingOptions = ["Fishing onsite or nearby"];

const inputStyle = {
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "12px 14px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  fontSize: 15,
  background: "#ffffff",
  color: "#1f2937",
};

const labelStyle = {
  display: "block",
  fontWeight: 600,
  fontSize: 14,
  marginBottom: 7,
  color: "#374151",
};

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      style={{
        background: "#ffffff",
        border: "1px solid #e5e7eb",
        borderRadius: 14,
        padding: 24,
        marginBottom: 20,
        boxShadow: "0 2px 8px rgba(0,0,0,0.025)",
      }}
    >
      <h2 style={{ fontSize: 20, color: green, margin: "0 0 6px" }}>
        {title}
      </h2>

      {description && (
        <p style={{ color: "#6b7280", margin: "0 0 20px", fontSize: 14 }}>
          {description}
        </p>
      )}

      {children}
    </section>
  );
}

function CheckboxGrid({
  options,
  values,
  setter,
}: {
  options: string[];
  values: string[];
  setter: (values: string[]) => void;
}) {
  function toggle(item: string) {
    setter(
      values.includes(item)
        ? values.filter((value) => value !== item)
        : [...values, item]
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
        gap: 10,
      }}
    >
      {options.map((item) => {
        const checked = values.includes(item);

        return (
          <label
            key={item}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: 12,
              border: `1px solid ${checked ? "#39834b" : "#e5e7eb"}`,
              borderRadius: 8,
              background: checked ? "#f0fdf4" : "#ffffff",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggle(item)}
            />
            <span style={{ fontSize: 14 }}>{item}</span>
          </label>
        );
      })}
    </div>
  );
}

export default function AddProperty() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [holidayPark, setHolidayPark] = useState("");

  const [propertyTypes, setPropertyTypes] = useState<string[]>(["Cottage"]);

  const [bedrooms, setBedrooms] = useState(1);
  const [doubleBedrooms, setDoubleBedrooms] = useState(0);
  const [singleBedrooms, setSingleBedrooms] = useState(0);
  const [twinBedrooms, setTwinBedrooms] = useState(0);
  const [familyBedrooms, setFamilyBedrooms] = useState(0);
  const [bathrooms, setBathrooms] = useState(1);
  const [ensuiteBathrooms, setEnsuiteBathrooms] = useState(0);
  const [separateToilets, setSeparateToilets] = useState(0);
  const [sleeps, setSleeps] = useState(2);

  const [seaDistance, setSeaDistance] = useState("");
  const [pubDistance, setPubDistance] = useState("");
  const [shopDistance, setShopDistance] = useState("");
  const [seaView, setSeaView] = useState(false);

  const [description, setDescription] = useState("");
  const [bookingDeposit, setBookingDeposit] = useState("100");

  const [holidayTypes, setHolidayTypes] = useState<string[]>([
    "Family holidays",
  ]);

  const [features, setFeatures] = useState<string[]>([]);
  const [poolType, setPoolType] = useState("none");

  const [equineFacilities, setEquineFacilities] = useState<string[]>([]);
  const [fishingFacilities, setFishingFacilities] = useState<string[]>([]);

  const [photos, setPhotos] = useState<File[]>([]);
  const [gasInstalled, setGasInstalled] = useState<boolean | null>(null);
  const [patApplicable, setPatApplicable] = useState<boolean | null>(null);
  const [documentFiles, setDocumentFiles] = useState<Record<string, File | null>>({});
  const [documentExpiryDates, setDocumentExpiryDates] = useState<Record<string, string>>({});

  const [coverIndex, setCoverIndex] = useState(0);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const photoPreviews = useMemo(
    () => photos.map((photo) => URL.createObjectURL(photo)),
    [photos]
  );

  const documentsToShow = [
    ...requiredPropertyDocuments,
    ...(gasInstalled === true
      ? [{ type: "gas_safety_certificate", label: "Gas safety certificate" }]
      : []),
    ...(patApplicable === true
      ? [{ type: "pat_testing", label: "Portable appliance testing (PAT) records" }]
      : []),
    ...(features.includes("Hot tub") ? hotTubDocuments : []),
  ];

  useEffect(() => {
    return () => {
      photoPreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [photoPreviews]);

  function handlePhotos(files: FileList | null) {
    if (!files) return;

    const selected = Array.from(files);

    const valid = selected.filter((file) => {
      if (!file.type.startsWith("image/")) {
        setMessage(`${file.name} is not a valid image.`);
        return false;
      }

      if (file.size > 10 * 1024 * 1024) {
        setMessage(`${file.name} is larger than 10 MB and was not added.`);
        return false;
      }

      return true;
    });

    setPhotos((current) => {
      const combined = [...current, ...valid].slice(0, 20);

      if (current.length + valid.length > 20) {
        setMessage("You can upload a maximum of 20 photos.");
      }

      return combined;
    });
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const updated = current.filter((_, i) => i !== index);

      if (index === coverIndex) {
        setCoverIndex(0);
      } else if (index < coverIndex) {
        setCoverIndex((value) => value - 1);
      }

      return updated;
    });
  }

  async function uploadPropertyDocuments(
    userId: string,
    propertyId: string
  ) {
    for (const document of documentsToShow) {
      const file = documentFiles[document.type];

      if (!file) continue;

      if (file.size > 20 * 1024 * 1024) {
        throw new Error(
          `${document.label}: the selected file is larger than 20 MB. Your property has been saved as a draft.`
        );
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${userId}/${propertyId}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("host-documents")
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type || "application/octet-stream",
        });

      if (uploadError) {
        throw new Error(
          `DOCUMENT UPLOAD FAILED (${document.label}): ${uploadError.message}. Your property has been saved as a draft.`
        );
      }

      const { error: recordError } = await supabase
        .from("host_documents")
        .insert({
          host_id: userId,
          property_id: propertyId,
          document_type: document.type,
          file_url: path,
          status: "pending",
          expiry_date: documentExpiryDates[document.type] || null,
          reviewed_at: null,
          reviewed_by: null,
          notes: null,
        });

      if (recordError) {
        await supabase.storage.from("host-documents").remove([path]);

        throw new Error(
          `DOCUMENT RECORD SAVE FAILED (${document.label}): ${recordError.message}. Your property has been saved as a draft.`
        );
      }
    }
  }

  async function submit() {
    if (saving) return;

    setMessage("");

    if (!name.trim() || !location.trim() || !description.trim()) {
      setMessage("Please enter a property name, location and description.");
      return;
    }

    if (propertyTypes.length === 0) {
      setMessage("Please select at least one property type.");
      return;
    }

    if (bedrooms < 1 || bathrooms < 1 || sleeps < 1) {
      setMessage("Bedrooms, bathrooms and guest capacity must be at least 1.");
      return;
    }

    if (
      !Number.isInteger(ensuiteBathrooms) ||
      ensuiteBathrooms < 0 ||
      ensuiteBathrooms > bedrooms
    ) {
      setMessage(
        "Ensuite bathrooms must be between zero and the total number of bedrooms."
      );
      return;
    }

    const bedroomCounts = [
      doubleBedrooms,
      singleBedrooms,
      twinBedrooms,
      familyBedrooms,
    ];

    if (bedroomCounts.some((value) => !Number.isInteger(value) || value < 0)) {
      setMessage("Bedroom counts must be zero or a positive whole number.");
      return;
    }

    if (bedroomCounts.reduce((total, value) => total + value, 0) > bedrooms) {
      setMessage("The bedroom type counts cannot exceed total bedrooms.");
      return;
    }

    if (!Number.isInteger(separateToilets) || separateToilets < 0) {
      setMessage("Separate toilets must be zero or a positive whole number.");
      return;
    }

    const depositAmount = Number(bookingDeposit);

    if (
      bookingDeposit.trim() === "" ||
      !Number.isFinite(depositAmount) ||
      Math.round(depositAmount * 100) !== depositAmount * 100 ||
      depositAmount < 1 ||
      depositAmount > 100
    ) {
      setMessage(
        "The booking deposit must be between £1 and £100, with no more than two decimal places."
      );
      return;
    }

    function optionalDistance(value: string) {
      if (value.trim() === "") return null;

      const number = Number(value);

      return Number.isFinite(number) && number >= 0 ? number : null;
    }

    for (const [label, value] of [
      ["Sea", seaDistance],
      ["Pub", pubDistance],
      ["Shop", shopDistance],
    ]) {
      if (
        value.trim() !== "" &&
        (!Number.isFinite(Number(value)) || Number(value) < 0)
      ) {
        setMessage(`${label} distance must be a valid number of miles.`);
        return;
      }
    }

    setSaving(true);

    let propertyId: string | null = null;

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw new Error(`LOGIN CHECK FAILED: ${userError.message}`);
      }

      if (!user) {
        setMessage("Please log in before adding a property.");
        navigate("/login");
        return;
      }

      const poolSelected = poolType !== "none";

      const propertyData = {
        owner_id: user.id,
        title: name.trim(),
        description: description.trim(),

        property_type: propertyTypes[0],
        property_types: propertyTypes,

        holiday_park: holidayPark.trim() || null,
        location: location.trim(),

        bedrooms,
        double_bedrooms: doubleBedrooms,
        single_bedrooms: singleBedrooms,
        twin_bedrooms: twinBedrooms,
        family_bedrooms: familyBedrooms,

        bathrooms,
        ensuite_bathrooms: ensuiteBathrooms,
        separate_toilets: separateToilets,
        sleeps,

        sea_distance_miles: optionalDistance(seaDistance),
        pub_distance_miles: optionalDistance(pubDistance),
        shop_distance_miles: optionalDistance(shopDistance),
        sea_view: seaView,

        pet_friendly: holidayTypes.includes("Pet friendly"),
        family_friendly: holidayTypes.includes("Family holidays"),
        equine_friendly: holidayTypes.includes("Equine holidays"),

        has_pool: poolSelected,
        pool_type: poolType,

        has_hot_tub: features.includes("Hot tub"),
        has_gas_supply: gasInstalled,
        pat_testing_applicable: patApplicable,

        has_log_burner:
          features.includes("Log burner") ||
          features.includes("Open fire / wood burner"),

        fireplace:
          features.includes("Log burner") ||
          features.includes("Open fire / wood burner"),

        has_garden:
          features.includes("Garden") ||
          features.includes("Enclosed garden"),

        wifi: features.includes("Wi-Fi"),
        parking: features.includes("Parking"),
        wheelchair_friendly: features.includes("Wheelchair accessible"),

        entertainment: features.includes("Games room"),

        holiday_types: holidayTypes,
        features,
        equine_facilities: equineFacilities,
        fishing_facilities: fishingFacilities,

        booking_deposit_amount: depositAmount,
        status: "draft",
        is_published: false,
      };

      const { data: property, error: propertyError } = await supabase
        .from("properties")
        .insert(propertyData)
        .select("id")
        .single();

      if (propertyError) {
        throw new Error(`PROPERTY SAVE FAILED: ${propertyError.message}`);
      }

      if (!property) {
        throw new Error("PROPERTY SAVE FAILED: No property record was returned.");
      }

      propertyId = property.id;

      if (photos.length > 0) {
        const orderedPhotos = [...photos];
        const coverPhoto = orderedPhotos.splice(coverIndex, 1)[0];

        const uploadOrder = coverPhoto
          ? [coverPhoto, ...orderedPhotos]
          : photos;

        const photoRows: {
          property_id: string;
          owner_id: string;
          storage_path: string;
          public_url: string;
          is_cover: boolean;
          position: number;
        }[] = [];

        const uploadedPaths: string[] = [];

        for (let i = 0; i < uploadOrder.length; i++) {
          const file = uploadOrder[i];
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const path = `${user.id}/${property.id}/${crypto.randomUUID()}-${i}-${safeName}`;

          const { error: uploadError } = await supabase.storage
            .from("property-images")
            .upload(path, file, {
              cacheControl: "3600",
              upsert: false,
              contentType: file.type,
            });

          if (uploadError) {
            if (uploadedPaths.length > 0) {
              await supabase.storage
                .from("property-images")
                .remove(uploadedPaths);
            }

            throw new Error(
              `PHOTO UPLOAD FAILED: ${file.name}. ${uploadError.message}. Your property has been saved as a draft.`
            );
          }

          uploadedPaths.push(path);

          const { data: urlData } = supabase.storage
            .from("property-images")
            .getPublicUrl(path);

          photoRows.push({
            property_id: property.id,
            owner_id: user.id,
            storage_path: path,
            public_url: urlData.publicUrl,
            is_cover: i === 0,
            position: i,
          });
        }

        const { error: photoError } = await supabase
          .from("property_images")
          .insert(photoRows);

        if (photoError) {
          await supabase.storage
            .from("property-images")
            .remove(uploadedPaths);

          throw new Error(
            `PHOTO RECORD SAVE FAILED: ${photoError.message}. Your property has been saved as a draft.`
          );
        }

        const { error: coverError } = await supabase
          .from("properties")
          .update({
            cover_image_url: photoRows[0].public_url,
          })
          .eq("id", property.id)
          .eq("owner_id", user.id);

        if (coverError) {
          throw new Error(
            `COVER PHOTO SAVE FAILED: ${coverError.message}. Your property and photo records have been saved as a draft.`
          );
        }
      }

      await uploadPropertyDocuments(user.id, property.id);

      navigate(`/property-extras/${property.id}`);
    } catch (error) {
      console.error("ADD PROPERTY ERROR:", error);

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Something went wrong while saving your property.";

      setMessage(
        propertyId
          ? `${errorMessage} Property reference: ${propertyId}`
          : errorMessage
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        background: "#f7f9f7",
        minHeight: "100vh",
        padding: "32px 16px 60px",
      }}
    >
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <div style={{ marginBottom: 28 }}>
          <p style={{ color: green, fontWeight: 700, marginBottom: 8 }}>
            STATIC HOLIDAYS · OWNER AREA
          </p>

          <h1
            style={{
              fontSize: "clamp(28px, 5vw, 38px)",
              color: green,
              margin: "0 0 10px",
            }}
          >
            Add your holiday property
          </h1>

          <p style={{ color: "#6b7280", lineHeight: 1.6, margin: 0 }}>
            Tell guests what makes your property special. You can save your
            property as a draft at any time.
          </p>

          <div
            style={{
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              borderRadius: 10,
              padding: 16,
              marginTop: 18,
              color: "#9a3412",
              lineHeight: 1.6,
            }}
          >
            <strong>Important: Compliance approval is required before publication.</strong>
            <p style={{ margin: "6px 0 0" }}>
              Your property will NOT go live on Static Holidays until all
              required safety, insurance and ownership documents have been
              uploaded and approved by our administration team. Saving your
              property does not publish it.
            </p>
          </div>
        </div>

        {message && (
          <div
            role="alert"
            style={{
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              color: "#9a3412",
              padding: 14,
              borderRadius: 8,
              marginBottom: 20,
              overflowWrap: "anywhere",
            }}
          >
            {message}
          </div>
        )}

        <Section
          title="1. Property details"
          description="Give your holiday accommodation a name and introduce it to guests."
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 18,
            }}
          >
            <div>
              <label style={labelStyle}>Property name *</label>
              <input
                style={inputStyle}
                placeholder="e.g. Willow Cottage"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>Holiday park (if applicable)</label>
              <input
                style={inputStyle}
                placeholder="Holiday park name"
                value={holidayPark}
                onChange={(e) => setHolidayPark(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>
                Non-refundable booking deposit (£)
              </label>
              <input
                style={inputStyle}
                type="number"
                min="1"
                max="100"
                step="0.01"
                value={bookingDeposit}
                onChange={(e) => setBookingDeposit(e.target.value)}
              />
              <p style={{ color: "#6b7280", fontSize: 12, marginTop: 6 }}>
                Choose an amount between £1 and £100. This is the part-payment
                guests pay when booking and is non-refundable.
              </p>
            </div>
          </div>

          <div style={{ marginTop: 22 }}>
            <label style={labelStyle}>Property types *</label>
            <p style={{ color: "#6b7280", fontSize: 13 }}>
              Select all the types that describe your property.
            </p>
            <CheckboxGrid
              options={propertyTypeOptions}
              values={propertyTypes}
              setter={setPropertyTypes}
            />
          </div>

          <div style={{ marginTop: 22 }}>
            <label style={labelStyle}>Property description *</label>
            <textarea
              style={{ ...inputStyle, minHeight: 140, resize: "vertical" }}
              placeholder="Describe the accommodation, surrounding area, nearby attractions and what guests will love about staying here..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </Section>

        <Section
          title="2. Rooms and space"
          description="Tell guests how many bedrooms and bathrooms your property has."
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 14,
            }}
          >
            {[
              { label: "Total bedrooms", value: bedrooms, set: setBedrooms },
              { label: "Double bedrooms", value: doubleBedrooms, set: setDoubleBedrooms },
              { label: "Single bedrooms", value: singleBedrooms, set: setSingleBedrooms },
              { label: "Twin bedrooms", value: twinBedrooms, set: setTwinBedrooms },
              { label: "Family bedrooms", value: familyBedrooms, set: setFamilyBedrooms },
              { label: "Bathrooms", value: bathrooms, set: setBathrooms },
              { label: "Ensuite bathrooms", value: ensuiteBathrooms, set: setEnsuiteBathrooms },
              { label: "Separate toilets", value: separateToilets, set: setSeparateToilets },
              { label: "Sleeps", value: sleeps, set: setSleeps },
            ].map((item) => (
              <div key={item.label}>
                <label style={labelStyle}>{item.label}</label>
                <input
                  style={inputStyle}
                  type="number"
                  min="0"
                  max="100"
                  value={item.value}
                  onChange={(e) =>
                    item.set(Math.max(0, Number(e.target.value)))
                  }
                />
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="3. Who is your property suitable for?"
          description="Select all the types of holidays you welcome."
        >
          <CheckboxGrid
            options={holidayOptions}
            values={holidayTypes}
            setter={setHolidayTypes}
          />
        </Section>

        <Section
          title="4. Facilities and features"
          description="Help guests find the features that matter most to them."
        >
          <CheckboxGrid
            options={featureOptions}
            values={features}
            setter={setFeatures}
          />

          <div style={{ marginTop: 24 }}>
            <label style={labelStyle}>Swimming pool</label>
            <select
              style={inputStyle}
              value={poolType}
              onChange={(e) => setPoolType(e.target.value)}
            >
              <option value="none">No swimming pool</option>
              <option value="private">Private swimming pool</option>
              <option value="shared">Shared swimming pool</option>
              <option value="indoor">Indoor swimming pool</option>
              <option value="outdoor">Outdoor swimming pool</option>
            </select>

            <p style={{ color: "#6b7280", fontSize: 12, marginTop: 6 }}>
              Your selected pool type will be saved with your property.
            </p>
          </div>
        </Section>

        <Section
          title="5. Location and nearby places"
          description="Tell guests about the surrounding area and nearby attractions."
        >
          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Sea views</label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: 12,
                border: "1px solid #e5e7eb",
                borderRadius: 8,
              }}
            >
              <input
                type="checkbox"
                checked={seaView}
                onChange={(e) => setSeaView(e.target.checked)}
              />
              <span>My property has sea views</span>
            </label>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 16,
            }}
          >
            {[
              { label: "Distance to sea (miles)", value: seaDistance, set: setSeaDistance },
              { label: "Distance to nearest pub (miles)", value: pubDistance, set: setPubDistance },
              { label: "Distance to nearest shop (miles)", value: shopDistance, set: setShopDistance },
            ].map((item) => (
              <div key={item.label}>
                <label style={labelStyle}>{item.label}</label>
                <input
                  style={inputStyle}
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="e.g. 1.5"
                  value={item.value}
                  onChange={(e) => item.set(e.target.value)}
                />
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="6. Equine facilities"
          description="Make your property easier to discover for guests travelling with horses."
        >
          <CheckboxGrid
            options={equineOptions}
            values={equineFacilities}
            setter={setEquineFacilities}
          />
        </Section>

        <Section
          title="7. Fishing facilities"
          description="Let guests know whether fishing is available at your property or nearby."
        >
          <CheckboxGrid
            options={fishingOptions}
            values={fishingFacilities}
            setter={setFishingFacilities}
          />
        </Section>

        <Section
          title="8. Property photographs"
          description="Add up to 20 images. Images must be 10 MB or smaller each. Choose a cover photo to appear first."
        >
          <label
            style={{
              display: "block",
              padding: "28px 16px",
              textAlign: "center",
              border: "2px dashed #9ca3af",
              borderRadius: 10,
              background: "#f9fafb",
              cursor: "pointer",
            }}
          >
            <span style={{ display: "block", fontSize: 30, marginBottom: 8 }}>
              📷
            </span>
            <strong>Choose property photos</strong>
            <span
              style={{
                display: "block",
                color: "#6b7280",
                fontSize: 13,
                marginTop: 6,
              }}
            >
              Select multiple photos from your phone or computer
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                handlePhotos(e.target.files);
                e.currentTarget.value = "";
              }}
              style={{
                display: "block",
                margin: "14px auto 0",
                maxWidth: "100%",
              }}
            />
          </label>

          {photos.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <p style={{ fontSize: 14, color: "#374151" }}>
                {photos.length} photo{photos.length === 1 ? "" : "s"} selected.
                Choose which photo should be the cover.
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                  gap: 12,
                }}
              >
                {photos.map((photo, index) => (
                  <div
                    key={`${photo.name}-${photo.lastModified}-${index}`}
                    style={{
                      border: "1px solid #e5e7eb",
                      borderRadius: 9,
                      padding: 8,
                      minWidth: 0,
                    }}
                  >
                    <img
                      src={photoPreviews[index]}
                      alt={photo.name}
                      style={{
                        width: "100%",
                        height: 110,
                        objectFit: "cover",
                        borderRadius: 6,
                      }}
                    />

                    <p style={{ fontSize: 12, overflowWrap: "anywhere" }}>
                      {photo.name}
                    </p>

                    <label
                      style={{
                        display: "flex",
                        gap: 6,
                        alignItems: "center",
                        fontSize: 12,
                      }}
                    >
                      <input
                        type="radio"
                        name="coverPhoto"
                        checked={coverIndex === index}
                        onChange={() => setCoverIndex(index)}
                      />
                      Cover photo
                    </label>

                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      style={{
                        marginTop: 8,
                        border: 0,
                        background: "#fee2e2",
                        color: "#991b1b",
                        borderRadius: 5,
                        padding: "6px 9px",
                        cursor: "pointer",
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>

        <Section
          title="9. Safety and compliance documents"
          description="You can save your property as a draft without uploading these today. Required documents must be uploaded and approved before your property can go live."
        >
          <div style={{ marginBottom: 22 }}>
            <p style={labelStyle}>Does the property have a gas supply?</p>
            <div style={{ display: "flex", gap: 24 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="radio"
                  name="gasInstalled"
                  checked={gasInstalled === true}
                  onChange={() => setGasInstalled(true)}
                />
                Yes
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="radio"
                  name="gasInstalled"
                  checked={gasInstalled === false}
                  onChange={() => setGasInstalled(false)}
                />
                No
              </label>
            </div>
          </div>

          <div style={{ marginBottom: 24 }}>
            <p style={labelStyle}>Does the property require PAT testing?</p>
            <div style={{ display: "flex", gap: 24 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="radio"
                  name="patApplicable"
                  checked={patApplicable === true}
                  onChange={() => setPatApplicable(true)}
                />
                Yes
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="radio"
                  name="patApplicable"
                  checked={patApplicable === false}
                  onChange={() => setPatApplicable(false)}
                />
                No
              </label>
            </div>
          </div>

          <div
            style={{
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
              borderRadius: 9,
              padding: 14,
              marginBottom: 20,
              fontSize: 13,
              color: "#4b5563",
            }}
          >
            Upload the documents you already have. You can leave any of these
            blank and save your property as a draft. You will need to complete
            the required documents before submitting for approval.
          </div>

          {documentsToShow.map((document) => (
            <div
              key={document.type}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                padding: 16,
                marginBottom: 14,
              }}
            >
              <label style={labelStyle}>{document.label}</label>

              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(event) =>
                  setDocumentFiles((current) => ({
                    ...current,
                    [document.type]: event.target.files?.[0] ?? null,
                  }))
                }
                style={{ display: "block", width: "100%", fontSize: 13 }}
              />

              {documentFiles[document.type] && (
                <p
                  style={{
                    color: "#166534",
                    fontSize: 13,
                    margin: "8px 0",
                    overflowWrap: "anywhere",
                  }}
                >
                  Selected: {documentFiles[document.type]?.name}
                </p>
              )}

              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  color: "#4b5563",
                  marginTop: 12,
                }}
              >
                Expiry date, if applicable
                <input
                  type="date"
                  value={documentExpiryDates[document.type] ?? ""}
                  onChange={(event) =>
                    setDocumentExpiryDates((current) => ({
                      ...current,
                      [document.type]: event.target.value,
                    }))
                  }
                  style={{
                    ...inputStyle,
                    marginTop: 6,
                    maxWidth: 300,
                  }}
                />
              </label>
            </div>
          ))}
        </Section>

        <Section
          title="10. Property location"
          description="Enter the address or nearest town. Guests should only see the exact address if you choose to publish it."
        >
          <label style={labelStyle}>Address, town or postcode *</label>
          <input
            style={inputStyle}
            placeholder="e.g. Minehead, Somerset"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />

          {location.trim() && (
            <div style={{ marginTop: 16 }}>
              <iframe
                title="Google Maps property location preview"
                src={`https://www.google.com/maps?q=${encodeURIComponent(location)}&output=embed`}
                width="100%"
                height="300"
                style={{ border: 0, borderRadius: 10 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-block",
                  marginTop: 10,
                  color: green,
                  fontWeight: 600,
                }}
              >
                Check location in Google Maps ↗
              </a>
            </div>
          )}
        </Section>

        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: 14,
            padding: 20,
          }}
        >
          <p
            style={{
              fontSize: 13,
              color: "#6b7280",
              lineHeight: 1.6,
            }}
          >
            Your listing will be saved as a draft. Documents you upload will
            be sent for administrator review. Your property cannot go live
            until the required documents and the property itself are approved.
          </p>

          <button
            type="button"
            onClick={submit}
            disabled={saving}
            style={{
              width: "100%",
              padding: "15px 20px",
              border: 0,
              borderRadius: 9,
              background: saving ? "#6b7280" : green,
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 16,
              cursor: saving ? "wait" : "pointer",
            }}
          >
            {saving ? "Saving property, photos and documents..." : "Save Property & Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}

