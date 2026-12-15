

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

const green = "#176b50";
const darkGreen = "#124936";
const sage = "#f3f7f2";
const muted = "#68766e";
const border = "#e5ebe5";

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: `1px solid ${border}`,
  borderRadius: 18,
  padding: 24,
  boxShadow: "0 5px 20px rgba(24, 65, 43, 0.04)",
};

const buttonStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "11px 18px",
  background: green,
  color: "#ffffff",
  border: "none",
  borderRadius: 10,
  textDecoration: "none",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
};

export default function Account() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [favourites, setFavourites] = useState<any[]>([]);
  const [trip, setTrip] = useState<any>(null);
  const [upcomingTrips, setUpcomingTrips] = useState<any[]>([]);
  const [previousTrips, setPreviousTrips] = useState<any[]>([]);
  const [declinedBookings, setDeclinedBookings] = useState<any[]>([]);
  const [timeLeft, setTimeLeft] = useState("");
  const [reviews, setReviews] = useState<any[]>([]);
  const [hostReviews, setHostReviews] = useState<any[]>([]);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [loading, setLoading] = useState(true);
  const [newsletterSaving, setNewsletterSaving] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  
const [idSubmission, setIdSubmission] = useState<any>(null);
const [idFile, setIdFile] = useState<File | null>(null);
const [idUploading, setIdUploading] = useState(false);


const [profileForm, setProfileForm] = useState({
  full_name: "",
  phone: "",
  address: "",
});

  const navigate = useNavigate();
  useEffect(() => {
    loadAccount().catch((error) => {
      console.error("Failed to load account:", error);
      setLoading(false);
    });
  }, []);
  async function loadAccount() {
    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        navigate("/");
        return;
      }

      setUser(user);
      console.log("Signed-in guest ID:", user.id);

    
const { data: profileData, error } = await supabase
  .from("profiles")
  .select("*")
  .eq("id", user.id)
  .single();

if (error) {
  console.error("Could not load profile:", error);
  alert("We couldn't load your account profile. Please check the browser console.");
  return;
}


      setProfile(profileData);
      
const { data: verificationData, error: verificationError } =
  await supabase
    .from("identity_verifications")
    .select("id, document_path, status, submitted_at")
    .eq("user_id", user.id)
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

if (verificationError) {
  console.error("Could not load ID submission:", verificationError);
} else {
  setIdSubmission(verificationData);
}

      setProfileForm({
  full_name: profileData.full_name || "",
  phone: profileData.phone || "",
  address: profileData.address || "",
});

      const { data: favData, error: favError } = await supabase
        .from("favourites")
        .select(`
          id,
 properties (
  id,
  owner_id,
  title,
  location,
  images,
  cover_image_url,
  price_per_night,
  bedrooms,
  bathrooms,
  sleeps
)
        `)
        .eq("user_id", user.id);

      if (favError) {
        console.error("Could not load favourites:", favError);
      }

   
const favouritesWithImages = await Promise.all(
  (favData || []).map(async (fav: any) => {
    const p = Array.isArray(fav.properties)
      ? fav.properties[0]
      : fav.properties;

    if (!p?.owner_id || !p?.id) {
      return {
        ...fav,
        propertyImages: p?.cover_image_url
          ? [p.cover_image_url]
          : [],
      };
    }

    const folderPath = `${p.owner_id}/${p.id}`;

    const { data: files, error: storageError } =
      await supabase.storage
        .from("property-images")
        .list(folderPath, {
          limit: 100,
          sortBy: { column: "name", order: "asc" },
        });

    if (storageError) {
      console.error("Could not load property photos:", storageError);
    }


const storageImages = (files || [])
  .filter((file: any) =>
    /\.(jpg|jpeg|png|webp|avif)$/i.test(file.name)
  )
  .map((file: any) =>
    supabase.storage
      .from("property-images")
      .getPublicUrl(`${folderPath}/${file.name}`)
      .data.publicUrl
  );
   
const propertyImages = [
  ...(p.cover_image_url ? [p.cover_image_url] : []),
  ...storageImages,
].filter(
  (photo, index, photos) =>
    photo && photos.indexOf(photo) === index
);

return {
  ...fav,
  propertyImages,
  photoPage: 0,
};
  })
);

setFavourites(favouritesWithImages);


      
   const { data: bookingsData, error: bookingsError } = await supabase
  .from("bookings")
  .select(`
    id,
    guest_id,
    property_id,
    check_in,
    check_out,
    booking_status,
  properties (
  id,
  title,
  location,
  images,
  cover_image_url
)
  `)
        .eq("guest_id", user.id)
        .eq("booking_status", "confirmed")
        .order("check_in", { ascending: true });

      if (bookingsError) {
        console.error("Could not load bookings:", bookingsError);
      }

         if (!bookingsError) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const confirmedTrips = (bookingsData || []).map((booking: any) => {
          const property = Array.isArray(booking.properties)
            ? booking.properties[0]
            : booking.properties;

        const propertyImage =
  property?.cover_image_url ||
  (Array.isArray(property?.images)
    ? property.images[0]
    : property?.images);

          return {
            ...booking,
            destination:
              property?.title ||
              property?.location ||
              "Your upcoming holiday",
            propertyImage,
            start_date: booking.check_in,
            end_date: booking.check_out,
          };
        });

        const previous = confirmedTrips.filter(
          (t: any) => t.end_date && new Date(t.end_date) < today
        );

        const upcoming = confirmedTrips
          .filter((t: any) => t.end_date && new Date(t.end_date) >= today)
          .sort(
            (a: any, b: any) =>
              new Date(a.start_date).getTime() -
              new Date(b.start_date).getTime()
          );

       const todayForCountdown = new Date();
todayForCountdown.setHours(0, 0, 0, 0);

