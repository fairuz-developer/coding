---
name: react-three-rapier
description: Physics in React Three Fiber with @react-three/rapier - RigidBody, colliders, collision events, sensors, forces, joints, instanced bodies. Use when writing or debugging physics in a React + three.js (R3F) app. Not for plain three.js without React.
license: MIT
---

# react-three-rapier

Versions this was written against: `@react-three/rapier` 2.2.0, which needs `react` ^19, `@react-three/fiber` ^9.0.4 and `three` >=0.159.0. Older React or R3F needs an older release: check `package.json` before installing.

The API reference is [references/readme.md](references/readme.md), the official README copied unchanged from pmndrs/react-three-rapier (MIT) at commit ae5c3fe. Read the section you need before writing code; do not work from memory. Sections:

- Basic Usage
- 📝 Readme note
- Readme Topics
- The Physics Component
- The RigidBody Component
- Automatic Colliders
- Collider Components
  - 🖼 Collider Examples
- Instanced Meshes
- Debug
- Moving things around, and applying forces
- Collision Events
  - Configuring collision and solver groups
- Contact force events
- Sensors
  - 🖼 Sensors Example
- Configuring Time Step Size
- Joints
  - Fixed Joint
  - Spherical Joint
  - Revolute Joint
  - Prismatic Joint
  - Rope Joint
  - Spring Joint
  - 🖼 Joints Example
- Advanced hooks usage
  - Physics Hooks (Collision Filtering)
    - Filter Contact Pairs
    - Filter Intersection Pairs  
  - Manual stepping
  - On-demand rendering
- Snapshots
