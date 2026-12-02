import Logo from "../ui/Logo";

/** Phone and tablet header. Navigation lives in the tab bar at the bottom. */
export default function Navbar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b border-line bg-canvas/80 px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6 lg:hidden">
      <Logo />
    </header>
  );
}
