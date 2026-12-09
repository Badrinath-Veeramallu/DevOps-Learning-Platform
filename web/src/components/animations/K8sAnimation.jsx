import { useMemo } from "react";
import desktopData from "./k8s-animations.json";
import mobileData from "./k8s-animations.mobile.json";
import StepAnimation from "./StepAnimation";
import { findAnimation } from "./stepEngine";

/**
 * Drop-in for Kubernetes lesson pages (desktop + phone layouts are chosen automatically by width):
 *   <K8sAnimation id="04.2" />
 *   <K8sAnimation id="Types of Kubernetes Services" />   // title match also works
 */
export default function K8sAnimation({ id, fallbackTitle, onFinish, ...props }) {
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

