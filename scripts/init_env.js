const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

// Copies <dir>/.env.example to <dir>/.env unless a .env already exists.
const copyEnv = (dir) => {
  const envExamplePath = path.join(dir, ".env.example");
  const envPath = path.join(dir, ".env");
  if (fs.existsSync(envPath) || !fs.existsSync(envExamplePath)) return;
  fs.copyFileSync(envExamplePath, envPath);
  console.log(`Created ${path.relative(root, envPath)}`);
};

// The repo root and dev-env/ hold their own .env files.
copyEnv(root);
copyEnv(path.join(root, "dev-env"));

// Every app and API folder holds its own .env file.
["apps", path.join("apps", "APIs")].forEach((workspace) => {
  const workspacePath = path.join(root, workspace);
  fs.readdirSync(workspacePath).forEach((name) => {
    const dirPath = path.join(workspacePath, name);
    if (fs.lstatSync(dirPath).isDirectory()) copyEnv(dirPath);
  });
});
