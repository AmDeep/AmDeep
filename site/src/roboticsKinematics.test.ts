import { describe, expect, it } from "vitest";
import {
  defaultJointLimits,
  forwardKinematics,
  interpolateJointTrajectory,
  inverseKinematics,
  validateJointAngles,
} from "./roboticsKinematics";

describe("forwardKinematics", () => {
  it("computes the two-link endpoint in illustrative workspace units", () => {
    const pose = forwardKinematics(0, 0, 0);

    expect(pose.origin).toEqual([0, 0.18, 0]);
    expect(pose.shoulder[0]).toBeCloseTo(0.95, 10);
    expect(pose.shoulder[1]).toBeCloseTo(0.18, 10);
    expect(pose.endEffector[0]).toBeCloseTo(1.7, 10);
    expect(pose.endEffector[1]).toBeCloseTo(0.18, 10);
  });

  it("rotates the arm around its base yaw axis", () => {
    const pose = forwardKinematics(90, 0, 0);

    expect(pose.endEffector[0]).toBeCloseTo(0, 10);
    expect(pose.endEffector[2]).toBeCloseTo(1.7, 10);
  });

  it("solves a reachable forward-kinematics target inside joint limits", () => {
    const expected = forwardKinematics(24, 42, -58).endEffector;
    const result = inverseKinematics(...expected);

    expect(result.reachable).toBe(true);
    expect(result.angles).toBeDefined();
    expect(validateJointAngles(result.angles!)).toBe(true);
    const reconstructed = forwardKinematics(
      result.angles!.baseYaw,
      result.angles!.shoulderAngle,
      result.angles!.elbowAngle,
    ).endEffector;
    expect(reconstructed[0]).toBeCloseTo(expected[0], 8);
    expect(reconstructed[1]).toBeCloseTo(expected[1], 8);
    expect(reconstructed[2]).toBeCloseTo(expected[2], 8);
  });

  it("rejects targets outside the workspace and reports invalid coordinates", () => {
    expect(inverseKinematics(9, 9, 9).reachable).toBe(false);
    expect(inverseKinematics(Number.NaN, 0, 0).reason).toContain("finite");
  });

  it("generates a bounded joint-space trajectory with both endpoints", () => {
    const from = { baseYaw: 0, shoulderAngle: 20, elbowAngle: -20 };
    const to = { baseYaw: 50, shoulderAngle: 85, elbowAngle: -95 };
    const path = interpolateJointTrajectory(from, to, 10);
    expect(path).toHaveLength(11);
    expect(path[0]).toEqual(from);
    expect(path.at(-1)).toEqual(to);
    expect(path.every(validateJointAngles)).toBe(true);
    expect(defaultJointLimits.baseYaw.max).toBe(75);
  });
});
