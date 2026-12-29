import { redirect } from "next/navigation";

/**
 * Instagram merged into the unified feed: /instagram now lands on the
 * same stream pre-filtered to Instagram items. Server redirect (the
 * next.config.ts redirects table covers renamed sections the same
 * way; this keeps the mapping next to the route it retires). Existing
 * /instagram links elsewhere (dashboard, guide, widgets) keep working
 * through this redirect.
 */
export default function InstagramPage() {
  redirect("/feed?source=instagram");
}
