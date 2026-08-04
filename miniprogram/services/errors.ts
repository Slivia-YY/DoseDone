export interface ClientError {
  code: string;
  message: string;
  userMessage: string;
  retryable: boolean;
  requestId: string;
}

export class AppError extends Error implements ClientError {
  constructor(
    public code: string,
    message: string,
    public userMessage: string,
    public retryable = false,
    public requestId = "client",
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const candidate = error as Partial<ClientError> | undefined;
  return new AppError(
    candidate?.code ?? "INTERNAL_ERROR",
    candidate?.message ?? "Unexpected client error",
    candidate?.userMessage ?? "操作没有完成，请稍后重试。",
    candidate?.retryable ?? true,
    candidate?.requestId ?? "client",
  );
}

export function showError(error: unknown): void {
  const normalized = normalizeError(error);
  wx.showModal({ title: "操作未完成", content: normalized.userMessage, showCancel: false });
}
