import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const backendDir = path.join(repoRoot, "backend");
const vercelConfigPath = path.join(repoRoot, "frontend", "vercel.json");

const stage = process.argv[2] || "prod";
const extraServerlessArgs = process.argv.slice(3);

function runServerlessInfo() {
  const commandArgs = ["serverless", "info", "--stage", stage, ...extraServerlessArgs];
  const result = spawnSync("npx", commandArgs, {
    cwd: backendDir,
    encoding: "utf8",
    stdio: "pipe",
  });

  if (result.error) {
    throw new Error(`Failed to run npx ${commandArgs.join(" ")}: ${result.error.message}`);
  }

  const combinedOutput = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  if (result.status !== 0) {
    throw new Error(
      [
        `serverless info failed (exit code ${result.status}).`,
        "Tip: ensure AWS credentials/profile are configured.",
        "",
        combinedOutput,
      ].join("\n"),
    );
  }

  return combinedOutput;
}

function extractInvokeBaseUrl(serverlessOutput) {
  const urlMatches = serverlessOutput.match(
    /https:\/\/[a-z0-9-]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com(?:\/[^\s]*)?/gi,
  );

  if (!urlMatches || !urlMatches.length) {
    throw new Error("Could not find an API Gateway URL in `serverless info` output.");
  }

  const firstUrl = urlMatches[0];
  return firstUrl
    .replace(/\/\{proxy\+\}\/?$/i, "")
    .replace(/\/\$default\/?$/i, "")
    .replace(/\/+$/, "");
}

function writeVercelProxy(invokeBaseUrl) {
  const config = JSON.parse(fs.readFileSync(vercelConfigPath, "utf8"));
  const rewrites = config.rewrites || [];
  const destination = `${invokeBaseUrl.replace(/\/api$/, "")}/api/:path*`;
  const existing = rewrites.find((rewrite) => rewrite.source === "/api/:path*");
  if (existing) existing.destination = destination;
  else rewrites.unshift({ source: "/api/:path*", destination });
  config.rewrites = rewrites;
  fs.writeFileSync(vercelConfigPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

function main() {
  const output = runServerlessInfo();
  const invokeBaseUrl = extractInvokeBaseUrl(output);
  writeVercelProxy(invokeBaseUrl);

  console.log(`[sync-frontend-api-url] stage=${stage}`);
  console.log(`[sync-frontend-api-url] invoke=${invokeBaseUrl}`);
  console.log(`[sync-frontend-api-url] wrote ${vercelConfigPath}`);
}

main();
