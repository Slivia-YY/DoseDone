import { AppError } from "./errors";

interface CloudEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    userMessage: string;
    retryable: boolean;
    requestId: string;
  };
}

export async function callCloud<T>(name: string, data: object): Promise<T> {
  if (!wx.cloud) {
    throw new AppError("CLOUD_UNAVAILABLE", "wx.cloud is unavailable", "云服务尚未配置。", false);
  }
  const response = await wx.cloud.callFunction({ name, data });
  const envelope = response.result as CloudEnvelope<T>;
  if (!envelope?.success || envelope.data === undefined) {
    const error = envelope?.error;
    throw new AppError(
      error?.code ?? "INTERNAL_ERROR",
      error?.message ?? "Cloud function failed",
      error?.userMessage ?? "云端操作没有完成，请稍后重试。",
      error?.retryable ?? true,
      error?.requestId,
    );
  }
  return envelope.data;
}
