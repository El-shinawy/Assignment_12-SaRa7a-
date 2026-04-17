import { decrypt } from "../../Utils/security/encytpion.security.js";
import { successResponse } from "../../Utils/response/succeess.response.js";
import { findByIdAndUpdate } from "../../DB/database.respository.js";
import UserModel from "../../DB/models/user.model.js";
export const getprofile = async ( req , res )=>{

    req.user.phone = await decrypt( req.user.phone );


    return successResponse({
        res,
        message :"Done" ,
        statusCode : 200,
        data : req.user ,
    });

};


export const updateProfilepic = async ( req , res )=>{

    const user = await findByIdAndUpdate({ 
        model :UserModel , 
        id : req.user._id , 
        update : { profilepic : req.file.finalPath } 
    });



    return successResponse({
        res,
        message :"Done" ,
        statusCode : 200,
        data : { user } ,
    });

};



export const updateCoverpic = async ( req , res )=>{

    const user = await findByIdAndUpdate({ 
        model :UserModel , 
        id : req.user._id , 
        update : { coverImages : req.files?.map((file) => file.finalPath) } ,
    });



    return successResponse({
        res,
        message :"Done" ,
        statusCode : 200,
        data : { user } ,
    });

};