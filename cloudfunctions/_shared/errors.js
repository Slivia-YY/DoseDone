"use strict";

const ERROR_DEFINITIONS = {
  UNAUTHORIZED: ["Authentication required", "登录状态无效，请重新打开小程序。", false],
  INVALID_INPUT: ["Invalid input", "提交的内容不完整或格式不正确。", false],
  REVIEW_REQUIRED: ["Human review required", "请先逐项核对全部必填字段。", false],
  PLAN_VERSION_CONFLICT: ["Plan version conflict", "计划已在其他位置更新，请刷新后重试。", true],
  OCCURRENCE_ALREADY_CLOSED: ["Occurrence is already closed", "这次任务已经关闭。", false],
  OCCURRENCE_NOT_FOUND: ["Occurrence not found", "没有找到这次用药任务。", false],
  INTERNAL_ERROR: ["Internal error", "操作没有完成，请稍后重试。", true],
};

function success(data) {
  return { success: true, data };
}

function failure(code, requestId, internalMessage) {
  const definition = ERROR_DEFINITIONS[code] || ERROR_DEFINITIONS.INTERNAL_ERROR;
  return {
    success: false,
    error: {
      code,
      message: internalMessage || definition[0],
      userMessage: definition[1],
      retryable: definition[2],
      requestId,
    },
  };
}

module.exports = { success, failure };
