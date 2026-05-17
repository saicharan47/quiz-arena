import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

// App uses window/localStorage/Three.js/Firebase — render client-only.
const App = lazy(() => import("@/App"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Phase Stability" },
      { name: "description", content: "Phase Stability — interactive multi-phase team challenge." },
      { property: "og:title", content: "Phase Stability" },
      { property: "og:description", content: "Phase Stability — interactive multi-phase team challenge." },
    ],
  }),
  component: IndexRoute,
});

function IndexRoute() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <App />
    </Suspense>
  );
}
