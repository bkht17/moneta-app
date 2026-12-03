import { useState } from "react";
import { Navigate, Outlet } from "react-router";

import { useAuth } from "../../context/AuthContext";
import CommandMenu from "../CommandMenu";
import Spinner from "../ui/Spinner";
import TabBar from "./TabBar";
import TopBar from "./TopBar";

export default function DashboardLayout() {
  const { user, loading } = useAuth();
  const [commandOpen, setCommandOpen] = useState(false);

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen">
      <TopBar onOpenCommand={() => setCommandOpen(true)} />
      {/* Bottom padding keeps the last row above the phone tab bar. */}
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-9 lg:pb-16">
        <Outlet />
      </main>
      <TabBar />
      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
