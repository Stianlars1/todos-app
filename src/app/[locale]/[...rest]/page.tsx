import { notFound } from "next/navigation";

// A path that matches no page under a locale gets the localized not-found
// page (without this, Next answers with its own, unstyled and in English).
export default function CatchAll() {
  notFound();
}
