import { useState } from "react";
import { Link } from "react-router-dom";
import { gitCurriculum } from "../data/gitCurriculum";
import { linuxCurriculum } from "../data/linuxCurriculum";
import { awsCurriculum } from "../data/awsCurriculum";
import { cicdCurriculum } from "../data/cicdCurriculum";
import { dockerCurriculum } from "../data/dockerCurriculum";
import { kubernetesCurriculum } from "../data/kubernetesCurriculum";
import { terraformCurriculum } from "../data/terraformCurriculum";

const PRACTICAL_ASSIGNMENT_PATHWAYS = [
  {
    id: "git",
    name: "Git",
    subtitle: "Git & Collaborative Workflows",
    modules: gitCurriculum,
  },
  {
    id: "linux",
    name: "Linux",
    subtitle: "Linux Essentials",
    modules: linuxCurriculum,
  },
  {
    id: "aws",
    name: "AWS",
    subtitle: "AWS Essentials for Docker",
    modules: awsCurriculum,
  },
  {
    id: "cicd",
    name: "CI/CD",
    subtitle: "CI/CD & GitOps Delivery",
    modules: cicdCurriculum,
  },
  {
    id: "docker",
    name: "Docker",
    subtitle: "Docker & Container Engineering",
    modules: dockerCurriculum,
  },
  {
    id: "kubernetes",
    name: "Kubernetes",
    subtitle: "Kubernetes",
    modules: kubernetesCurriculum,
  },
  {
    id: "terraform",
    name: "Terraform",
    subtitle: "Terraform — Infrastructure as Code",
    modules: terraformCurriculum,
  },
];

const getAssignmentRoute = (pathwayId, moduleNumber) =>
  `/pathways/${pathwayId}/assignments/${pathwayId}-assignment-${moduleNumber}`;

export const PracticalAssignmentsPage = () => {
  const [expandedMap, setExpandedMap] = useState({});

  const togglePathway = (pathwayId) => {
    setExpandedMap((prev) => ({
      ...prev,
      [pathwayId]: !prev[pathwayId],
    }));
  };

  return (
    <div className="practical-assignments-page">
      <div className="practical-assignments-container">
        <header className="practical-assignments-header">
          <span className="practical-assignments-eyebrow">Hands-On Practice</span>
          <h1 className="practical-assignments-title">Practical Assignments</h1>
          <p className="practical-assignments-subtitle">
            Select a learning pathway below to view its subtopics and jump directly into practical assignments.
          </p>
        </header>

        <div className="practical-assignments-list">
          {PRACTICAL_ASSIGNMENT_PATHWAYS.map((pathway) => {
            const isExpanded = Boolean(expandedMap[pathway.id]);
            const panelId = `pathway-assignments-${pathway.id}`;

            return (
              <section
                key={pathway.id}
                className={`practical-topic-card ${
                  isExpanded ? "practical-topic-card-expanded" : ""
                }`}
              >
                <button
                  type="button"
                  className="practical-topic-trigger"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() => togglePathway(pathway.id)}
                >
                  <div className="practical-topic-info">
                    <div className="practical-topic-title-row">
                      <h2 className="practical-topic-name">{pathway.name}</h2>
                      <span className="practical-topic-count">
                        {pathway.modules.length} Assignments
                      </span>
                    </div>
                    <p className="practical-topic-subtitle">{pathway.subtitle}</p>
                  </div>

                  <span
                    className={`practical-topic-chevron ${
                      isExpanded ? "practical-topic-chevron-open" : ""
                    }`}
                    aria-hidden="true"
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </span>
                </button>

                {isExpanded && (
                  <div id={panelId} className="practical-subtopics-panel">
                    <div className="practical-subtopics-list">
                      {pathway.modules.map((mod) => {
                        const targetRoute = getAssignmentRoute(
                          pathway.id,
                          mod.number
                        );
                        const label = mod.shortTitle || mod.title;

                        return (
                          <Link
                            key={mod.id}
                            to={targetRoute}
                            className="practical-subtopic-item"
                          >
                            <div className="practical-subtopic-left">
                              <span className="practical-subtopic-num">
                                {mod.number}
                              </span>
                              <span className="practical-subtopic-title">
                                {label}
                              </span>
                            </div>
                            <span className="practical-subtopic-action">
                              <span>Open Assignment</span>
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <polyline points="9 18 15 12 9 6" />
                              </svg>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default PracticalAssignmentsPage;
