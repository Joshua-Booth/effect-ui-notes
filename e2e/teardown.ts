import { rmSync } from "node:fs";

export default () => {
  const data = process.env.E2E_DATA_DIR;
  if (data !== undefined) {
    rmSync(data, { recursive: true, force: true });
  }
};
