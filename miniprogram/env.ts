// CloudBase 环境 ID 不是密钥，可在发布前填写。AppSecret 等服务端凭据禁止放在这里。
export const CLOUD_ENV_ID = "";
export const IS_DEMO_MODE = CLOUD_ENV_ID.length === 0;
