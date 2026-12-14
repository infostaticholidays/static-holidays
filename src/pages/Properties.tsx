
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Property = {
  id: string;
  title: string | null;
  membership_tier?: "elite" | "super" | "host" | null;
  description?: string | null;
  location: string | null;
  address?: string | null;
  postcode?: string | null;
  price_per_night?: number | null;
  nightly_price?: number | null;
  images?: string | null;
  cover_image_url?: string | null;
  featured?: boolean | null;
  has_pool?: boolean;
  pet_friendly?: boolean;
  has_hot_tub?: boolean;
  sea_view?: boolean;
  parking?: boolean;
  wifi?: boolean;
  family_friendly?: boolean;
  sleeps?: number | null;
  features?: string[];
  holiday_types?: string[];
  is_published?: boolean;
  status?: string;
};

type Promotion = {
  property_id: string;
  starts_at: string;
  expires_at: string;
};

const featureOptions = [
  "dogs welcome",
  "cottages",
  "log burner",
  "hot tub",
  "swimming pool",
  "garden",
  "parking",
  "wi-fi",
  "sea view",
  "wheelchair accessible",
  "bbq",
  "fire pit",
  "cot and highchair",
  "enclosed garden",
  "private outdoor space",
  "games room",
  "ev charging",
  "rural location",
  "equine facilities",
];

const featureSlugs: Record<string, string> = {
  "dogs welcome": "dog-friendly",
  cottages: "cottages",
  "hot tub": "hot-tub",
  "equine facilities": "equine",
};

const slugToFeature: Record<string, string> = {
  "dog-friendly": "dogs welcome",
  cottages: "cottages",
  "hot-tub": "hot tub",
  equine: "equine facilities",
};

function normalise(value: string) {
  return value.toLowerCase().replace(/[_-]+/g, " ").trim();
}

function getStoredFeatures(property: Property): string[] {
  return [
    ...(Array.isArray(property.features) ? property.features : []),
    ...(Array.isArray(property.holiday_types) ? property.holiday_types : []),
  ].map(normalise);
}

function matchesPropertyFeature(
  property: Property,
  feature: string
): boolean {
  const flags: Record<string, boolean | undefined> = {
    "dogs welcome": property.pet_friendly,
    "hot tub": property.has_hot_tub,
    "swimming pool": property.has_pool,
    "sea view": property.sea_view,
    parking: property.parking,
    "wi-fi": property.wifi,
  };

  if (flags[feature] === true) return true;

  const aliases: Record<string, string[]> = {
    "dogs welcome": [
      "dogs welcome",
      "dog friendly",
      "pet friendly",
      "pets welcome",
      "dogs allowed",
    ],
    cottages: ["cottage", "cottages", "holiday cottage", "country cottage"],
    "log burner": ["log burner", "wood burner"],
    "hot tub": ["hot tub", "jacuzzi"],
    "swimming pool": ["swimming pool", "pool"],
    garden: ["garden"],
    parking: ["parking"],
    "wi-fi": ["wi-fi", "wifi", "wi fi"],
    "sea view": ["sea view", "ocean view"],
    "wheelchair accessible": [
      "wheelchair accessible",
      "wheelchair access",
    ],
    bbq: ["bbq", "barbecue"],
    "fire pit": ["fire pit"],
    "cot and highchair": ["cot and highchair", "cot", "highchair"],
    "enclosed garden": ["enclosed garden"],
    "private outdoor space": ["private outdoor space", "private patio"],
    "games room": ["games room", "game room"],
    "ev charging": ["ev charging", "electric vehicle charging"],
    "rural location": ["rural location", "countryside"],
    "equine facilities": [
      "equine facilities",
      "equine friendly",
      "horse friendly",
      "equestrian",
      "stables",
    ],
  };

  const storedFeatures = getStoredFeatures(property);
  const possibleMatches = aliases[feature] ?? [feature];

  return possibleMatches.some((alias) =>
    storedFeatures.includes(normalise(alias))
  );
}

function getFeatureFromSlug(slug: string): string {
  return slugToFeature[normalise(slug)] ?? normalise(slug);
}

function getSlugFromFeature(feature: string): string {
  return featureSlugs[feature] ?? feature.replace(/\s+/g, "-");
}

