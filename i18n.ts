export const LOCALES = {
    "es-mx": "es",
    "en-us": "en",
};

export type SimpleLocale = "en" | "es";
export type FullLocale = "en-us" | "es-mx";

export function getSimpleLocale(fullLocale: string): SimpleLocale {
    for (const [full, simple] of Object.entries(LOCALES)) {
        if (full === fullLocale) {
            return simple as SimpleLocale;
        }
    }
    return "en";
}

export function getFullLocale(simpleLocale: string): FullLocale {
    for (const [full, simple] of Object.entries(LOCALES)) {
        if (simple === simpleLocale) {
            return full as FullLocale;
        }
    }
    return "en-us";
}