const tripsWithMessages = upcoming.map((holiday: any) => {
  const parseDate = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  };

  const checkIn = parseDate(holiday.start_date);
  const checkOut = parseDate(holiday.end_date);

  const daysToCheckIn = Math.round(
    (checkIn.getTime() - todayForCountdown.getTime()) / 86400000
  );

  const daysToCheckOut = Math.round(
    (checkOut.getTime() - todayForCountdown.getTime()) / 86400000
  );

  let holidayMessage = "";

  if (daysToCheckOut <= 0) {
    holidayMessage =
      "🏡 Your holiday ends today — we hope you had a wonderful stay!";
  } else if (daysToCheckIn > 0) {
    const months = Math.floor(daysToCheckIn / 30);
    const weeks = Math.floor((daysToCheckIn % 30) / 7);
    const days = daysToCheckIn % 7;

    const parts: string[] = [];

    if (months > 0) {
      parts.push(`${months} ${months === 1 ? "month" : "months"}`);
    }
    if (weeks > 0) {
      parts.push(`${weeks} ${weeks === 1 ? "week" : "weeks"}`);
    }
    if (days > 0 || parts.length === 0) {
      parts.push(`${days} ${days === 1 ? "day" : "days"}`);
    }

    holidayMessage = `🏡 Your holiday starts in ${parts.join(", ")}!`;
  } else if (daysToCheckIn === 0) {
    holidayMessage = "🌿 Your holiday has started! Enjoy every moment.";
  } else if (daysToCheckOut === 1) {
    holidayMessage = "💚 Enjoy your last day — checkout is tomorrow!";
  } else {
    holidayMessage =
      `🏖️ Holiday mode is on! ${daysToCheckOut} days left until checkout.`;
  }

  return { ...holiday, holidayMessage };
});

setPreviousTrips(previous);
setUpcomingTrips(tripsWithMessages);
setTrip(tripsWithMessages[0] || null);
        console.log("Upcoming trips after filtering:", upcoming);
      }

      // Load declined bookings separately so they don't appear as upcoming trips.
      const { data: declinedData, error: declinedError } = await supabase
        .from("bookings")
        .select(`
          id,
          check_in,
          check_out,
          booking_status,
          properties (
            title,
            location
          )
        `)
        .eq("guest_id", user.id)
        .eq("booking_status", "declined")
        .order("check_in", { ascending: true });

      if (declinedError) {
        console.error("Could not load declined bookings:", declinedError);
      } else {
        const declinedIds = (declinedData || []).map(
          (booking: any) => booking.id
        );

        let paymentRows: any[] = [];

        if (declinedIds.length > 0) {
          const { data: payments, error: paymentsError } = await supabase
            .from("booking_payments")
            .select("booking_id, status, created_at")
            .in("booking_id", declinedIds)
            .order("created_at", { ascending: false });

          if (paymentsError) {
            console.error(
              "Could not load declined booking payments:",
              paymentsError
            );
          } else {
            paymentRows = payments || [];
          }
        }

        const declinedTrips = (declinedData || []).map((booking: any) => {
          const property = Array.isArray(booking.properties)
            ? booking.properties[0]
            : booking.properties;

          const payment = paymentRows.find(
            (row: any) => row.booking_id === booking.id
          );
          console.log(
  "Declined booking payment debug:",
  booking.id,
  paymentRows,
  payment
);

          return {
            ...booking,
            destination:
              property?.title ||
              property?.location ||
              "Holiday property",
            paymentStatus: payment?.status || null,
          };
        });

        setDeclinedBookings(declinedTrips);
      }


   const { data: reviewData, error: reviewError } = await supabase
  .from("reviews")
  .select("*")
  .eq("reviewer_id", user.id)
  .order("created_at", { ascending: false });
      if (reviewError) {
        console.error("Could not load reviews:", reviewError);
      }

      setReviews(reviewData || []);
const { data: hostReviewData, error: hostReviewError } = await supabase
  .from("reviews")
  .select("*")
  .eq("reviewed_user_id", user.id)
  .eq("review_type", "owner_to_guest")
  .order("created_at", { ascending: false });

if (hostReviewError) {
  console.error("Could not load reviews from hosts:", hostReviewError);
} else {
  setHostReviews(hostReviewData || []);
}



      
     } finally {
      console.log("ACCOUNT: loading finished");
      setLoading(false);
    }
  }


 
  useEffect(() => {
    const updateCountdowns = () => {
      const now = new Date();
      const today = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      );

      setUpcomingTrips((trips) =>
        trips.map((holiday) => {
          const parseDate = (value: string) => {
            const [year, month, day] = value.split("-").map(Number);
            return new Date(year, month - 1, day);
          };

          const checkIn = parseDate(holiday.start_date);
          const checkOut = parseDate(holiday.end_date);

          const daysToCheckIn = Math.round(
            (checkIn.getTime() - today.getTime()) / 86400000
          );

          const daysToCheckOut = Math.round(
            (checkOut.getTime() - today.getTime()) / 86400000
          );

          let holidayMessage: string;

          if (daysToCheckOut <= 0) {
            holidayMessage =
              "🏡 Your holiday ends today — we hope you had a wonderful stay!";
          } else if (daysToCheckIn > 0) {
            const months = Math.floor(daysToCheckIn / 30);
            const weeks = Math.floor((daysToCheckIn % 30) / 7);
            const days = daysToCheckIn % 7;

            const parts: string[] = [];

            if (months > 0) {
              parts.push(`${months} ${months === 1 ? "month" : "months"}`);
            }
            if (weeks > 0) {
              parts.push(`${weeks} ${weeks === 1 ? "week" : "weeks"}`);
            }
            if (days > 0 || parts.length === 0) {
              parts.push(`${days} ${days === 1 ? "day" : "days"}`);
            }

            holidayMessage = `🏡 Your holiday starts in ${parts.join(", ")}!`;
          } else if (daysToCheckIn === 0) {
            holidayMessage = "🌿 Your holiday has started! Enjoy every moment.";
          } else if (daysToCheckOut === 1) {
            holidayMessage = "💚 Enjoy your last day — checkout is tomorrow!";
          } else {
            holidayMessage =
              `🏖️ Holiday mode is on! ${daysToCheckOut} days left until checkout.`;
          }

          return { ...holiday, holidayMessage };
        })
      );
    };

    updateCountdowns();
    const timer = window.setInterval(updateCountdowns, 60000);

    return () => window.clearInterval(timer);
  }, [upcomingTrips.length]);


  

  async function toggleNewsletter(value: boolean) {
    if (!user || newsletterSaving) return;

    const oldValue = profile?.newsletter || false;
    setProfile((prev: any) => ({ ...prev, newsletter: value }));
    setNewsletterSaving(true);

    const { error } = await supabase
      .from("profiles")
      .update({ newsletter: value })
      .eq("id", user.id);

    if (error) {
      console.error("Could not update newsletter preference:", error);
      setProfile((prev: any) => ({ ...prev, newsletter: oldValue }));
      alert("Sorry, we couldn't update your newsletter preference. Please try again.");
    }

    setNewsletterSaving(false);
  }
  