function getSearchText(property: Property): string {
  return [
    property.title,
    property.location,
    property.description,
    property.address,
    property.postcode,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function Properties() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [showGuestPicker, setShowGuestPicker] = useState(false);

  const totalGuests = adults + children;

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);

    setSearch(params.get("destination") || "");
    setAdults(Math.max(1, Number(params.get("adults") || 1)));
    setChildren(Math.max(0, Number(params.get("children") || 0)));
    setInfants(Math.max(0, Number(params.get("infants") || 0)));
    setCheckIn(params.get("checkIn") || "");
    setCheckOut(params.get("checkOut") || "");

    const featureParams = [
      ...params.getAll("feature"),
      ...params.getAll("features").flatMap((value) => value.split(",")),
    ];

    const features = featureParams
      .map((value) => getFeatureFromSlug(value))
      .filter((value) => featureOptions.includes(value));

    setSelectedFeatures([...new Set(features)]);
  }, [location.search]);

  useEffect(() => {
    let active = true;

    async function fetchProperties() {
      setLoading(true);

      let query = supabase
        .from("properties")
        .select("*")
        .eq("is_published", true)
        .eq("status", "published");

      if (location.pathname === "/my-properties") {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          console.error("Could not identify the logged-in owner:", userError);
          if (active) {
            setProperties([]);
            setLoading(false);
          }
          return;
        }

        query = query.eq("owner_id", user.id);
      }

      const { data, error } = await query;

      if (!active) return;

      if (error) {
        console.error("Could not load properties:", error);
        setProperties([]);
      } else {
        const membershipByProperty = new Map<
          string,
          "elite" | "super" | "host"
        >();

        if (location.pathname !== "/my-properties") {
          const { data: membershipData, error: membershipError } =
            await supabase.rpc("get_public_property_membership_tiers");

          if (membershipError) {
            console.error(
              "Could not load membership priorities:",
              membershipError
            );
          } else {
            (membershipData || []).forEach((item) => {
              membershipByProperty.set(
                item.property_id,
                item.membership_tier
              );
            });
          }
        }

        let promotedPropertyIds = new Set<string>();

        if (location.pathname !== "/my-properties") {
          const { data: promotionData, error: promotionError } =
            await supabase.rpc("get_public_active_property_promotions");

          if (promotionError) {
            console.error(
              "Could not load active property promotions:",
              promotionError
            );
          } else {
            const activePromotions = (promotionData || []) as Promotion[];

            promotedPropertyIds = new Set(
              activePromotions
                .filter(
                  (promotion) =>
                    promotion.property_id &&
                    promotion.starts_at &&
                    promotion.expires_at &&
                    new Date(promotion.starts_at).getTime() <= Date.now() &&
                    new Date(promotion.expires_at).getTime() > Date.now()
                )
                .map((promotion) => promotion.property_id)
            );
          }
        }

        const rankedProperties = ((data || []) as Property[]).map(
          (property) => ({
            ...property,
            membership_tier:
              membershipByProperty.get(property.id) ?? "host",
            featured:
              location.pathname === "/my-properties"
                ? Boolean(property.featured)
                : promotedPropertyIds.has(property.id),
          })
        );

        const tierOrder = {
          elite: 0,
          super: 1,
          host: 2,
        };

        rankedProperties.sort((a, b) => {
          const tierDifference =
            tierOrder[a.membership_tier ?? "host"] -
            tierOrder[b.membership_tier ?? "host"];

          if (tierDifference !== 0) {
            return tierDifference;
          }

          const aPromoted = promotedPropertyIds.has(a.id);
          const bPromoted = promotedPropertyIds.has(b.id);

          return Number(bPromoted) - Number(aPromoted);
        });

        setProperties(rankedProperties);
      }

      setLoading(false);
    }

    fetchProperties();

    return () => {
      active = false;
    };
  }, [location.pathname]);

  function toggleFavorite(id: string) {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  const filteredProperties = properties.filter((property) => {
    const term = search.trim().toLowerCase();

    const matchesSearch =
      !term || getSearchText(property).includes(term);

    const capacity = Number(property.sleeps || 0);
    const matchesGuests = capacity >= totalGuests;

    const matchesFeatures = selectedFeatures.every((feature) =>
      matchesPropertyFeature(property, feature)
    );

    return matchesSearch && matchesGuests && matchesFeatures;
  });

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (checkIn && checkOut && checkOut <= checkIn) {
      alert("Check-out must be after check-in.");
      return;
    }

    const params = new URLSearchParams();

    if (search.trim()) params.set("destination", search.trim());
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);

    params.set("adults", String(adults));
    params.set("children", String(children));
    params.set("infants", String(infants));

    if (selectedFeatures.length > 0) {
      params.set(
        "features",
        selectedFeatures.map(getSlugFromFeature).join(",")
      );
    }

    navigate(`/properties?${params.toString()}`);
    setShowGuestPicker(false);
  }

  function clearFilters() {
    setSearch("");
    setAdults(1);
    setChildren(0);
    setInfants(0);
    setCheckIn("");
    setCheckOut("");
    setSelectedFeatures([]);
    setShowGuestPicker(false);
    navigate("/properties");
  }

  function toggleFeature(feature: string, checked: boolean) {
    setSelectedFeatures((current) =>
      checked
        ? [...current, feature]
        : current.filter((item) => item !== feature)
    );
  }

  const activeFilterCount =
    selectedFeatures.length +
    (search.trim() ? 1 : 0) +
    (totalGuests > 1 || infants > 0 ? 1 : 0);

  const today = new Date().toLocaleDateString("en-CA");

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8faf8",
        color: "#172b21",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <header
        style={{
          padding: "20px 24px",
          background: "#ffffff",
          borderBottom: "1px solid #e3ebe4",
        }}
      >
        <div
          style={{
            maxWidth: "1240px",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Link
            to="/"
            aria-label="Static Holidays homepage"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              color: "#153e2a",
              textDecoration: "none",
              fontWeight: 800,
              fontSize: "22px",
            }}
          >
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: "38px",
                height: "38px",
                borderRadius: "12px",
                background: "#17643b",
                color: "#ffffff",
                fontSize: "24px",
              }}
            >
              ⌂
            </span>
            Static Holidays
          </Link>

          <Link
            to="/"
            style={{
              color: "#17643b",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            ← Home
          </Link>
        </div>
      </header>

      <section
        style={{
          padding: "54px 24px 40px",
          textAlign: "center",
          background: "linear-gradient(180deg, #eff8f0 0%, #ffffff 100%)",
        }}
      >
        <p
          style={{
            color: "#287447",
            fontWeight: 700,
            letterSpacing: "2px",
            fontSize: "12px",
          }}
        >
          YOUR NEXT UK GETAWAY
        </p>

        <h1
          style={{
            fontSize: "clamp(32px, 5vw, 50px)",
            lineHeight: 1.12,
            letterSpacing: "-1px",
            margin: "14px auto",
            maxWidth: "760px",
            color: "#153e2a",
          }}
        >
          Find your perfect holiday stay
        </h1>

        <p
          style={{
            maxWidth: "620px",
            margin: "0 auto",
            lineHeight: 1.7,
            color: "#607166",
            fontSize: "17px",
          }}
        >
          Discover welcoming holiday homes, coastal escapes, caravans and
          lodges for your next UK getaway.
        </p>

        <form
          onSubmit={handleSearch}
          style={{
            maxWidth: "1000px",
            margin: "30px auto 0",
            padding: "14px",
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            background: "#ffffff",
            border: "1px solid #e1e9e2",
            borderRadius: "18px",
            boxShadow: "0 12px 36px rgba(21, 62, 42, 0.08)",
            textAlign: "left",
          }}
        >
          <label
            style={{
              flex: "2 1 200px",
              color: "#315d43",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Destination
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Where would you like to go?"
              style={{
                display: "block",
                boxSizing: "border-box",
                width: "100%",
                marginTop: "7px",
                padding: "13px",
                border: "1px solid #d5e5d8",
                borderRadius: "12px",
                fontFamily: "inherit",
                fontSize: "14px",
                color: "#243b2d",
              }}
            />
          </label>

          <label
            style={{
              flex: "1 1 140px",
              color: "#315d43",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Check-in
            <input
              type="date"
              min={today}
              value={checkIn}
              onChange={(event) => {
                const nextDate = event.target.value;
                setCheckIn(nextDate);

                if (checkOut && nextDate && checkOut <= nextDate) {
                  setCheckOut("");
                }
              }}
              style={{
                display: "block",
                boxSizing: "border-box",
                width: "100%",
                marginTop: "7px",
                padding: "13px",
                border: "1px solid #d5e5d8",
                borderRadius: "12px",
                fontFamily: "inherit",
                fontSize: "14px",
                color: "#243b2d",
              }}
            />
          </label>

          <label
            style={{
              flex: "1 1 140px",
              color: "#315d43",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Check-out
            <input
              type="date"
              min={checkIn || today}
              value={checkOut}
              onChange={(event) => setCheckOut(event.target.value)}
              style={{
                display: "block",
                boxSizing: "border-box",
                width: "100%",
                marginTop: "7px",
                padding: "13px",
                border: "1px solid #d5e5d8",
                borderRadius: "12px",
                fontFamily: "inherit",
                fontSize: "14px",
                color: "#243b2d",
              }}
            />
          </label>

          <div
            style={{
              flex: "1 1 170px",
              position: "relative",
              color: "#315d43",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Guests

            <button
              type="button"
              onClick={() => setShowGuestPicker((open) => !open)}
              style={{
                display: "block",
                boxSizing: "border-box",
                width: "100%",
                marginTop: "7px",
                padding: "13px",
                border: "1px solid #d5e5d8",
                borderRadius: "12px",
                background: "#ffffff",
                textAlign: "left",
                fontFamily: "inherit",
                fontSize: "14px",
                color: "#243b2d",
                cursor: "pointer",
              }}
            >
              {`${adults} adults, ${children} children, ${infants} infants`}
            </button>

            {showGuestPicker && (
              <div
                style={{
                  position: "absolute",
                  top: "100%",
                  right: 0,
                  zIndex: 20,
                  width: "270px",
                  maxWidth: "85vw",
                  marginTop: "8px",
                  padding: "18px",
                  background: "#ffffff",
                  border: "1px solid #dce7de",
                  borderRadius: "14px",
                  boxShadow: "0 12px 30px rgba(0,0,0,0.12)",
                }}
              >
                {[
                  {
                    label: "Adults",
                    description: "18 years and over",
                    value: adults,
                    setter: setAdults,
                    minimum: 1,
                  },
                  {
                    label: "Children",
                    description: "2–17 years",
                    value: children,
                    setter: setChildren,
                    minimum: 0,
                  },
                  {
                    label: "Infants",
                    description: "Under 2 years",
                    value: infants,
                    setter: setInfants,
                    minimum: 0,
                  },
                ].map((guest) => (
                  <div
                    key={guest.label}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px 0",
                      borderBottom: "1px solid #edf1ed",
                    }}
                  >
                    <div>
                      <strong style={{ display: "block", color: "#153e2a" }}>
                        {guest.label}
                      </strong>
                      <span style={{ fontSize: "12px", color: "#718078" }}>
                        {guest.description}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                      }}
                    >
                      <button
                        type="button"
                        disabled={guest.value <= guest.minimum}
                        onClick={() =>
                          guest.setter(
                            Math.max(guest.minimum, guest.value - 1)
                          )
                        }
                        style={{
                          width: "30px",
                          height: "30px",
                          borderRadius: "50%",
                          border: "1px solid #cbd5ce",
                          background: "#ffffff",
                          color: "#17643b",
                          cursor: "pointer",
                        }}
                      >
                        −
                      </button>

                      <strong style={{ minWidth: "15px", textAlign: "center" }}>
                        {guest.value}
                      </strong>

                      <button
                        type="button"
                        disabled={adults + children + infants >= 30}
                        onClick={() => guest.setter(guest.value + 1)}
                        style={{
                          width: "30px",
                          height: "30px",
                          borderRadius: "50%",
                          border: "1px solid #17643b",
                          background: "#ffffff",
                          color: "#17643b",
                          cursor: "pointer",
                        }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => setShowGuestPicker(false)}
                  style={{
                    width: "100%",
                    marginTop: "14px",
                    padding: "10px",
                    border: 0,
                    borderRadius: "8px",
                    background: "#17643b",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Done
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            style={{
              alignSelf: "end",
              flex: "1 1 130px",
              padding: "14px 20px",
              border: 0,
              borderRadius: "10px",
              background: "#17643b",
              color: "#ffffff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Search stays
          </button>
        </form>

        <div
          style={{
            maxWidth: "1000px",
            margin: "12px auto 0",
            textAlign: "left",
          }}
        >
          <button
            type="button"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((open) => !open)}
            style={{
              padding: "10px 14px",
              border: "1px solid #dce7de",
              borderRadius: "10px",
              background: "#ffffff",
              color: "#17643b",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            More filters{" "}
            {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}{" "}
            {showFilters ? "▲" : "▼"}
          </button>

          {showFilters && (
            <div
              style={{
                marginTop: "12px",
                padding: "20px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "16px",
                background: "#ffffff",
                border: "1px solid #e1e9e2",
                borderRadius: "14px",
                textAlign: "left",
              }}
            >
              {featureOptions.map((feature) => (
                <label
                  key={feature}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "9px",
                    color: "#315d43",
                    cursor: "pointer",
                    textTransform: "capitalize",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedFeatures.includes(feature)}
                    onChange={(event) =>
                      toggleFeature(feature, event.target.checked)
                    }
                  />
                  {feature}
                </label>
              ))}

              <button
                type="button"
                onClick={clearFilters}
                style={{
                  padding: "10px",
                  border: "1px solid #dce7de",
                  borderRadius: "8px",
                  background: "#f8faf8",
                  color: "#17643b",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>
      </section>

      <section
        id="property-list"
        style={{
          maxWidth: "1240px",
          margin: "0 auto",
          padding: "32px 24px 72px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "end",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "24px",
          }}
        >
          <div>
            <p
              style={{
                color: "#287447",
                fontWeight: 700,
                fontSize: "12px",
                letterSpacing: "1.5px",
              }}
            >
              FIND YOUR SOMEWHERE
            </p>
            <h2
              style={{
                fontSize: "30px",
                color: "#153e2a",
                margin: "8px 0",
              }}
            >
              Explore holiday stays
            </h2>
          </div>

          {!loading && (
            <p style={{ color: "#718078" }}>
              {filteredProperties.length}{" "}
              {filteredProperties.length === 1 ? "stay" : "stays"} found
            </p>
          )}
        </div>

        {loading ? (
          <p style={{ padding: "40px 0", color: "#607166" }}>
            Finding holiday stays...
          </p>
        ) : filteredProperties.length === 0 ? (
          <div
            style={{
              padding: "40px 24px",
              textAlign: "center",
              background: "#ffffff",
              border: "1px solid #e1e9e2",
              borderRadius: "16px",
            }}
          >
            <h3 style={{ color: "#153e2a" }}>
              No stays match those filters
            </h3>
            <p style={{ color: "#607166" }}>
              Try another destination or clear some filters.
            </p>
            <button
              onClick={clearFilters}
              style={{
                padding: "12px 18px",
                background: "#17643b",
                color: "#ffffff",
                border: 0,
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 290px), 1fr))",
              gap: "24px",
            }}
          >
            {filteredProperties.map((property) => {
              const id = String(property.id);
              const imageUrl =
                property.cover_image_url ||
                property.images?.split(",")[0]?.trim() ||
                "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80";

              return (
                <article
                  key={id}
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e6ece7",
                    borderRadius: "18px",
                    overflow: "hidden",
                    boxShadow: "0 6px 24px rgba(21, 62, 42, 0.06)",
                  }}
                >
                  <div style={{ position: "relative" }}>
                    <img
                      src={imageUrl}
                      alt={property.title || "Holiday accommodation"}
                      loading="lazy"
                      style={{
                        width: "100%",
                        height: "230px",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />

                    {(property.featured ||
                      property.membership_tier === "elite" ||
                      property.membership_tier === "super") && (
                      <img
                        src={
                          property.featured
                            ? property.membership_tier === "elite"
                              ? "/elite-host-featured.png.png"
                              : property.membership_tier === "super"
                                ? "/super-host-featured.png.png"
                                : "/host-free-featured.png.png"
                            : property.membership_tier === "elite"
                              ? "/static-holidays-elite-host%20(1).png"
                              : "/static-holidays-super-host%20(1).png"
                        }
                        alt={`${property.membership_tier} ${
                          property.featured ? "featured " : ""
                        }membership badge`}
                        style={{
                          position: "absolute",
                          top: "10px",
                          right: "10px",
                          width: "105px",
                          height: "105px",
                          objectFit: "contain",
                          zIndex: 2,
                          pointerEvents: "none",
                        }}
                      />
                    )}
                  </div>

                  <div style={{ padding: "22px" }}>
                    <h3
                      style={{
                        color: "#153e2a",
                        fontSize: "21px",
                        margin: "0 0 10px",
                      }}
                    >
                      {property.title || "Holiday stay"}
                    </h3>

                    <p
                      style={{
                        color: "#718078",
                        margin: "0 0 18px",
                      }}
                    >
                      📍 {property.location || "United Kingdom"}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/property/${id}`, {
                          state: {
                            checkIn,
                            checkOut,
                            guests: String(totalGuests),
                            adults,
                            children,
                            infants,
                          },
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "14px",
                        border: 0,
                        borderRadius: "10px",
                        background: "#17643b",
                        color: "#ffffff",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      View property
                    </button>

                    <button
                      onClick={() => toggleFavorite(id)}
                      aria-pressed={favorites.includes(id)}
                      style={{
                        width: "100%",
                        marginTop: "10px",
                        padding: "12px",
                        border: "1px solid #dce7de",
                        borderRadius: "10px",
                        background: favorites.includes(id)
                          ? "#fef2f2"
                          : "#ffffff",
                        color: favorites.includes(id)
                          ? "#b91c1c"
                          : "#315d43",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {favorites.includes(id)
                        ? "♥ Remove favourite"
                        : "♡ Add to favourites"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
