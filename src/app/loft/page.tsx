import type { Metadata } from "next";
import FocusRoomApp from "@/components/FocusRoomApp";

export const metadata: Metadata = {
  title: "Try devices in 3D",
  description: "Walk through a real loft and try every HaloHome device in 3D.",
};

export default function LoftPage() {
  // `loft-root` locks page scrolling while the 3D scene is open (see globals.css)
  return (
    <div className="loft-root">
      <FocusRoomApp />
    </div>
  );
}
