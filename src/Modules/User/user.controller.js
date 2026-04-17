import { Router } from "express";
import * as userService from "./user.service.js"
import { authentication, authorization } from "../../Middlewares/auth.middleware.js";
import { RoleEnum, TokenTypeEnum } from "../../Utils/enums/user.enum.js";
import { fileValidation, localFileUpload } from "../../Utils/multer/local.multer.js";
import { validation } from "../../Middlewares/validation.middleware.js";
import { coverImagesValidation, updateProfilePicSchema } from "./user.validation.js";
const router = Router();

router.get(
    "/", 
    authentication({tokenType: TokenTypeEnum.Access}) , 
    authorization({ accessRoles : [ RoleEnum.User ] }) ,
    userService.getprofile
);

router.patch(
    "/update-profile-pic", 
    authentication({tokenType: TokenTypeEnum.Access}) , 
    authorization({ accessRoles : [ RoleEnum.User ] }) ,
    localFileUpload({ 
        customPath: "User", 
        validation: [...fileValidation.images],
    }).single("attachments") , 
    validation(updateProfilePicSchema),
userService.updateProfilepic,
);


router.patch(
    "/update-cover-pic", 
    authentication({tokenType: TokenTypeEnum.Access}) , 
    authorization({ accessRoles : [ RoleEnum.User ] }) ,
    localFileUpload({ 
        customPath: "User", 
        validation: [...fileValidation.images],
    }).array("attachments" , 5) , 
    validation(coverImagesValidation),

userService.updateCoverpic,
);

export default router;