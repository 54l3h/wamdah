import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { TokenType } from "../enum/enums";
import UserModel from "../../db/models/User.model";

const getSecret = (tokenType: TokenType) => {
  const secret =
    tokenType === TokenType.ACCESS ? env.accessTokenSecret : env.refreshTokenSecret;
  if (!secret) {
    throw new Error(
      `${tokenType === TokenType.ACCESS ? "ACCESS_TOKEN_SECRET" : "REFRESH_TOKEN_SECRET"} is not configured`
    );
  }
  return secret;
};

export const generateTokens = async ({
  payload,
  accessTokenSK = env.accessTokenSecret,
  refreshTokenSK = env.refreshTokenSecret,
  tokenType = [TokenType.ACCESS, TokenType.REFRESH],
}: {
  payload: { _id: any; role: any };
  accessTokenSK?: string;
  refreshTokenSK?: string;
  tokenType?: TokenType[];
}) => {
  if (!payload) {
    throw new Error("Payload is required to generate tokens.");
  }

  const tokens: Record<string, string> = {};

  if (tokenType.includes(TokenType.ACCESS)) {
    if (!accessTokenSK) throw new Error("Access token secret key is missing.");
    tokens.accessToken = jwt.sign({ _id: payload._id, role: payload.role }, accessTokenSK, {
      expiresIn: "7d",
    });
  }

  if (tokenType.includes(TokenType.REFRESH)) {
    if (!refreshTokenSK) throw new Error("Refresh token secret key is missing.");
    tokens.refreshToken = jwt.sign({ _id: payload._id, role: payload.role }, refreshTokenSK, {
      expiresIn: "7d",
    });
  }

  return tokens;
};

export const verifyToken = ({ token, secretKey }: { token: string; secretKey: string }) => {
  return jwt.verify(token, secretKey) as any;
};

export const decodeToken = async ({
  authorization,
  tokenType,
}: {
  authorization?: string;
  tokenType: TokenType;
}) => {
  if (typeof authorization !== "string" || !authorization.trim()) {
    throw new Error("Invalid authorization format", { cause: 401 } as any);
  }

  const bearer = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : authorization.trim();

  const secretKey = getSecret(tokenType);

  let decoded: any;
  try {
    decoded = verifyToken({ token: bearer, secretKey });
  } catch (err: any) {
    console.error("JWT ERROR:", err?.name, err?.message);
    if (err?.name === "TokenExpiredError") {
      throw new Error("Token has expired", { cause: 401 } as any);
    }
    if (err?.name === "JsonWebTokenError") {
      throw new Error("Invalid token signature", { cause: 401 } as any);
    }
    throw new Error("Token verification failed", { cause: 401 } as any);
  }

  if (!decoded?._id || !decoded?.role) {
    throw new Error("Invalid token payload", { cause: 401 } as any);
  }

  const userExists = await UserModel.exists({
    _id: decoded._id,
    deletedAt: { $exists: false },
  });

  if (!userExists) {
    throw new Error("Not registered account", { cause: 404 } as any);
  }

  return { _id: decoded._id, role: decoded.role };
};
