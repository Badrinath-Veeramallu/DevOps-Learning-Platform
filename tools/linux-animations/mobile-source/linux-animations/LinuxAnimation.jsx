import { useMemo } from "react";
import desktopData from "./linux-animations.json";
import mobileData from "./linux-animations.mobile.json";
import StepAnimation from "./StepAnimation";
import { findAnimation } from "./stepEngine";

/**
 * Drop-in for your lesson page (desktop + phone layouts are chosen automatically by width):
 *   <LinuxAnimation id="02.4" />
 *   <LinuxAnimation id="Change Permissions with chmod" />   // title match also works
 */
export default function LinuxAnimation({ id, ...props }) {
  const animation = useMemo(() => findAnimation(desktopData, id), [id]);
  const mobileAnimation = useMemo(() => findAnimation(mobileData, id), [id]);
  if (!animation) return null;
  return <StepAnimation animation={animation} mobileAnimation={mobileAnimation} {...props} />;
}
