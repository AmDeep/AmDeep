import { describe, expect, it } from "vitest";
import { forwardKinematics } from "./roboticsKinematics";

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
});
