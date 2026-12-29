/**
 * App-wide configuration constants, sourced from env where relevant.
 */

export const APP_NAME = "BODA";
export const APP_DESCRIPTION =
  "BODA is your local marketplace — discover nearby stores, shop trusted sellers, and get everyday essentials delivered fast.";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "https://api.bodaborcha.in/api/v1";

/** Server-only API URL so SSR inside Docker can target the internal backend service. */
export const SERVER_API_BASE_URL =
  process.env.INTERNAL_API_URL ?? API_BASE_URL;

/** Public support inbox — also where the backend sends contact-form messages
 * (its `SUPPORT_EMAIL` env var), so keep the two in sync. */
export const SUPPORT_EMAIL = "contactus@bodaborcha.in";

/** Second inbox shown alongside SUPPORT_EMAIL on the contact page and footer. */
export const SUPPORT_EMAIL_ALT = "boda.support@gmail.com";

/** Support phone: `SUPPORT_PHONE` for `tel:` links, the label for display. */
export const SUPPORT_PHONE = "+916366076182";
export const SUPPORT_PHONE_LABEL = "+91 63660 76182";

export const INSTAGRAM_URL = "https://www.instagram.com/boda.insta/";

/** OAuth 2.0 Web client ID for Google sign-in — must match the backend's
 * `GOOGLE_CLIENT_ID`. Empty means Google sign-in isn't configured. */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.bodaborcha.in").replace(
  /\/+$/,
  ""
);

/** The live app's public address. Links meant to be sent to other people
 * (e.g. the "invite a store owner" link) always use this, so they never point
 * at localhost or a preview deployment. */
export const PUBLIC_APP_URL = "https://www.bodaborcha.in";

/** LocalStorage key used by the persisted Zustand auth store. */
export const AUTH_STORAGE_KEY = "boda-auth";

/** LocalStorage key used by the persisted Zustand UI store. */
export const UI_STORAGE_KEY = "boda-ui";

export const DEFAULT_QUERY_STALE_TIME_MS = 30_000;

/** How far (km) a store can be from the shopper and still be listed — with
 * its products — on /stores, /products and /search. The home page uses a
 * tighter radius of its own. */
export const BROWSE_RADIUS_KM = 25;
