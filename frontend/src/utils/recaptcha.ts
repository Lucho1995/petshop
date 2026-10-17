// reCAPTCHA v3 (invisible, score based). Without a site key (local dev) it is
// a no-op and the backend skips verification too.
const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;

let loader: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(SITE_KEY!)}`;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loader = null; // allow a retry on the next attempt
        reject(new Error("No se pudo cargar reCAPTCHA"));
      };
      document.head.appendChild(script);
    });
  }
  return loader;
}

/** Start loading the script early so the first submit isn't delayed. */
export function preloadRecaptcha(): void {
  if (SITE_KEY) loadScript().catch(() => {});
}

/** Token for the given action, or undefined when reCAPTCHA is disabled. */
export async function getRecaptchaToken(action: string): Promise<string | undefined> {
  if (!SITE_KEY) return undefined;
  await loadScript();
  return new Promise((resolve, reject) => {
    window.grecaptcha.ready(() => {
      window.grecaptcha.execute(SITE_KEY, { action }).then(resolve, reject);
    });
  });
}
