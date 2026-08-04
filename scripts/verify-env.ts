const requiredServerVariables = ["WECHAT_APP_ID", "WECHAT_APP_SECRET", "CLOUDBASE_ENV_ID"] as const;
const forbiddenClientPatterns = [/APP_SECRET/i, /API_KEY/i, /TOKEN/i];

const missing = requiredServerVariables.filter((name) => !process.env[name]?.trim());
if (missing.length > 0) {
  console.error(`缺少服务端环境变量：${missing.join(", ")}`);
  process.exitCode = 1;
}

for (const name of Object.keys(process.env)) {
  if (
    name.startsWith("MINIPROGRAM_") &&
    forbiddenClientPatterns.some((pattern) => pattern.test(name))
  ) {
    console.error(`禁止将凭据暴露为客户端变量：${name}`);
    process.exitCode = 1;
  }
}

if (!process.exitCode) console.log("环境变量名称检查通过（不会输出任何凭据值）。");
