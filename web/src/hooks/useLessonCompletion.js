import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toggleModuleCompletion } from "../services/progressService";

/**
 * Shared lesson completion and next-step progression hook.
 * Preserves existing progressService persistence and error handling
 * across all pathway module pages without duplicating state logic.
 */
export function useLessonCompletion({
  userId,
  pathwayId,
  moduleId,
  curriculum,
  nextModule,
  completed,
  onProgressChange,
}) {
  const navigate = useNavigate();
  const [isSaving, setIsSaving] = useState(false);
  const [toggleError, setToggleError] = useState(null);

  const handleToggleComplete = useCallback(async () => {
    setToggleError(null);
    setIsSaving(true);
    try {
      await toggleModuleCompletion(userId, pathwayId, moduleId, curriculum, {
        onError: (message) => setToggleError({ moduleId, message }),
      });
      if (onProgressChange) {
        onProgressChange();
      }
    } finally {
      setIsSaving(false);
    }
  }, [userId, pathwayId, moduleId, curriculum, onProgressChange]);

  const handleCompleteAndContinue = useCallback(async () => {
    if (!nextModule) return;

    if (completed) {
      navigate(`/pathways/${pathwayId}/${nextModule.id}`);
      return;
    }

    setToggleError(null);
    setIsSaving(true);
    let hadError = false;
    try {
      const result = await toggleModuleCompletion(
        userId,
        pathwayId,
        moduleId,
        curriculum,
        {
          onError: (message) => {
            hadError = true;
            setToggleError({ moduleId, message });
          },
        }
      );
      if (onProgressChange) {
        onProgressChange();
      }
      if (!hadError && result !== false) {
        navigate(`/pathways/${pathwayId}/${nextModule.id}`);
      }
    } finally {
      setIsSaving(false);
    }
  }, [
    nextModule,
    completed,
    navigate,
    pathwayId,
    userId,
    moduleId,
    curriculum,
    onProgressChange,
  ]);

  return {
    isSaving,
    toggleError,
    handleToggleComplete,
    handleCompleteAndContinue,
  };
}
