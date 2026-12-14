
import { Routes, Route, Link } from "react-router-dom";
import "./App.css";

import Home from "./pages/Home";
import EditProperty from "./pages/EditProperty";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Properties from "./pages/Properties";
import PropertyDetail from "./pages/PropertyDetail";
import PropertyReviews from "./pages/PropertyReviews";
import AddProperty from "./pages/AddProperty";
import Adverts from "./pages/Adverts";
import Shop from "./pages/Shop";
import ShopDetail from "./pages/ShopDetail";
import HolidayOwners from "./pages/HolidayOwners";
import Events from "./pages/Events";
import EventDetail from "./pages/EventDetail";
import Bookings from "./pages/Bookings";
import BookingDetail from "./pages/BookingDetail";
import GuestBookingDetail from "./pages/GuestBookingDetail";
import GuestHolidayPayments from "./pages/GuestHolidayPayments";
import PaymentSuccess from "./pages/PaymentSuccess";
import Businesses from "./pages/Businesses";
import Services from "./pages/Services";
import Profile from "./pages/Profile";
import Account from "./pages/Account";
import PastStays from "./pages/PastStays";
import Blog from "./pages/Blog";
import BlogDetail from "./pages/BlogDetail";
import HostCompliance from "./pages/HostCompliance";
import MyProperties from "./pages/MyProperties";
import PropertyCalendar from "./pages/PropertyCalendar";
import HostDashboard from "./pages/HostDashboard";
import HostReviews from "./pages/HostReviews";
import PromoteProperty from "./pages/PromoteProperty";
import Contact from "./pages/Contact";
import BookingTerms from "./pages/BookingTerms";
import CancellationPolicy from "./pages/CancellationPolicy";
import TravelInsurance from "./pages/TravelInsurance";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import CookiePolicy from "./pages/CookiePolicy";
import OwnerTerms from "./pages/OwnerTerms";
import ResetPassword from "./pages/ResetPassword";
import AdminDocumentReview from "./pages/AdminDocumentReview";
import Finance from "./pages/Finance";
import CookieConsent from "./components/CookieConsent";
import PropertyExtras from "./pages/PropertyExtras";
import HostSubscriptions from "./HostSubscriptions";
import HostPayments from "./pages/HostPayments";
import HostEarnings from "./pages/HostEarnings";
import PropertySubmission from "./pages/PropertySubmission";
import AdminPropertyApprovals from "./pages/AdminPropertyApprovals";
function NotFound() {
  return (
    <div style={{ padding: "40px", textAlign: "center" }}>
      <h1>Page not found</h1>
      <p>The page you requested could not be found.</p>
      <Link to="/">Return home</Link>
    </div>
  );
}

export default function App() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "#ffffff",
        color: "#1f2937",
      }}
    >
      <main style={{ flex: 1, width: "100%" }}>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route path="/properties" element={<Properties />} />
          <Route path="/property/:id" element={<PropertyDetail />} />
          <Route
  path="/property/:id/reviews"
  element={<PropertyReviews />}
/>
          <Route path="/add-property" element={<AddProperty />} />

          <Route
            path="/edit-property/:id"
            element={<EditProperty />}
          />

          <Route
            path="/my-properties"
            element={<MyProperties />}
          />
          <Route
  path="/property-extras/:propertyId"
  element={<PropertyExtras />}
/>

          <Route path="/host-payments" element={<HostPayments />} />
<Route path="/host-earnings" element={<HostEarnings />} />

          {/* Promote Property */}
          <Route
            path="/promote-property"
            element={<PromoteProperty />}
          />

          <Route path="/adverts" element={<Adverts />} />

          <Route path="/shop" element={<Shop />} />
          <Route path="/shop/:id" element={<ShopDetail />} />

          <Route
            path="/holidayowners"
            element={<HolidayOwners />}
          />

          <Route path="/events" element={<Events />} />
          <Route path="/events/:id" element={<EventDetail />} />

          <Route
            path="/bookings"
            element={
              <div style={{ padding: "40px" }}>
                <Bookings />
                <Link to="/">Back to Home</Link>
              </div>
            }
          />

          <Route
            path="/booking/:id"
            element={<BookingDetail />}
          />

          <Route
  path="/host-payments"
  element={<HostPayments />}
/>
          
<Route
  path="/my-booking/:id"
  element={<GuestBookingDetail />}
/>
<Route
  path="/my-holiday/:id"
  element={<GuestHolidayPayments />}
/>
<Route
  path="/payment-success"
  element={<PaymentSuccess />}
/>
          <Route path="/businesses" element={<Businesses />} />
          <Route path="/services" element={<Services />} />

          <Route path="/profile" element={<Profile />} />
          <Route path="/account" element={<Account />} />
          <Route path="/past-stays" element={<PastStays />} />

          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogDetail />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/booking-terms" element={<BookingTerms />} />
          <Route path="/cookie-policy" element={<CookiePolicy />} />
          <Route path="/owner-terms" element={<OwnerTerms />} />
          <Route
  path="/reset-password"
  element={<ResetPassword />}
/>

          <Route
            path="/host-reviews"
            element={<HostReviews />}
          />

          <Route
            path="/host-dashboard"
            element={<HostDashboard />}
          />
<Route
  path="/host-subscriptions"
  element={<HostSubscriptions />}
/>
          <Route
            path="/dashboard"
            element={<HostDashboard />}
          />

          <Route
            path="/host-bookings"
            element={<Bookings />}
          />

          <Route
            path="/host-compliance"
            element={<HostCompliance />}
          />

          <Route
            path="/property-calendar/:propertyId"
            element={<PropertyCalendar />}
          />
          <Route
  path="/cancellation-policy"
  element={<CancellationPolicy />}
/>
          <Route
  path="/travel-insurance"
  element={<TravelInsurance />}
/>
          <Route
  path="/privacy-policy"
  element={<PrivacyPolicy />}
/>
          <Route
  path="/admin/document-review"
  element={<AdminDocumentReview />}
/>
    <Route
  path="/admin/finance"
  element={<Finance />}
/>      
          <Route
  path="/property-submission"
  element={<PropertySubmission />}
/>

<Route
  path="/admin/property-approvals"
  element={<AdminPropertyApprovals />}
/>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
   <CookieConsent />
      <footer
        style={{
          padding: "24px",
          textAlign: "center",
          background: "#f3f4f6",
          color: "#374151",
        }}
      >
        © {new Date().getFullYear()} Static Holidays
      </footer>
    </div>
  );
}