async function saveProfile() {
  if (!user || profileSaving) return;

  const fullName = profileForm.full_name.trim();
  const nameParts = fullName.split(/\s+/).filter(Boolean);

  setProfileSaving(true);

  try {
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName || null,
        first_name: nameParts[0] || null,
        last_name: nameParts.slice(1).join(" ") || null,
        phone: profileForm.phone.trim() || null,
        address: profileForm.address.trim() || null,
      })
      .eq("id", user.id)
      .select()
      .single();

    if (error) throw error;

    setProfile(data);
    setProfileForm({
      full_name: data.full_name || "",
      phone: data.phone || "",
      address: data.address || "",
    });

    setIsEditingProfile(false);
    alert("Your account details have been saved.");
   
  } catch (error) {
    console.error("Could not save account details:", error);
    alert("Sorry, we couldn't save your details. Please try again.");
  } finally {
    setProfileSaving(false);
  }
}


async function submitIdentityDocument() {
  if (!user || !idFile || idUploading) return;

  if (!["image/jpeg", "image/png", "application/pdf"].includes(idFile.type)) {
    alert("Please choose a JPG, PNG, or PDF document.");
    return;
  }

  if (idFile.size > 10 * 1024 * 1024) {
    alert("Your document must be smaller than 10 MB.");
    return;
  }

  if (
    idSubmission?.status === "pending" ||
    idSubmission?.status === "approved"
  ) {
    alert(
      "You already have a pending or approved ID submission."
    );
    return;
  }

  setIdUploading(true);

  let uploadedPath: string | null = null;

  try {
    const safeName = idFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${user.id}/${crypto.randomUUID()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("identity-documents")
      .upload(filePath, idFile, {
        upsert: false,
        contentType: idFile.type,
      });

    if (uploadError) throw uploadError;

    uploadedPath = filePath;

    const { data, error: insertError } = await supabase
      .from("identity_verifications")
      .insert({
        user_id: user.id,
        document_path: filePath,
        status: "pending",
      })
      .select("id, document_path, status, submitted_at")
      .single();

    if (insertError) throw insertError;

    setIdSubmission(data);
    setIdFile(null);

    alert("Your ID has been submitted for review.");
  } catch (error) {
    console.error("ID submission failed:", error);

    if (uploadedPath) {
      const { error: cleanupError } = await supabase.storage
        .from("identity-documents")
        .remove([uploadedPath]);

      if (cleanupError) {
        console.error("Could not clean up uploaded ID:", cleanupError);
      }
    }

    alert(
      "We couldn't submit your ID. Please try again. If the problem continues, check the browser console."
    );
  } finally {
    setIdUploading(false);
  }
}

  async function removeFavourite(id: string) {
    const { error } = await supabase
      .from("favourites")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Could not remove favourite:", error);
      alert("Sorry, we couldn't remove this favourite. Please try again.");
      return;
    }

    setFavourites((prev) => prev.filter((f) => f.id !== id));
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("Sorry, we couldn't log you out. Please try again.");
      return;
    }

    window.location.href = "/";
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: "70vh",
          display: "grid",
          placeItems: "center",
          background: sage,
          color: green,
          fontSize: 17,
        }}
      >
        Loading your holiday dashboard...
      </div>
    );
  }


const firstName =
  profile?.first_name?.trim() ||
  profile?.full_name?.trim()?.split(/\s+/)[0] ||
  user?.user_metadata?.first_name?.trim() ||
  user?.user_metadata?.full_name?.trim()?.split(/\s+/)[0] ||
  user?.user_metadata?.name?.trim()?.split(/\s+/)[0] ||
  "holidaymaker";
  
const allReviews = [...reviews, ...hostReviews].sort(
  (a, b) =>
    new Date(b.created_at).getTime() -
    new Date(a.created_at).getTime()
);

const displayedReviews = showAllReviews
  ? allReviews
  : allReviews.slice(0, 2);

