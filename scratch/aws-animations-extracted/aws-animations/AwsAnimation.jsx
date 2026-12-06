import { useMemo } from "react";
import desktopData from "./aws-animations.json";
import mobileData from "./aws-animations.mobile.json";
import StepAnimation from "./StepAnimation";
import { findAnimation } from "./stepEngine";

/**
 * Drop-in for your lesson page (desktop + phone layouts are chosen automatically by width):
 *   <AwsAnimation id="04.3" />
 *   <AwsAnimation id="Public and Private Subnets" />   // title match also works
 */
export default function AwsAnimation({ id, ...props }) {
  const animation = useMemo(() => findAnimation(desktopData, id), [id]);
  const mobileAnimation = useMemo(() => findAnimation(mobileData, id), [id]);
  if (!animation) return null;
  return <StepAnimation animation={animation} mobileAnimation={mobileAnimation} {...props} />;
}
