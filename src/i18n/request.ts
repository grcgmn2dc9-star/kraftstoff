import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { COOKIE, parseLocale } from "@/lib/preferences";

export default getRequestConfig(async () => {
  const locale = parseLocale((await cookies()).get(COOKIE.locale)?.value);
  return {
    locale,
    timeZone: "Europe/Berlin",
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
