import { useMemo } from "react";
import desktopData from "./terraform-animations.json";
import mobileData from "./terraform-animations.mobile.json";
import StepAnimation from "./StepAnimation";
import { findAnimation } from "./stepEngine";

/**
 * Drop-in for Terraform lesson pages (desktop + phone layouts are chosen automatically by width):
 *   <TerraformAnimation id="02.4" />
 *   <TerraformAnimation id="Understanding the Terraform Workflow" />
 */
export default function TerraformAnimation({ id, fallbackTitle, onFinish, ...props }) {
  const animation = useMemo(() => {
    if (!desktopData) return null;
    let match = findAnimation(desktopData, id);
    if (!match && fallbackTitle) {
      match = findAnimation(desktopData, fallbackTitle);
    }
    return match;
  }, [id, fallbackTitle]);

  const mobileAnimation = useMemo(() => {
    if (!mobileData) return null;
    let match = findAnimation(mobileData, id);
    if (!match && fallbackTitle) {
      match = findAnimation(mobileData, fallbackTitle);
    }
    return match;
  }, [id, fallbackTitle]);

  if (!animation) return null;

  return (
    <StepAnimation
      key={animation.id}
      animation={animation}
      mobileAnimation={mobileAnimation}
      onFinish={onFinish}
      {...props}
    />
  );
}
