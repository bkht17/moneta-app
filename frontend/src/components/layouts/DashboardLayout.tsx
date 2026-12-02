import { useState } from "react";
import { Navigate, Outlet } from "react-router";

import { useAuth } from "../../context/AuthContext";
import CommandMenu from "../CommandMenu";
import Spinner from "../ui/Spinner";
import Navbar from "./Navbar";
import SideMenu from "./SideMenu";
import TabBar from "./TabBar";

export default function DashboardLayout() {
  const { user, loading } = useAuth();
  const [commandOpen, setCommandOpen] = useState(false);

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen lg:flex">
      <div className="hidden lg:block">
        <SideMenu onOpenCommand={() => setCommandOpen(true)} />
      </div>
      <Navbar />
      {/* Bottom padding keeps the last row above the phone tab bar. */}
      <main className="mx-auto w-full max-w-5xl min-w-0 px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
        <Outlet />
      </main>
      <TabBar />
      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
