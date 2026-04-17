import UserModel from "../../DB/Models/user.model.js";
import { create, findOne, findById, updateOne } from "../../DB/database.respository.js";
import {
  BadRequestException,
  ConflictException,
  NotFoundException
} from "../../Utils/response/error.response.js";
import { successResponse } from "../../Utils/response/succeess.response.js";
import { compareHash, generateHash } from "../../Utils/security/hash.security.js";
import { HashEnum } from "../../Utils/enums/security.enum.js";
import { encrypt } from "../../Utils/security/encytpion.security.js";
import {
  generateTOken,
  getNewLoginCredentials,
  verifyTOken,
  getSignature
} from "../../Utils/tokens/token.js";
import { LogoutTypeEnum, ProviderEnum, SignatureEnum } from "../../Utils/enums/user.enum.js";
import { OAuth2Client } from "google-auth-library";
import { ACCESS_EXPIRES, CLIENT_ID } from "../../../config/config.service.js";
import TokenModel from "../../DB/Models/token.model .js";
import { set } from "../../DB/redis.service.js";
import { revokeTokenKey } from "../../DB/redis.service.js";
import crypto from "crypto";
import { get } from "../../DB/redis.service.js";

// Generate OTP
const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString();
};

// Save OTP in Redis with TTL = 5 minutes
const saveOTP = async ({ email, otp }) => {
  await set({
    key: `OTP:${email}`,
    value: otp,
    ttl: 60 * 5
  });
};

// Get OTP from Redis
const getOTP = async (email) => {
  return await get({ key: `OTP:${email}` });
};

// Verify OTP
export const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  const user = await findOne({
    model: UserModel,
    filter: { email }
  });

  if (!user) {
    throw NotFoundException({ message: "User not found" });
  }

  const storedOTP = await getOTP(email);

  if (!storedOTP) {
    throw BadRequestException({ message: "OTP expired or not found" });
  }

  if (storedOTP !== otp) {
    throw BadRequestException({ message: "Invalid OTP" });
  }

  await updateOne({
    model: UserModel,
    filter: { email },
    update: {
      isVerified: true,
      confirmEmail: Date.now()
    }
  });

  return successResponse({
    res,
    message: "Email verified successfully",
    statusCode: 200
  });
};



export const signUp = async (req, res) => {
  const { firstName, lastName, email, password, phone } = req.body;

  if (await findOne({ model: UserModel, filter: { email } })) {
    throw ConflictException({ message: "User already exists" });
  }

  const hashedPassword = await generateHash({
    plainText: password,
    algo: HashEnum.Argon,
  });

  const encryptedData = await encrypt(phone);

  const user = await create({
    model: UserModel,
    data: [
      {
        firstName,
        lastName,
        email,
        password: hashedPassword,
        phone: encryptedData
      }
    ]
  });

  const otp = generateOTP();
  await saveOTP({ email, otp });
  console.log(`OTP for ${email}: ${otp}`);

  return successResponse({
    res,
    statusCode: 201,
    message: "User created successfully",
    data: { user }
  });
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await findOne({
    model: UserModel,
    filter: { email }
  });

  if (!user) {
    throw NotFoundException({ message: "User not found" });
  }

  const ispasswordValid = await compareHash({
    plainText: password,
    cipherText: user.password,
    algo: HashEnum.Argon
  });

  if (!ispasswordValid) {
    throw BadRequestException({
      message: "Invalid email or password"
    });
  }

  const credeintials = await getNewLoginCredentials(user);

  return successResponse({
    res,
    statusCode: 200,
    message: "Login successful",
    data: { credeintials }
  });
};

export const refreshToken = async (req, res) => {
  const { authorization } = req.headers;

  const signature = getSignature({
    signatureLevel: SignatureEnum.User
  });

  const decodedToken = verifyTOken({
    token: authorization,
    secretkey: signature.refreshSignature
  });

  const user = await findById({
    model: UserModel,
    id: decodedToken.id
  });

  if (!user) {
    throw NotFoundException({ message: "User Not Found" });
  }

  const accessToken = generateTOken({
    payload: { id: user._id, email: user.email },
    secretkey: signature.accessSignature
  });

  return successResponse({
    res,
    message: "Token Refresh Successfully",
    data: { accessToken },
    statusCode: 200
  });
};

async function verifyGoogleAccount({ idToken }) {
  const client = new OAuth2Client();
  const ticket = await client.verifyIdToken({
    idToken,
    audience: CLIENT_ID,
  });

  const payload = ticket.getPayload();
  return payload;
}

export const loginwithGoogle = async (req, res) => {
  const { idToken } = req.body;

  const { email, picture, given_name, family_name, email_verified } =
    await verifyGoogleAccount({ idToken });

  if (!email_verified)
    throw BadRequestException({ message: "Google account email not verified" });

  const user = await findOne({ model: UserModel, filter: { email } });

  if (user) {
    if (user.provider === ProviderEnum.Google) {
      const credentials = await getNewLoginCredentials(user);
      return successResponse({
        res,
        message: "Token Refresh Successfully",
        data: { credentials },
        statusCode: 200,
      });
    }
  }

  const newUser = await create({
    model: UserModel,
    data: [
      {
        email,
        firstName: given_name,
        lastName: family_name,
        provider: ProviderEnum.Google,
        profilepic: picture,
      },
    ],
  });

  const credentials = await getNewLoginCredentials(newUser);
  return successResponse({
    res,
    message: "Login Successfully",
    data: { credentials },
    statusCode: 201,
  });
};

export const logout = async (req, res) => {
  const { flag } = req.body;
  let status;
  switch (flag) {
    case LogoutTypeEnum.logout:
      await create({
        model: TokenModel,
        data: [
          {
            jti: req.decoded.jti,
            userId: req.user._id,
            expiresIn: Date.now() - req.decoded.exp,
          },
        ],
      });
      status = 201;
    case LogoutTypeEnum.logoutFromAll:
      await updateOne({
        model: UserModel,
        filter: { _id: req.user._id },
        update: { changeCredentialsTime: Date.now() },
      });
      status = 200;
  }
  return successResponse({
    res,
    message: "Logout successfully",
    statusCode: status,
  });
};

export const logoutWithRedis = async (req, res) => {
  const { flag } = req.body;
  let status = 200;
  switch (flag) {
    case LogoutTypeEnum.logout:
      await set({
        key: revokeTokenKey({ userId: req.user._id, jti: req.decoded.jti }),
        value: req.decoded.jti,
        ttl: req.decoded.iat + ACCESS_EXPIRES,
      });

      status = 201;
    case LogoutTypeEnum.logoutFromAll:
      await updateOne({
        model: UserModel,
        filter: { _id: req.user._id },
        update: { changeCredentialsTime: Date.now() },
      });
      status = 200;
  }
  return successResponse({
    res,
    message: "Logout successfully",
    statusCode: status,
  });
};