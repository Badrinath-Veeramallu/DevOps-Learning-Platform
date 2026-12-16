# Adding Practical Assignments for a New Learning Module

All practical assignments across **Git, Linux, Docker, Kubernetes, and future modules (AWS, Terraform, etc.)** use one centralized registry, route family, and MongoDB progress model.

## Architecture Overview

- **Backend Registry:** `server/src/data/assignmentRegistry.js`
- **Backend Controller:** `server/src/controllers/centralAssignmentController.js`
- **Backend Routes:** `server/src/routes/assignmentRoutes.js` (`/api/assignments/:pathwayId/*`)
- **Database Model:** `server/src/models/AssignmentProgress.js` (unique index `{ userId, assignmentId }`)
- **Frontend API Client:** `web/src/services/api.js` (`assignmentsAPI` + `formatAssignmentError`)
- **Frontend Shared UI:** `web/src/components/assignments/` (`AssignmentSplitLayout`, `AssignmentInstructionsPanel`, `AssignmentTerminalPanel`, `AssignmentTaskCell`, `AssignmentCellOutput`, `AssignmentResetModal`)

## Steps to Add a New Module (e.g. `aws` or `terraform`)

1. **Create assignment definitions** in `server/src/data/<module>Assignments.js`:
   - Export `<MODULE>_ASSIGNMENTS`, `getById`, `sanitize` (stripping `commands`/solutions), and `createInitialState(assignmentId)`.
   - Use unique IDs (`<module>-assignment-01`, etc.) matching `<module>-01`, `<module>-02`, ... in the curriculum.
2. **Create a safe virtual engine** in `server/src/utils/virtual<Module>Engine.js`:
   - Export `executeCommand(assignmentId, prevState, rawCommand)` and `evaluateTasks(assignmentId, state)`.
   - Never execute host shell commands or external binaries.
3. **Register the module** in `server/src/data/assignmentRegistry.js`:
   - Add an entry under `ASSIGNMENT_REGISTRY.<module>` pointing to its data, initial state, virtual engine, and solution extractor.
   - **No route changes are needed** in `assignmentRoutes.js` or `server.js` — `/api/assignments/:pathwayId/*` resolves automatically.
4. **Connect the Web & Flutter UI**:
   - Web: Create `web/src/pages/<Module>AssignmentPage.jsx` using `assignmentsAPI.getAssignment("<module>", assignmentId)`, `runAssignmentCommand`, `resetAssignmentByPathway`, `formatAssignmentError`, and the shared components in `web/src/components/assignments/`. Register `/pathways/<module>/assignments/:assignmentId` in `web/src/App.jsx` and add `.module-practice-card` to `<Module>ModulePage.jsx`.
   - Flutter: Add the route in `route_names.dart` + `app_router.dart`, add the `pathwayId` case in `AssignmentSessionController` + `ModulePracticeCard`, and pass `ModulePracticeCard` in `<module>_module_screen.dart`.
5. **Run the automated regression suite**:
   - Run `npm --prefix server run test:assignments` to verify all assignments load with `200 OK` on empty progress, refresh, command execution, and user isolation.
   - Restart the running backend server so it loads the updated registry.