const averageRating =
  allReviews.length > 0
    ? (
        allReviews.reduce(
          (total, review) => total + (Number(review.rating) || 0),
          0
        ) / allReviews.length
      ).toFixed(1)
    : "0.0";

  return (
    <div
      style={{
        minHeight: "100vh",
        background: sage,
        color: "#24372c",
        fontFamily: "inherit",
        padding: "28px 18px 60px",
      }}
    >
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        {/* WELCOME BANNER */}
        <section
          style={{
            background: `linear-gradient(125deg, ${darkGreen}, ${green})`,
            borderRadius: 24,
            padding: "36px 30px",
            color: "#ffffff",
            position: "relative",
            overflow: "hidden",
            marginBottom: 26,
          }}
        >
          <div
            style={{
              position: "absolute",
              right: -25,
              top: -65,
              width: 230,
              height: 230,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.06)",
            }}
          />

          <div style={{ position: "relative" }}>
            <p
              style={{
                margin: "0 0 10px",
                fontSize: 12,
                letterSpacing: 2,
                textTransform: "uppercase",
                color: "#d0e6d6",
                fontWeight: 700,
              }}
            >
              YOUR STATIC HOLIDAYS
            </p>

            <h1
              style={{
                fontSize: "clamp(28px, 4vw, 42px)",
                lineHeight: 1.15,
                margin: "0 0 12px",
                fontWeight: 750,
              }}
            >
              Welcome back, {firstName}!
            </h1>


<p
  style={{
    margin: "0 0 8px",
    fontSize: 17,
    lineHeight: 1.6,
  }}
>
  Let's find your somewhere special.
</p>

<p
  style={{
    margin: "0 0 24px",
    maxWidth: 540,
    lineHeight: 1.7,
    color: "#e0eee4",
    fontSize: 15,
  }}
>
  Your next getaway starts here.
