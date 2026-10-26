import { Outlet } from "react-router-dom";
import { Suspense } from "react";
import PageLoader from "@/components/ui/PageLoader";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageTitle from "./PageTitle";
import AnnouncementBar from "./AnnouncementBar";

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-950">
      <PageTitle />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary-600 focus:text-on-primary focus:font-semibold"
      >
        Saltar al contenido
      </a>
      <AnnouncementBar />
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
