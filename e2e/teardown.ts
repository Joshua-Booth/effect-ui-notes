import { rmSync } from "node:fs";

export default () => {
  const dir = process.env.E2E_DIR;
  if (dir !== undefined) {
    rmSync(dir, { recursive: true, force: true });
  }
};
