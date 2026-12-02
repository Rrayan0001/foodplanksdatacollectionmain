// Business + compliance constants. Spec §2 §9 §10.
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Food Planks";
export const TIMEZONE = "Asia/Kolkata"; // Food Planks, Yelahanka, Bengaluru
export const DEFAULT_VISIT_WINDOW_HOURS = 6;
export const RETENTION_MONTHS = 24; // anonymise after no visit for 24+ months (§10.5)
export const SUBMIT_RATE_LIMIT_PER_MIN = 30; // entries per user per minute
export const LOGIN_MAX_FAILED = 5; // lockout after 5 failed logins (§11)
export const LOGIN_LOCKOUT_MINUTES = 15;
export const STAFF_SESSION_HOURS = 12;
export const ADMIN_IDLE_MINUTES = 120; // 2 h idle timeout for admin

// Consent text shown on the staff form + table/bill card. Spec §10.1.
export const DEFAULT_CONSENT_TEXT =
  "Can we save your mobile number? We use it to recognise returning guests, improve our service and occasionally send offers. You can ask us to delete it anytime.";

// Restaurant context. Spec §2 (verify against live foodplanks.in before launch).
export const RESTAURANT = {
  name: "Food Planks",
  tagline: "Wooden hut-style restaurant · North Indian, Chinese, Continental, Biryani, Seafood, Fast Food, Beverages",
  address: "60, Allalasandra Main Rd, Ambedkar Colony, Yelahanka New Town, North Bengaluru 560064",
  hours: "12:00 PM – 11:59 PM daily",
  cuisine: "North Indian, Chinese, Continental, Biryani, Seafood, Fast Food, Beverages (veg & non-veg, serves alcohol)",
  costForTwo: "₹2,000",
};
