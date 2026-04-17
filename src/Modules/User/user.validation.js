import joi from "joi";
import { generalfields } from "../../Middlewares/validation.middleware.js";
import { fileValidation } from "../../Utils/multer/local.multer.js";

export const updateProfilePicSchema = {
    file: joi.object({
        fieldname: generalfields.file.fieldname.valid("attachments").required(),
        originalname: generalfields.file.originalname.required(),
        mimetype: generalfields.file.mimetype.valid(...fileValidation.images).required(), 
        size: joi.number().max(5 * 1024 * 1024).required(),
        path: generalfields.file.path.required(),
        destination: generalfields.file.destination.required(),
        filename: generalfields.file.filename.required(),
        finalPath: generalfields.file.finalPath.required(),
        encoding: generalfields.file.encoding.required(),
    }).required()
};

export const coverImagesValidation = {
    files: joi.array().items( 
        joi.object({
            fieldname: generalfields.file.fieldname.valid("attachments").required(),
            originalname: generalfields.file.originalname.required(),
            mimetype: generalfields.file.mimetype.valid(...fileValidation.images).required(), // ✅ fix
            size: joi.number().max(5 * 1024 * 1024).required(), // ✅ fix
            path: generalfields.file.path.required(),
            destination: generalfields.file.destination.required(),
            filename: generalfields.file.filename.required(),
            finalPath: generalfields.file.finalPath.required(),
            encoding: generalfields.file.encoding.required(),
        })
    ).required()
};