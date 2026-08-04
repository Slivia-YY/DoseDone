"use strict";

// 云函数部署是目录级的，因此保留一份可独立运行的最小错误封装。
function success(data) {
  return { success: true, data };
}

function failure(requestId) {
  return {
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "Auth bootstrap failed",
      userMessage: "登录初始化没有完成，请稍后重试。",
      retryable: true,
      requestId,
    },
  };
}

module.exports = { success, failure };
