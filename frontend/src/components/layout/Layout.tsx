import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import PageTitle from "./PageTitle";

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-950">
      <PageTitle />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
