"use strict";

const crypto = require("node:crypto");
const cloud = require("wx-server-sdk");
const { success, failure } = require("./errors");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async () => {
  const requestId = crypto.randomUUID();
  try {
    const { OPENID: openId } = cloud.getWXContext();
    if (!openId) return failure(requestId);

    const users = db.collection("users");
    const existing = await users.where({ openId }).limit(1).get();
    const now = db.serverDate();
    if (existing.data.length > 0) {
      const user = existing.data[0];
      await users.doc(user._id).update({ data: { lastActiveAt: now } });
      return success({ userId: user._id, timezone: user.timezone });
    }

    const created = await users.add({
      data: {
        openId,
        timezone: "Asia/Shanghai",
        accountStatus: "active",
        createdAt: now,
        lastActiveAt: now,
      },
    });
    return success({ userId: created._id, timezone: "Asia/Shanghai" });
  } catch {
    // 不记录 openId、药名或其他敏感字段。
    return failure(requestId);
  }
};