</p>

            
            <div
              style={{
                display: "flex",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <Link
                to="/properties"
                style={{
                  ...buttonStyle,
                  background: "#ffffff",
                  color: darkGreen,
                }}
              >
                Explore properties →
              </Link>

              <a
                href="#account-details"
                style={{
                  ...buttonStyle,
                  background: "rgba(255,255,255,0.12)",
                  border: "1px solid rgba(255,255,255,0.3)",
                }}
              >
                My details
              </a>
            </div>
          </div>
        </section>

        {/* DASHBOARD STATISTICS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: 16,
            marginBottom: 28,
          }}
        >
          {[
            {
              icon: "♡",
              label: "Saved stays",
              value: favourites.length,
            },
            {
              icon: "🏡",
              label: "Upcoming trip",
              value: trip ? "Planned" : "Not yet",
            },
            {
              icon: "★",
              label: "Reviews",
              value: reviews.length,
            },
            {
              icon: "✓",
              label: "Past trips",
              value: previousTrips.length,
            },
          ].map((item) => (
      <div
  key={item.label}
  onClick={() => {
    if (item.label === "Saved stays") {
      document.getElementById("saved-stays")?.scrollIntoView({ behavior: "smooth" });
    } else if (item.label === "Upcoming trip") {
      document.getElementById("upcoming-trips")?.scrollIntoView({ behavior: "smooth" });
    } else if (item.label === "Reviews") {
      document.getElementById("my-reviews")?.scrollIntoView({ behavior: "smooth" });
    } else if (item.label === "Past trips") {
      navigate("/past-stays");
    }
  }}
  role="button"
  tabIndex={0}
  onKeyDown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (item.label === "Saved stays") {
        document.getElementById("saved-stays")?.scrollIntoView({ behavior: "smooth" });
      } else if (item.label === "Upcoming trip") {
        document.getElementById("upcoming-trips")?.scrollIntoView({ behavior: "smooth" });
      } else if (item.label === "Reviews") {
        document.getElementById("my-reviews")?.scrollIntoView({ behavior: "smooth" });
      } else if (item.label === "Past trips") {
        navigate("/past-stays");
      }
    }
  }}
  style={{
    ...cardStyle,
    padding: "20px 18px",
    cursor: "pointer",
  }}
>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: "#e8f2e9",
                  color: green,
                  display: "grid",
                  placeItems: "center",
                  fontSize: 23,
                  marginBottom: 14,
                }}
              >
                {item.icon}
              </div>

              <p
                style={{
                  margin: "0 0 5px",
                  fontSize: 13,
                  color: muted,
                }}
              >
                {item.label}
              </p>

              <strong style={{ fontSize: 22, color: darkGreen }}>
                {item.value}
              </strong>
            </div>
          ))}
        </div>

        {/* NEXT TRIP */}
        <section id="upcoming-trips" style={{ ...cardStyle, marginBottom: 26, scrollMarginTop: 25 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 18,
            }}
          >
            <div>
              <p
                style={{
                  margin: "0 0 6px",
                  fontSize: 12,
                  color: green,
                  fontWeight: 700,
                  letterSpacing: 1.5,
                }}
              >
                YOUR NEXT ADVENTURE
              </p>
              <h2 style={{ margin: 0, fontSize: 23 }}>
                {upcomingTrips.length > 1 ? "My upcoming trips" : "My next trip"}
              </h2>
            </div>
            <span style={{ fontSize: 30 }}>🏖️</span>
          </div>

          {upcomingTrips.length === 0 ? (
            <div
              style={{
                background: sage,
                borderRadius: 15,
                padding: 24,
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 38, marginBottom: 10 }}>🌿</div>
              <h3 style={{ margin: "0 0 8px" }}>
                Your next escape awaits
              </h3>
              <p style={{ color: muted, lineHeight: 1.6 }}>
                You don't have an upcoming trip listed yet. Find somewhere
                special for your next break.
              </p>
              <Link to="/properties" style={buttonStyle}>
                Find your getaway
              </Link>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 16 }}>
              {upcomingTrips.map((holiday: any, index: number) => (
                <div
                  key={holiday.id}
                  style={{
                    background: sage,
                    borderRadius: 16,
                    padding: 24,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 20,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h3 style={{ fontSize: 23, margin: "0 0 12px" }}>
                      {holiday.destination || "Your upcoming holiday"}
                    </h3>

                    <p style={{ margin: "0 0 8px", color: muted }}>
                      <strong>Check-in:</strong>{" "}
                      {holiday.start_date
                        ? new Date(holiday.start_date).toLocaleDateString("en-GB")
                        : "Not set"}
                    </p>

                    <p style={{ margin: "0 0 8px", color: muted }}>
                      <strong>Check-out:</strong>{" "}
                      {holiday.end_date
                        ? new Date(holiday.end_date).toLocaleDateString("en-GB")
                        : "Not set"}
                    </p>

                   <p
  style={{
    margin: "16px 0 0",
    color: green,
    fontWeight: 700,
    lineHeight: 1.6,
  }}
>
  {holiday.holidayMessage}
</p>
                  </div>
                 
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
           {holiday.propertyImage ? (
  <img
    src={holiday.propertyImage}
    alt={holiday.destination || "Holiday property"}
    style={{
      width: 190,
      height: 125,
      objectFit: "cover",
      borderRadius: 12,
      display: "block",
    }}
  />
) : (
  <div
    style={{
      width: 190,
      height: 125,
      borderRadius: 12,
      background: "#e8f0e7",
      display: "grid",
      placeItems: "center",
      fontSize: 48,
    }}
  >
    🏡
  </div>
)}

                    <Link
                      to={`/my-booking/${holiday.id}`}
                      style={{
                        ...buttonStyle,
                        textAlign: "center",
                        whiteSpace: "nowrap",
                      }}
                    >
                      View booking details →
                    </Link>
                                        <Link
                      to={`/my-holiday/${holiday.id}`}
                      style={{
                        ...buttonStyle,
                        background: "#ffffff",
                        color: darkGreen,
                        border: `1px solid ${border}`,
                        textAlign: "center",
                        whiteSpace: "nowrap",
                      }}
                    >
                      My Holiday & Payments →
                    </Link>
                  </div>

                </div>
              ))}
            </div>
          )}
        </section>

        {/* DECLINED BOOKINGS */}
        {declinedBookings.length > 0 && (
          <section style={{ ...cardStyle, marginBottom: 26 }}>
            <h2 style={{ margin: "0 0 18px", fontSize: 23 }}>
              Booking updates
            </h2>

            <div style={{ display: "grid", gap: 16 }}>
              {declinedBookings.map((booking: any) => (
                <div
                  key={booking.id}
                  style={{
                    background: "#fff5f3",
                    border: "1px solid #f0d4ce",
                    borderRadius: 16,
                    padding: 22,
                  }}
                >
                  <h3 style={{ margin: "0 0 10px", color: "#934444" }}>
                    We're sorry — your booking has been declined
                  </h3>

                  <p style={{ lineHeight: 1.7 }}>
                    The owner has declined your booking for{" "}
                    <strong>{booking.destination}</strong>
                    {booking.check_in && booking.check_out && (
                      <>
                        {" "}from{" "}
                        <strong>
                          {new Date(booking.check_in).toLocaleDateString(
                            "en-GB",
                            { timeZone: "UTC" }
                          )}
                        </strong>
                        {" "}to{" "}
                        <strong>
                          {new Date(booking.check_out).toLocaleDateString(
                            "en-GB",
                            { timeZone: "UTC" }
                          )}
                        </strong>
                      </>
                    )}
                    .
                  </p>

                  {booking.paymentStatus === "cancelled" ? (
                   <p style={{ lineHeight: 1.7, color: darkGreen }}>
  <strong>Your card has not been charged.</strong>{" "}
  The payment authorisation has been cancelled, so no payment
  will be taken for this booking. If your bank app still shows
  a pending amount, please don't worry — it can take a few
  working days for your bank to remove it.
</p>
                  ) : (
                    <p style={{ lineHeight: 1.7, color: muted }}>
                      Your booking is declined. If you have any questions
                      about your payment, please contact us for assistance.
                    </p>
                  )}

                  <p style={{ marginBottom: 0, fontWeight: 700 }}>
                    Booking status: Declined
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

     
        {/* FAVOURITE PROPERTIES */}
        <section id="saved-stays" style={{ marginBottom: 28, scrollMarginTop: 25 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <p
                style={{
                  margin: "0 0 5px",
                  color: green,
                  fontWeight: 700,
                  fontSize: 12,
                  letterSpacing: 1.5,
                }}
              >
                SAVED FOR LATER
              </p>
              <h2 style={{ margin: 0, fontSize: 25 }}>
                Your favourite stays
              </h2>
            </div>

            <Link
              to="/properties"
              style={{
                color: green,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Browse stays →
            </Link>
          </div>

          {favourites.length === 0 ? (
            <div style={{ ...cardStyle, textAlign: "center", padding: 32 }}>
              <div style={{ fontSize: 38 }}>♡</div>
              <h3>No favourites saved yet</h3>
              <p style={{ color: muted, lineHeight: 1.6 }}>
                When you find a property you love, save it here for easy access.
              </p>
              <Link to="/properties" style={buttonStyle}>
                Discover properties
              </Link>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 22 }}>
              {favourites.map((fav: any) => {
                const p = Array.isArray(fav.properties)
                  ? fav.properties[0]
                  : fav.properties;

                const propertyImages = fav.propertyImages || [];

                const photoStart = Math.min(
                  (fav.photoPage || 0) * 4,
                  Math.max(0, propertyImages.length - 4)
                );

                const visiblePhotos = propertyImages.slice(
                  photoStart,
                  photoStart + 4
                );

     const bedrooms = p?.bedrooms;
const bathrooms = p?.bathrooms;
const guests = p?.max_guests ?? p?.sleeps ?? p?.guests;

                return (
                  <article
                    key={fav.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(300px, 1fr))",
                      gap: 24,
                      alignItems: "stretch",
                      background: "#ffffff",
                      border: `1px solid ${border}`,
                      borderRadius: 20,
                      padding: 20,
                      boxShadow: "0 5px 20px rgba(24,65,43,0.06)",
                      overflow: "hidden",
                    }}
                  >
                    {/* PROPERTY INFORMATION */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                        minWidth: 0,
                        padding: "8px 4px",
                      }}
                    >
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          alignSelf: "flex-start",
                          background: "#e8f0df",
                          color: darkGreen,
                          padding: "9px 15px",
                          borderRadius: 30,
                          fontSize: 12,
                          fontWeight: 700,
                          letterSpacing: 1,
                          marginBottom: 20,
                        }}
                      >
                        <span style={{ fontSize: 19 }}>♡</span>
                        SAVED FOR LATER
                      </div>

                      <h3
                        style={{
                          margin: "0 0 12px",
                          fontSize: 30,
                          color: darkGreen,
                          lineHeight: 1.2,
                        }}
                      >
                        {p?.title || "Holiday property"}
                      </h3>

                      <p
                        style={{
                          margin: "0 0 18px",
                          color: muted,
                          fontSize: 17,
                        }}
                      >
                        📍 {p?.location || "Location not listed"}
                      </p>

                      {p?.price_per_night != null && (
                        <p
                          style={{
                            margin: "0 0 20px",
                            color: darkGreen,
                            fontSize: 30,
                            fontWeight: 800,
                          }}
                        >
                          £{Number(p.price_per_night).toFixed(2)}
                          <span
                            style={{
                              color: muted,
                              fontSize: 16,
                              fontWeight: 400,
                            }}
                          >
                            {" "}/ night
                          </span>
                        </p>
                      )}

                      {/* PROPERTY FEATURES */}
                      {(bedrooms != null ||
                        bathrooms != null ||
                        guests != null) && (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                            borderTop: `1px solid ${border}`,
                            borderBottom: `1px solid ${border}`,
                            padding: "18px 0",
                            marginBottom: 22,
                            textAlign: "center",
                          }}
                        >
                          {[
                            {
                              icon: "🛏",
                              value: bedrooms,
                              label: "Bedrooms",
                            },
                            {
                              icon: "🚿",
                              value: bathrooms,
                              label: "Bathrooms",
                            },
                            {
                              icon: "👥",
                              value: guests,
                              label: "Sleeps",
                            },
                          ].map((feature, index) => (
                            <div
                              key={feature.label}
                              style={{
                                borderRight:
                                  index < 2 ? `1px solid ${border}` : "none",
                                padding: "0 5px",
                              }}
                            >
                              <div style={{ fontSize: 23, marginBottom: 5 }}>
                                {feature.icon}
                              </div>
                              <div
                                style={{
                                  color: darkGreen,
                                  fontWeight: 700,
                                  fontSize: 20,
                                }}
                              >
                                {feature.value ?? "—"}
                              </div>
                              <div
                                style={{
                                  color: muted,
                                  fontSize: 12,
                                  marginTop: 3,
                                }}
                              >
                                {feature.label}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* ACTION BUTTONS */}
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 10,
                          marginTop: "auto",
                        }}
                      >
                        {p?.id ? (
                          <Link
                            to={`/property/${p.id}`}
                            style={{
                              ...buttonStyle,
                              flex: 1,
                              minWidth: 120,
                              textAlign: "center",
                              padding: "13px 16px",
                            }}
                          >
                            View stay →
                          </Link>
                        ) : (
                          <span style={{ color: muted, fontSize: 13 }}>
                            Property unavailable
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => removeFavourite(fav.id)}
                          style={{
                            background: "#ffffff",
                            border: `1px solid ${border}`,
                            borderRadius: 10,
                            padding: "12px 16px",
                            color: "#8a4545",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {/* FOUR-PHOTO GALLERY */}
                    <div style={{ minWidth: 0 }}>
                      {propertyImages.length > 0 ? (
                        <>
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                              gap: 8,
                            }}
                          >
                            {visiblePhotos.map(
                              (photo: string, index: number) => (
                                <img
                                  key={`${photo}-${index}`}
                                  src={photo}
                                  alt={`${p?.title || "Property"} photo ${photoStart + index + 1}`}
                                  style={{
                                    width: "100%",
                                    aspectRatio: "1.35 / 1",
                                    objectFit: "cover",
                                    objectPosition: "center",
                                    display: "block",
                                    borderRadius: 10,
                                    background: sage,
                                  }}
                                />
                              )
                            )}
                          </div>

                          {propertyImages.length > 4 && (
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10,
                                marginTop: 12,
                              }}
                            >
                              <span
                                style={{ color: muted, fontSize: 12 }}
                              >
                                Showing {photoStart + 1}–
                                {Math.min(
                                  photoStart + 4,
                                  propertyImages.length
                                )}{" "}
                                of {propertyImages.length} photos
                              </span>

                              <div style={{ display: "flex", gap: 8 }}>
                                <button
                                  type="button"
                                  aria-label="Previous photos"
                                  disabled={photoStart === 0}
                                  onClick={() =>
                                    setFavourites((current: any[]) =>
                                      current.map((item: any) =>
                                        item.id === fav.id
                                          ? {
                                              ...item,
                                              photoPage: Math.max(
                                                0,
                                                (item.photoPage || 0) - 1
                                              ),
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: "50%",
                                    border: `1px solid ${border}`,
                                    background: "#ffffff",
                                    color: darkGreen,
                                    fontSize: 22,
                                    cursor: photoStart === 0
                                      ? "default"
                                      : "pointer",
                                    opacity: photoStart === 0 ? 0.4 : 1,
                                  }}
                                >
                                  ‹
                                </button>

                                <button
                                  type="button"
                                  aria-label="Next photos"
                                  disabled={
                                    photoStart + 4 >= propertyImages.length
                                  }
                                  onClick={() =>
                                    setFavourites((current: any[]) =>
                                      current.map((item: any) =>
                                        item.id === fav.id
                                          ? {
                                              ...item,
                                              photoPage:
                                                (item.photoPage || 0) + 1,
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: "50%",
                                    border: `1px solid ${border}`,
                                    background: "#ffffff",
                                    color: darkGreen,
                                    fontSize: 22,
                                    cursor:
                                      photoStart + 4 >= propertyImages.length
                                        ? "default"
                                        : "pointer",
                                    opacity:
                                      photoStart + 4 >= propertyImages.length
                                        ? 0.4
                                        : 1,
                                  }}
                                >
                                  ›
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div
                          style={{
                            minHeight: 260,
                            height: "100%",
                            background: sage,
                            borderRadius: 12,
                            display: "grid",
                            placeItems: "center",
                            fontSize: 48,
                          }}
                        >
                          🏡
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

     
        
{/* IDENTITY VERIFICATION */}
<section style={{ ...cardStyle, marginBottom: 28 }}>
  <div style={{ fontSize: 28, marginBottom: 12 }}>🪪</div>

  <h2 style={{ margin: "0 0 12px", fontSize: 22 }}>
    Identity verification
  </h2>

<p style={{ color: muted, lineHeight: 1.7, fontSize: 14 }}>
  Submit a valid passport or driving licence for identity verification.
  Your document will be reviewed before you can book a property.
</p>

<p style={{ color: muted, lineHeight: 1.7, fontSize: 14 }}>
  Accepted documents: passport or driving licence. Accepted file
  formats: JPG, PNG or PDF. Maximum file size: 10 MB. Please ensure
  your document is clear and all details are readable.
</p>
  {idSubmission?.status === "pending" ? (
    <div
      style={{
        background: "#fff6df",
        borderRadius: 12,
        padding: 16,
        color: "#795a16",
      }}
    >
      <strong>⏳ ID awaiting review</strong>
      <p style={{ marginBottom: 0, fontSize: 14 }}>
        Your document has been submitted and is waiting for review.
      </p>
    </div>
  ) : idSubmission?.status === "approved" ? (
    <div
      style={{
        background: "#e8f2e9",
        borderRadius: 12,
        padding: 16,
        color: darkGreen,
      }}
    >
      <strong>✓ ID submission approved</strong>
      <p style={{ marginBottom: 0, fontSize: 14 }}>
        Your submitted document has been approved.
      </p>
    </div>
  ) : (
    <>
      {idSubmission?.status === "rejected" && (
        <p style={{ color: "#934444", fontSize: 14 }}>
          Your previous submission was rejected. You can submit a
          new document below.
        </p>
      )}

      <label
        htmlFor="identity-document"
        style={{ display: "block", fontWeight: 600, margin: "18px 0 8px" }}
      >
        Choose your ID document
      </label>

      <input
        id="identity-document"
        type="file"
        accept=".jpg,.jpeg,.png,.pdf"
        disabled={idUploading}
        onChange={(e) => setIdFile(e.target.files?.[0] || null)}
        style={{ display: "block", marginBottom: 16, maxWidth: "100%" }}
      />

      <p style={{ color: muted, fontSize: 12, lineHeight: 1.6 }}>
        Accepted formats: JPG, PNG, or PDF. Maximum file size: 10 MB.
        Your document is stored in private storage.
      </p>

      <button
        type="button"
        onClick={submitIdentityDocument}
        disabled={!idFile || idUploading}
        style={{
          ...buttonStyle,
          opacity: !idFile || idUploading ? 0.6 : 1,
        }}
      >
        {idUploading ? "Submitting..." : "Submit ID for review"}
      </button>
    </>
  )}
</section>


        {/* ACCOUNT DETAILS AND NEWSLETTER */}
        <section
          id="account-details"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 22,
            marginBottom: 28,
            scrollMarginTop: 20,
          }}
        >
          <div style={cardStyle}>
            <div style={{ fontSize: 28, marginBottom: 12 }}>👤</div>
            <h2 style={{ margin: "0 0 20px", fontSize: 22 }}>
              Account details
            </h2>

           

{!isEditingProfile ? (
  <div style={{ display: "grid", gap: 16 }}>
    {[
      ["Full name", profile?.full_name],
      ["Email address", user?.email],
      ["Phone", profile?.phone],
      ["Address", profile?.address],
    ].map(([label, value]) => (
      <div
        key={label}
        style={{
          paddingBottom: 12,
          borderBottom: `1px solid ${border}`,
        }}
      >
        <p style={{ color: muted, fontSize: 12, margin: "0 0 5px" }}>
          {label}
        </p>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          {value || "Not set"}
        </p>
      </div>
    ))}

    <button
      type="button"
      onClick={() => setIsEditingProfile(true)}
      style={buttonStyle}
    >
      Edit
    </button>
  </div>
) : (
  <div style={{ display: "grid", gap: 16 }}>
    <div>
      <label htmlFor="profile-full-name">Full name</label>
      <input
        id="profile-full-name"
        value={profileForm.full_name}
        onChange={(e) =>
          setProfileForm((prev) => ({
            ...prev,
            full_name: e.target.value,
          }))
        }
        placeholder="Enter your full name"
        style={{
          boxSizing: "border-box",
          width: "100%",
          padding: 12,
          marginTop: 6,
          border: `1px solid ${border}`,
          borderRadius: 10,
        }}
      />
    </div>

    <div>
      <label htmlFor="profile-email">Email address</label>
      <input
        id="profile-email"
        type="email"
        value={user?.email || ""}
        readOnly
        style={{
          boxSizing: "border-box",
          width: "100%",
          padding: 12,
          marginTop: 6,
          background: sage,
          border: `1px solid ${border}`,
          borderRadius: 10,
        }}
      />
    </div>

    <div>
      <label htmlFor="profile-phone">Phone</label>
      <input
        id="profile-phone"
        type="tel"
        value={profileForm.phone}
        onChange={(e) =>
          setProfileForm((prev) => ({
            ...prev,
            phone: e.target.value,
          }))
        }
        placeholder="Enter your phone number"
        style={{
          boxSizing: "border-box",
          width: "100%",
          padding: 12,
          marginTop: 6,
          border: `1px solid ${border}`,
          borderRadius: 10,
        }}
      />
    </div>

    <div>
      <label htmlFor="profile-address">Address</label>
      <textarea
        id="profile-address"
        value={profileForm.address}
        onChange={(e) =>
          setProfileForm((prev) => ({
            ...prev,
            address: e.target.value,
          }))
        }
        placeholder="Enter your address"
        rows={3}
        style={{
          boxSizing: "border-box",
          width: "100%",
          padding: 12,
          marginTop: 6,
          border: `1px solid ${border}`,
          borderRadius: 10,
        }}
      />
    </div>

    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
      <button
        type="button"
        onClick={saveProfile}
        disabled={profileSaving}
        style={{
          ...buttonStyle,
          opacity: profileSaving ? 0.7 : 1,
        }}
      >
        {profileSaving ? "Saving..." : "Save changes"}
      </button>

      <button
        type="button"
        onClick={() => {
          setProfileForm({
            full_name: profile?.full_name || "",
            phone: profile?.phone || "",
            address: profile?.address || "",
          });
          setIsEditingProfile(false);
        }}
        style={{
          ...buttonStyle,
          background: "#ffffff",
          color: darkGreen,
          border: `1px solid ${border}`,
        }}
      >
        Cancel
      </button>
    </div>
  </div>
)}

       
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 28, marginBottom: 12 }}>✉️</div>
            <h2 style={{ margin: "0 0 12px", fontSize: 22 }}>
              Stay in the loop
            </h2>

            <p style={{ color: muted, lineHeight: 1.7, fontSize: 14 }}>
              Get updates and holiday inspiration from Static Holidays.
              You can change your preference whenever you like.
            </p>

            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 12,
                background: sage,
                padding: 16,
                borderRadius: 12,
                marginTop: 20,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={profile?.newsletter || false}
                disabled={newsletterSaving}
                onChange={(e) => toggleNewsletter(e.target.checked)}
                style={{
                  width: 18,
                  height: 18,
                  accentColor: green,
                  marginTop: 2,
                }}
              />

              <span>
                <strong style={{ display: "block", marginBottom: 5 }}>
                  Subscribe to our newsletter
                </strong>
                <span style={{ color: muted, fontSize: 13 }}>
                  {newsletterSaving
                    ? "Saving your preference..."
                    : "I would like to receive holiday news and offers."}
                </span>
              </span>
            </label>

            <p style={{ color: muted, fontSize: 12, lineHeight: 1.6 }}>
              Only subscribe if you want to receive these updates.
            </p>
          </div>
        </section>

            {/* REVIEWS */}
        <section id="my-reviews" style={{ ...cardStyle, marginBottom: 28, scrollMarginTop: 25 }}>
          <div style={{ marginBottom: 20 }}>
            <p
              style={{
                margin: "0 0 5px",
                color: green,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: 1.5,
              }}
            >
              YOUR FEEDBACK
            </p>
            <h2 style={{ margin: 0, fontSize: 24 }}>My reviews</h2>
            <p style={{ margin: "8px 0 0", color: muted, fontSize: 14 }}>
  ⭐ {averageRating} / 5 average · {allReviews.length}{" "}
  {allReviews.length === 1 ? "review" : "reviews"}
</p>
          </div>

          {reviews.length === 0 && hostReviews.length === 0 ? (
            <div
              style={{
                background: sage,
                padding: 22,
                borderRadius: 12,
                color: muted,
              }}
            >
              <span style={{ fontSize: 26 }}>⭐</span>
              <p style={{ marginBottom: 0 }}>
                Your reviews will appear here when available.
              </p>
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gap: 12 }}>
                {displayedReviews.map((r) => (
                  <article
                    key={r.id}
                    style={{
                      background: sage,
                      borderRadius: 12,
                      padding: 18,
                    }}
                  >
                    <p
                      style={{
                        color: "#b78327",
                        margin: "0 0 8px",
                        letterSpacing: 2,
                      }}
                    >
                      {"★".repeat(
                        Math.max(0, Math.min(5, Number(r.rating) || 0))
                      )}
                      {"☆".repeat(
                        5 - Math.max(0, Math.min(5, Number(r.rating) || 0))
                      )}
                    </p>
                    <p style={{ margin: 0, lineHeight: 1.7 }}>
                      {r.review_text}
                    </p>
                  </article>
                ))}
              </div>

              {allReviews.length > 2 && (
                <button
                  type="button"
                  onClick={() => setShowAllReviews((previous) => !previous)}
                  style={{
                    ...buttonStyle,
                    marginTop: 8,
                  }}
                >
                  {showAllReviews ? "Show fewer reviews" : "View all reviews"}
                </button>
              )}
            </>
          )}
        </section>

        {/* ACCOUNT FOOTER */}
        <footer
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
            padding: "22px 4px",
            borderTop: `1px solid ${border}`,
          }}
        >
          <div>
            <strong style={{ color: darkGreen }}>Static Holidays</strong>
            <p
              style={{
                color: muted,
                fontSize: 13,
                margin: "5px 0 0",
              }}
            >
              Your next escape is closer than you think.
            </p>
          </div>

          <button
            onClick={handleLogout}
            style={{
              background: "#ffffff",
              border: "1px solid #e2d5d5",
              color: "#934444",
              borderRadius: 10,
              padding: "11px 18px",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Log out
          </button>
        </footer>
      </div>
    </div>
  );
}
